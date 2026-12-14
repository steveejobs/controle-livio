import { versionUploadIdentity } from './version-upload-identity';
import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sanitizeFilename from 'sanitize-filename';
import { Prisma } from '@livio/db';
import type { ApiEnvironment, AuthenticatedActor } from '@livio/shared';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { pageResult, pageWindow } from '../common/schemas';
import type {
  DocumentGenerationInput,
  DocumentListQuery,
  DocumentMetadataInput,
} from './document.schemas';
import { DocumentGeneratorService } from './document-generator.service';
import { DocumentSettingsService } from './document-settings.service';
import { StorageService } from './storage.service';
import {
  StorageRecoveryService,
  type UploadTicket,
} from '../storage-recovery/storage-recovery.service';
import { DocumentScannerService } from './document-scanner.service';

export interface PreparedDocument {
  actor: AuthenticatedActor;
  metadata: DocumentMetadataInput;
  file: Express.Multer.File;
  status: 'ACTIVE' | 'DRAFT';
  documentId: string;
  storageKey: string;
  ticket: UploadTicket;
}

type PreparedVersion = Pick<
  PreparedDocument,
  'actor' | 'documentId' | 'file' | 'storageKey' | 'ticket'
>;

const allowedMimeTypes = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
]);

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<ApiEnvironment, true>,
    private readonly generator: DocumentGeneratorService,
    private readonly documentSettings: DocumentSettingsService,
    private readonly scanner: DocumentScannerService,
    private readonly recovery: StorageRecoveryService,
  ) {}

  async generate(actor: AuthenticatedActor, input: DocumentGenerationInput) {
    if (!actor.permissions.includes('clients:view'))
      throw new ForbiddenException('Permissão insuficiente para consultar os dados do cliente');
    if (
      input.category === 'CONTRATO_HONORARIOS' &&
      (!actor.permissions.includes('contracts:view') ||
        !actor.permissions.includes('receivables:view'))
    ) {
      throw new ForbiddenException(
        'A geração do contrato exige acesso aos contratos e às cobranças do cliente',
      );
    }
    if (actor.clientId && actor.clientId !== input.clientId)
      throw new NotFoundException('Cliente não encontrado');
    const client = await this.prisma.client.findFirst({
      where: {
        id: input.clientId,
        organizationId: actor.organizationId,
        deletedAt: null,
      },
      select: {
        id: true,
        type: true,
        displayName: true,
        legalName: true,
        taxIdNormalized: true,
        address: true,
        customFields: true,
      },
    });
    if (!client) throw new NotFoundException('Cliente não encontrado');

    const contract =
      input.category === 'CONTRATO_HONORARIOS' && input.contractId
        ? await this.prisma.contract.findFirst({
            where: {
              id: input.contractId,
              clientId: client.id,
              organizationId: actor.organizationId,
            },
            include: {
              matter: {
                select: {
                  reference: true,
                  title: true,
                  courtNumberNormalized: true,
                  area: true,
                },
              },
              receivables: {
                where: { status: { not: 'CANCELLED' } },
                orderBy: { issueDate: 'asc' },
                select: {
                  reference: true,
                  originalAmount: true,
                  currency: true,
                  installments: {
                    where: { cancelledAt: null },
                    orderBy: { sequence: 'asc' },
                    select: { sequence: true, amount: true, dueDate: true },
                  },
                },
              },
            },
          })
        : undefined;
    if (input.category === 'CONTRATO_HONORARIOS' && !contract)
      throw new NotFoundException('Contrato não encontrado para este cliente');

    const { office, template } = await this.documentSettings.forGeneration(
      actor.organizationId,
      input.category,
    );
    const generationOptions = {
      template,
      ...(contract
        ? {
            contract: {
              ...contract,
              fixedAmount: contract.fixedAmount?.toString() ?? null,
              successRate: contract.successRate?.toString() ?? null,
              receivables: contract.receivables.map((receivable) => ({
                ...receivable,
                originalAmount: receivable.originalAmount.toString(),
                installments: receivable.installments.map((installment) => ({
                  ...installment,
                  amount: installment.amount.toString(),
                })),
              })),
            },
          }
        : {}),
      ...(office ? { office } : {}),
    };
    const fileBuffer = await this.generator.generate(input.category, client, generationOptions);
    const pdfBuffer = await this.generator.generatePdf(input.category, client, generationOptions);
    const titleByCategory = {
      CONTRATO_HONORARIOS: 'Contrato de honorários',
      PROCURACAO: 'Procuração',
      HIPOSSUFICIENCIA: 'Declaração de hipossuficiência',
    } as const;
    const title = `Gerado automaticamente · ${titleByCategory[input.category]}${contract ? ` · ${contract.number}` : ''}`;
    const originalname = this.safeName(
      `${titleByCategory[input.category]}-${client.displayName}.docx`,
    );
    const file = {
      fieldname: 'file',
      originalname,
      encoding: '7bit',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: fileBuffer.length,
      buffer: fileBuffer,
    } as Express.Multer.File;
    const metadata: DocumentMetadataInput = {
      title,
      category: input.category,
      visibility: 'INTERNAL',
      clientId: client.id,
      ...(contract ? { contractId: contract.id } : {}),
      ...(contract?.matterId ? { matterId: contract.matterId } : {}),
    };

    const generatedDocumentScope: Prisma.DocumentWhereInput = {
      organizationId: actor.organizationId,
      clientId: client.id,
      category: input.category,
      title: { startsWith: 'Gerado automaticamente ·' },
      signedFromRequests: { none: {} },
      deletedAt: null,
      contractId: contract?.id ?? null,
    };
    const existing = await this.prisma.document.findFirst({
      where: generatedDocumentScope,
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });
    const pdfFile = {
      ...file,
      originalname: this.safeName(`${titleByCategory[input.category]}-${client.displayName}.pdf`),
      mimetype: 'application/pdf',
      size: pdfBuffer.length,
      buffer: pdfBuffer,
    };
    const documentId = existing?.id ?? randomUUID();
    // Overlap preparation of the independent objects while sending scans to the gateway in order.
    let finishDocxScan!: (result: { passed: true } | { passed: false; error: unknown }) => void;
    const docxScan = new Promise<{ passed: true } | { passed: false; error: unknown }>(
      (resolve) => {
        finishDocxScan = resolve;
      },
    );
    const scanDocx = async () => {
      await this.assertUploadScannable(actor, file, existing?.id);
      finishDocxScan({ passed: true });
    };
    const scanPdf = async () => {
      const docxInspection = await docxScan;
      if (!docxInspection.passed) throw docxInspection.error;
      await this.assertUploadScannable(actor, pdfFile, documentId);
    };
    const docxPreparation: Promise<{ document?: PreparedDocument; version?: PreparedVersion }> =
      existing
        ? this.prepareVersion(actor, documentId, file, scanDocx).then((version) => ({ version }))
        : this.prepareCreate(actor, metadata, file, 'DRAFT', { documentId, scan: scanDocx }).then(
            (document) => ({ document }),
          );

    // Both branches must finish before attachment or compensation can use their tickets.
    const [docx, pdf] = await Promise.allSettled([
      docxPreparation.catch((error: unknown) => {
        finishDocxScan({ passed: false, error });
        throw error;
      }),
      this.prepareVersion(actor, documentId, pdfFile, scanPdf),
    ]);
    const prepared = docx.status === 'fulfilled' ? docx.value.document : undefined;
    const versions: PreparedVersion[] = [];
    if (docx.status === 'fulfilled' && docx.value.version) versions.push(docx.value.version);
    if (pdf.status === 'fulfilled') versions.push(pdf.value);
    try {
      if (docx.status === 'rejected') throw docx.reason;
      if (pdf.status === 'rejected') throw pdf.reason;
      await this.prisma.$transaction(
        async (transaction) => {
          if (prepared) {
            const concurrentDocument = await transaction.document.findFirst({
              where: generatedDocumentScope,
              select: { id: true },
            });
            if (concurrentDocument)
              throw new ConflictException(
                'O documento foi emitido em outra sessão. Atualize a ficha antes de gerar outra versão.',
              );
            await this.attachPrepared(transaction, prepared);
          }
          for (const version of versions) await this.attachPreparedVersion(transaction, version);
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 10_000,
          timeout: 15_000,
        },
      );
    } catch (error) {
      const tickets = versions.map(({ ticket }) => ticket);
      if (prepared) tickets.push(prepared.ticket);
      const compensation = await Promise.allSettled(
        tickets.map((ticket) => this.recovery.compensate(ticket, error)),
      );
      const pending = compensation.find((result) => result.status === 'rejected');
      if (pending) throw pending.reason;
      throw error;
    }
    return this.getDocument(actor, documentId);
  }

  async prepareCreate(
    actor: AuthenticatedActor,
    metadata: DocumentMetadataInput,
    file: Express.Multer.File,
    status: 'ACTIVE' | 'DRAFT' = 'ACTIVE',
    preparation: { documentId?: string; scan?: () => Promise<void> } = {},
  ): Promise<PreparedDocument> {
    this.validateFile(file);
    await this.assertLinks(actor.organizationId, metadata);
    const documentId = preparation.documentId ?? randomUUID();
    const storageKey = `organizations/${actor.organizationId}/documents/${documentId}/${randomUUID()}-${this.safeName(file.originalname)}`;
    const ticket = await this.recovery.plan({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      purpose: 'DOCUMENT',
      bucket: 'legal-documents',
      key: storageKey,
      resourceType: 'document',
      resourceId: documentId,
      expectedSha256: this.digest(file.buffer),
      idempotencyKey: 'DOCUMENT:' + documentId,
    });
    try {
      await this.recovery.store(
        ticket,
        file.buffer,
        file.mimetype,
        preparation.scan ?? (() => this.assertUploadScannable(actor, file)),
      );
    } catch (error) {
      await this.recovery.compensate(ticket, error);
      throw error;
    }
    return { actor, metadata, file, status, documentId, storageKey, ticket };
  }

  async attachPrepared(transaction: Prisma.TransactionClient, prepared: PreparedDocument) {
    const { actor, metadata, file, status, documentId, storageKey, ticket } = prepared;
    await this.recovery.lockForAttachment(transaction, ticket);
    const created = await transaction.document.create({
      data: {
        id: documentId,
        organizationId: actor.organizationId,
        title: metadata.title,
        category: metadata.category,
        visibility: metadata.visibility,
        confidential: metadata.visibility === 'INTERNAL',
        status,
        createdById: actor.userId,
        ...(metadata.clientId ? { clientId: metadata.clientId } : {}),
        ...(metadata.matterId ? { matterId: metadata.matterId } : {}),
        ...(metadata.contractId ? { contractId: metadata.contractId } : {}),
        ...(metadata.installmentId ? { installmentId: metadata.installmentId } : {}),
        ...(metadata.paymentId ? { paymentId: metadata.paymentId } : {}),
        ...(metadata.expenseId ? { expenseId: metadata.expenseId } : {}),
        versions: {
          create: {
            organizationId: actor.organizationId,
            version: 1,
            storageKey,
            fileName: this.safeName(file.originalname),
            mimeType: file.mimetype,
            sizeBytes: BigInt(file.size),
            sha256: this.digest(file.buffer),
            uploadedById: actor.userId,
          },
        },
      },
      include: { versions: true },
    });
    await this.audit.record(transaction, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      actorSessionId: actor.sessionId,
      action: 'CREATE',
      resource: 'document',
      resourceId: created.id,
      after: { title: created.title, visibility: created.visibility, version: 1 },
    });
    await this.recovery.complete(transaction, ticket);
    return this.serialize(created);
  }

  async abandonPrepared(prepared: PreparedDocument, error: unknown) {
    await this.recovery.compensate(prepared.ticket, error);
  }

  async create(
    actor: AuthenticatedActor,
    metadata: DocumentMetadataInput,
    file: Express.Multer.File,
    status: 'ACTIVE' | 'DRAFT' = 'ACTIVE',
  ) {
    const prepared = await this.prepareCreate(actor, metadata, file, status);
    try {
      return await this.prisma.$transaction((tx) => this.attachPrepared(tx, prepared));
    } catch (error) {
      await this.abandonPrepared(prepared, error);
      throw error;
    }
  }

  async addVersion(actor: AuthenticatedActor, documentId: string, file: Express.Multer.File) {
    this.validateFile(file);
    await this.getDocument(actor, documentId);
    const prepared = await this.prepareVersion(actor, documentId, file);
    try {
      const version = await this.prisma.$transaction(
        (transaction) => this.attachPreparedVersion(transaction, prepared),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.serializeVersion(version);
    } catch (error) {
      await this.recovery.compensate(prepared.ticket, error);
      throw error;
    }
  }

  private async prepareVersion(
    actor: AuthenticatedActor,
    documentId: string,
    file: Express.Multer.File,
    scan = () => this.assertUploadScannable(actor, file, documentId),
  ): Promise<PreparedVersion> {
    this.validateFile(file);
    const storageKey = `organizations/${actor.organizationId}/documents/${documentId}/${randomUUID()}-${this.safeName(file.originalname)}`;
    const ticket = await this.recovery.plan({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      purpose: 'VERSION',
      bucket: 'legal-documents',
      key: storageKey,
      resourceType: 'document',
      resourceId: documentId,
      expectedSha256: this.digest(file.buffer),
      idempotencyKey: versionUploadIdentity(actor.organizationId, documentId, storageKey),
    });
    try {
      await this.recovery.store(ticket, file.buffer, file.mimetype, scan);
    } catch (error) {
      await this.recovery.compensate(ticket, error);
      throw error;
    }
    return { actor, documentId, file, storageKey, ticket };
  }

  private async attachPreparedVersion(
    transaction: Prisma.TransactionClient,
    prepared: PreparedVersion,
  ) {
    const { actor, documentId, file, storageKey, ticket } = prepared;
    await this.recovery.lockForAttachment(transaction, ticket);
    await transaction.$queryRaw`SELECT id FROM documents WHERE id = ${documentId}::uuid AND organization_id = ${actor.organizationId}::uuid FOR UPDATE`;
    const document = await transaction.document.findFirst({
      where: { id: documentId, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!document) throw new NotFoundException('Documento não encontrado');
    const nextVersion = document.currentVersion + 1;
    const created = await transaction.documentVersion.create({
      data: {
        organizationId: actor.organizationId,
        documentId,
        version: nextVersion,
        storageKey,
        fileName: this.safeName(file.originalname),
        mimeType: file.mimetype,
        sizeBytes: BigInt(file.size),
        sha256: this.digest(file.buffer),
        uploadedById: actor.userId,
      },
    });
    await transaction.document.update({
      where: { id: documentId },
      data: { currentVersion: nextVersion },
    });
    const revokedRequests = await transaction.documentSigningRequest.updateMany({
      where: { organizationId: actor.organizationId, documentId, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
    await this.audit.record(transaction, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      actorSessionId: actor.sessionId,
      action: 'UPDATE',
      resource: 'document',
      resourceId: documentId,
      before: { currentVersion: document.currentVersion },
      after: {
        currentVersion: nextVersion,
        sha256: created.sha256,
        revokedSignatureLinks: revokedRequests.count,
      },
    });
    await this.recovery.complete(transaction, ticket);
    return created;
  }

  private async assertUploadScannable(
    actor: AuthenticatedActor,
    file: Express.Multer.File,
    documentId?: string,
  ): Promise<void> {
    try {
      await this.scanner.assertClean(file.buffer, file.mimetype);
    } catch (error) {
      const reason =
        error instanceof UnprocessableEntityException ? 'content_rejected' : 'scanner_unavailable';
      try {
        await this.prisma.$transaction((transaction) =>
          this.audit.record(transaction, {
            organizationId: actor.organizationId,
            actorUserId: actor.userId,
            actorSessionId: actor.sessionId,
            action: 'CREATE',
            resource: 'document_upload',
            ...(documentId ? { resourceId: documentId } : {}),
            after: {
              outcome: 'blocked',
              reason,
              mimeType: file.mimetype,
              sizeBytes: file.size,
            },
          }),
        );
      } catch {
        throw new ServiceUnavailableException(
          'A tentativa bloqueada não pôde ser registrada com segurança.',
        );
      }
      throw error;
    }
  }

  async getDocument(actor: AuthenticatedActor, id: string) {
    const document = await this.prisma.document.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(actor.clientId ? { clientId: actor.clientId, visibility: 'CLIENT' } : {}),
      },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
    if (!document) throw new NotFoundException('Documento não encontrado');
    return this.serialize(document);
  }

  async list(actor: AuthenticatedActor, query: DocumentListQuery) {
    const where = {
      organizationId: actor.organizationId,
      deletedAt: null,
      ...(actor.clientId
        ? { clientId: actor.clientId, visibility: 'CLIENT' as const }
        : query.clientId
          ? { clientId: query.clientId }
          : {}),
      ...(query.matterId ? { matterId: query.matterId } : {}),
      ...(query.contractId ? { contractId: query.contractId } : {}),
      ...(query.paymentId ? { paymentId: query.paymentId } : {}),
      ...(query.expenseId ? { expenseId: query.expenseId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        ...pageWindow(query),
        include: {
          client: { select: { id: true, displayName: true } },
          versions: { orderBy: { version: 'desc' }, take: 10 },
          signingRequests: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, signerName: true, status: true, expiresAt: true, signedAt: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.document.count({ where }),
    ]);
    return pageResult(
      items.map((item) => this.serialize(item)),
      total,
      query,
    );
  }

  async downloadUrl(actor: AuthenticatedActor, documentId: string, versionNumber?: number) {
    await this.getDocument(actor, documentId);
    const version = await this.prisma.documentVersion.findFirst({
      where: {
        documentId,
        organizationId: actor.organizationId,
        ...(versionNumber ? { version: versionNumber } : {}),
      },
      orderBy: { version: 'desc' },
    });
    if (!version) throw new NotFoundException('Versão não encontrada');
    return {
      url: await this.storage.signedUrl(version.storageKey, 300),
      expiresInSeconds: 300,
      version: version.version,
    };
  }

  async scanIdentification(actor: AuthenticatedActor, file?: Express.Multer.File) {
    if (actor.clientId)
      throw new ForbiddenException('A leitura de identificação é restrita à equipe.');
    this.validateFile(file);
    if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png')
      throw new BadRequestException('Use uma imagem JPG ou PNG para ler a identificação.');
    await this.assertUploadScannable(actor, file);
  }

  validateFile(file: Express.Multer.File | undefined): asserts file is Express.Multer.File {
    if (!file) throw new BadRequestException('Arquivo obrigatório');
    const maximum = this.config.get('MAX_DOCUMENT_SIZE_MB', { infer: true }) * 1024 * 1024;
    if (file.size < 1 || file.size > maximum)
      throw new BadRequestException('Tamanho de arquivo inválido');
    if (!allowedMimeTypes.has(file.mimetype) || !this.magicMatches(file.buffer, file.mimetype))
      throw new BadRequestException('Tipo de arquivo não permitido ou conteúdo incompatível');
  }

  private magicMatches(buffer: Buffer, mimeType: string): boolean {
    if (mimeType === 'application/pdf') return buffer.subarray(0, 5).toString() === '%PDF-';
    if (mimeType === 'image/png')
      return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (mimeType === 'image/jpeg')
      return (
        buffer[0] === 0xff && buffer[1] === 0xd8 && buffer.at(-2) === 0xff && buffer.at(-1) === 0xd9
      );
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }

  private async assertLinks(
    organizationId: string,
    metadata: DocumentMetadataInput,
  ): Promise<void> {
    const [client, matter, contract, installment, payment, expense] = await Promise.all([
      metadata.clientId
        ? this.prisma.client.findFirst({
            where: { id: metadata.clientId, organizationId, deletedAt: null },
            select: { id: true },
          })
        : { id: null },
      metadata.matterId
        ? this.prisma.matter.findFirst({
            where: { id: metadata.matterId, organizationId, deletedAt: null },
            select: { clientId: true },
          })
        : { clientId: null },
      metadata.contractId
        ? this.prisma.contract.findFirst({
            where: { id: metadata.contractId, organizationId },
            select: { clientId: true },
          })
        : { clientId: null },
      metadata.installmentId
        ? this.prisma.receivableInstallment.findFirst({
            where: { id: metadata.installmentId, organizationId },
            select: { receivable: { select: { clientId: true } } },
          })
        : { receivable: { clientId: null } },
      metadata.paymentId
        ? this.prisma.payment.findFirst({
            where: { id: metadata.paymentId, organizationId },
            select: { clientId: true },
          })
        : { clientId: null },
      metadata.expenseId
        ? this.prisma.expense.findFirst({
            where: { id: metadata.expenseId, organizationId },
            select: { clientId: true, matter: { select: { clientId: true } } },
          })
        : { clientId: null, matter: { clientId: null } },
    ]);
    if (!client || !matter || !contract || !installment || !payment || !expense)
      throw new NotFoundException('Vínculo do documento não encontrado');
    const linkedClients = [
      metadata.clientId,
      matter.clientId,
      contract.clientId,
      installment.receivable.clientId,
      payment.clientId,
      expense.clientId,
      expense.matter?.clientId,
    ].filter((value): value is string => Boolean(value));
    if (new Set(linkedClients).size > 1)
      throw new BadRequestException('Vínculos do documento pertencem a clientes diferentes');
  }

  private safeName(name: string): string {
    const sanitized = sanitizeFilename(name)
      .replace(/\s+/g, '-')
      .replace(/[^A-Za-z0-9._-]/g, '');
    if (!sanitized || sanitized === '.' || sanitized === '..')
      throw new BadRequestException('Nome de arquivo inválido');
    return sanitized.slice(0, 180);
  }

  private digest(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  private serialize<T extends { versions?: { sizeBytes: bigint }[] }>(document: T) {
    return {
      ...document,
      ...(document.versions
        ? { versions: document.versions.map((version) => this.serializeVersion(version)) }
        : {}),
    };
  }

  private serializeVersion<T extends { sizeBytes: bigint }>(version: T) {
    return { ...version, sizeBytes: version.sizeBytes.toString() };
  }
}
