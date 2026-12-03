import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, matchesUniqueConstraint } from '@livio/db';
import {
  MAX_CLIENT_PHOTO_SIZE_MB,
  calculateOutstandingByCurrency,
  type AuthenticatedActor,
} from '@livio/shared';
import { AuditService } from '../common/audit.service';
import { pageResult, pageWindow } from '../common/schemas';
import { normalizeAndValidateTaxId } from '../common/tax-id';
import { PrismaService } from '../prisma/prisma.service';
import {
  StorageRecoveryService,
  type UploadTicket,
} from '../storage-recovery/storage-recovery.service';
import { sha256 } from '../storage-recovery/storage-recovery.domain';
import { StorageService } from '../documents/storage.service';
import { DocumentScannerService } from '../documents/document-scanner.service';
import type {
  ClientListInput,
  CreateClientInput,
  CreateContactInput,
  UpdateClientInput,
  UpdateContactInput,
} from './client.schemas';

type OverviewReceivable = {
  id: string;
  reference: string;
  description: string;
  status: string;
  contractId: string | null;
  originalAmount: Prisma.Decimal;
  currency: string;
  dueDate: Date;
  installments: Array<{
    id: string;
    sequence: number;
    status: string;
    amount: Prisma.Decimal;
    dueDate: Date;
    allocations: Array<{ amount: Prisma.Decimal }>;
    adjustments: Array<{ amount: Prisma.Decimal; kind: string }>;
  }>;
};

@Injectable()
export class ClientsService {
  private readonly photoBucket = 'client-photos';

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly scanner: DocumentScannerService,
    private readonly recovery: StorageRecoveryService,
  ) {}

  async photoUrl(actor: AuthenticatedActor, id: string) {
    const client = await this.get(actor, id);
    return {
      url: client.photoStorageKey
        ? await this.storage.signedUrl(client.photoStorageKey, 300, this.photoBucket)
        : null,
    };
  }

  async uploadPhoto(actor: AuthenticatedActor, id: string, file?: Express.Multer.File) {
    const before = await this.get(actor, id);
    if (!file?.buffer?.length) throw new BadRequestException('Selecione uma foto.');
    const buffer = file.buffer;
    const jpeg =
      buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const png =
      buffer.length > 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp =
      buffer.length > 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
    const mimeType = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!mimeType || buffer.length > MAX_CLIENT_PHOTO_SIZE_MB * 1024 * 1024)
      throw new BadRequestException(
        `Use uma foto JPG, PNG ou WebP de até ${MAX_CLIENT_PHOTO_SIZE_MB} MiB.`,
      );
    if (file.mimetype !== mimeType)
      throw new BadRequestException('Tipo de arquivo não corresponde ao conteúdo da foto.');
    const key = `${actor.organizationId}/clients/${id}/${randomUUID()}.${jpeg ? 'jpg' : png ? 'png' : 'webp'}`;
    const ticket = await this.recovery.plan({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      purpose: 'PHOTO',
      bucket: 'client-photos',
      key,
      resourceType: 'client',
      resourceId: id,
      expectedSha256: sha256(buffer),
      idempotencyKey: 'PHOTO:' + key,
    });
    let retired: UploadTicket | null = null;
    try {
      await this.recovery.store(ticket, buffer, mimeType, () =>
        this.scanner.assertClean(buffer, mimeType),
      );
      await this.prisma.$transaction(async (transaction) => {
        await this.recovery.lockForAttachment(transaction, ticket);
        const result = await transaction.client.updateMany({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            photoStorageKey: before.photoStorageKey,
          },
          data: { photoStorageKey: key },
        });
        if (result.count !== 1)
          throw new ConflictException('A foto foi alterada em outra sessão. Atualize a ficha.');
        await this.audit.record(transaction, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          action: 'UPDATE',
          resource: 'client_photo',
          resourceId: id,
          metadata: { operation: 'upload' },
        });
        if (before.photoStorageKey)
          retired = await this.recovery.retire(
            transaction,
            actor.organizationId,
            'client-photos',
            before.photoStorageKey,
          );
        await this.recovery.complete(transaction, ticket);
      });
    } catch (error) {
      await this.recovery.compensate(ticket, error);
      throw error;
    }
    if (retired) await this.recovery.compensate(retired);
    return { url: await this.storage.signedUrl(key, 300, this.photoBucket) };
  }

  async removePhoto(actor: AuthenticatedActor, id: string) {
    const before = await this.get(actor, id);
    if (!before.photoStorageKey) return { url: null };
    const retired = await this.prisma.$transaction(async (transaction) => {
      const result = await transaction.client.updateMany({
        where: {
          id,
          organizationId: actor.organizationId,
          deletedAt: null,
          photoStorageKey: before.photoStorageKey,
        },
        data: { photoStorageKey: null },
      });
      if (result.count !== 1)
        throw new ConflictException('A foto foi alterada em outra sessão. Atualize a ficha.');
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'DELETE',
        resource: 'client_photo',
        resourceId: id,
      });
      return this.recovery.retire(
        transaction,
        actor.organizationId,
        'client-photos',
        before.photoStorageKey!,
      );
    });
    if (retired) await this.recovery.compensate(retired);
    return { url: null };
  }

  async list(actor: AuthenticatedActor, input: ClientListInput) {
    const archived = input.state === 'archived';
    if (archived && (actor.clientId || !actor.permissions.includes('clients:update')))
      throw new ForbiddenException('Consulta de arquivados restrita à equipe autorizada');
    const search = input.search?.trim();
    const digits = search?.replace(/\D/g, '');
    const where: Prisma.ClientWhereInput = {
      organizationId: actor.organizationId,
      deletedAt: archived ? { not: null } : null,
      ...(actor.clientId ? { id: actor.clientId } : {}),
      ...(search
        ? {
            OR: [
              { displayName: { contains: search, mode: 'insensitive' as const } },
              { legalName: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
              ...(digits ? [{ taxIdNormalized: { contains: digits } }] : []),
              {
                contacts: {
                  some: {
                    OR: [
                      { name: { contains: search, mode: 'insensitive' as const } },
                      { email: { contains: search, mode: 'insensitive' as const } },
                      { phone: { contains: search } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.client.findMany({
        where,
        ...pageWindow(input),
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
        include: { contacts: true },
      }),
      this.prisma.client.count({ where }),
    ]);
    return pageResult(items, total, input);
  }

  async get(actor: AuthenticatedActor, id: string) {
    if (actor.clientId && actor.clientId !== id)
      throw new NotFoundException('Cliente não encontrado');
    const client = await this.prisma.client.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        deletedAt: null,
      },
      include: { contacts: true },
    });
    if (!client) throw new NotFoundException('Cliente não encontrado');
    return client;
  }

  async overview(actor: AuthenticatedActor, id: string) {
    if (actor.clientId && actor.clientId !== id)
      throw new NotFoundException('Cliente não encontrado');
    const scope = { organizationId: actor.organizationId, clientId: id };
    const can = (permission: (typeof actor.permissions)[number]) =>
      actor.permissions.includes(permission);
    const clientOverviewInclude = {
      contacts: true,
      ...(can('matters:view')
        ? {
            matters: {
              where: {
                ...scope,
                deletedAt: null,
                ...(actor.clientId ? { confidential: false } : {}),
              },
              select: {
                id: true,
                reference: true,
                title: true,
                status: true,
                priority: true,
                updatedAt: true,
                currentStage: { select: { name: true } },
              },
              orderBy: { updatedAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('contracts:view')
        ? {
            contracts: {
              where: scope,
              select: {
                id: true,
                number: true,
                title: true,
                status: true,
                feeModel: true,
                fixedAmount: true,
                successRate: true,
                currency: true,
                serviceName: true,
                terms: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('receivables:view')
        ? {
            receivables: {
              where: scope,
              select: {
                id: true,
                reference: true,
                description: true,
                status: true,
                contractId: true,
                originalAmount: true,
                currency: true,
                dueDate: true,
                installments: {
                  select: {
                    id: true,
                    sequence: true,
                    status: true,
                    amount: true,
                    dueDate: true,
                    allocations: {
                      where: { reversedAt: null, payment: { status: 'CONFIRMED' } },
                      select: { amount: true },
                    },
                    adjustments: {
                      where: { approvedAt: { not: null } },
                      select: { kind: true, amount: true },
                    },
                  },
                },
              },
              orderBy: { dueDate: 'asc' as const },
            },
          }
        : {}),
      ...(can('payments:view')
        ? {
            payments: {
              where: scope,
              select: {
                id: true,
                reference: true,
                amount: true,
                currency: true,
                status: true,
                paidAt: true,
                method: true,
                documents: { select: { id: true, title: true } },
              },
              orderBy: { paidAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('documents:view')
        ? {
            documents: {
              where: {
                ...scope,
                deletedAt: null,
                ...(actor.clientId ? { visibility: 'CLIENT' as const } : {}),
              },
              select: {
                id: true,
                title: true,
                category: true,
                contractId: true,
                visibility: true,
                updatedAt: true,
              },
              orderBy: { updatedAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('tasks:view')
        ? {
            tasks: {
              where: { ...scope, deletedAt: null },
              select: { id: true, title: true, status: true, priority: true, dueAt: true },
              orderBy: { dueAt: 'asc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('calendar:view')
        ? {
            calendarEvents: {
              where: {
                ...scope,
                startsAt: { gte: new Date() },
                ...(actor.clientId
                  ? {
                      OR: [
                        { matterId: null },
                        {
                          matter: {
                            ...scope,
                            deletedAt: null,
                            confidential: false,
                          },
                        },
                      ],
                    }
                  : {}),
              },
              select: {
                id: true,
                title: true,
                type: true,
                startsAt: true,
                endsAt: true,
                timezone: true,
              },
              orderBy: { startsAt: 'asc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('notes:view')
        ? {
            internalNotes: {
              where: { ...scope, deletedAt: null },
              select: { id: true, body: true, createdAt: true, createdById: true },
              orderBy: { createdAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
      ...(can('messages:view')
        ? {
            clientMessages: {
              where: { ...scope, deletedAt: null },
              select: { id: true, body: true, publishedAt: true, createdById: true },
              orderBy: { publishedAt: 'desc' as const },
              take: 20,
            },
          }
        : {}),
    } as const satisfies Prisma.ClientInclude;
    const { clientRecord, timeline } = await this.prisma.$transaction(
      async (transaction) => {
        const clientRecord = (await transaction.client.findFirst({
          where: { id, organizationId: actor.organizationId, deletedAt: null },
          include: clientOverviewInclude,
        })) as Prisma.ClientGetPayload<{ include: typeof clientOverviewInclude }> | null;
        if (!clientRecord) throw new NotFoundException('Cliente não encontrado');
        const timeline = can('audit:view')
          ? await transaction.activityEvent.findMany({
              where: {
                organizationId: actor.organizationId,
                subjectType: 'client',
                subjectId: id,
              },
              select: {
                id: true,
                type: true,
                summary: true,
                metadata: true,
                occurredAt: true,
                actorUserId: true,
              },
              orderBy: { occurredAt: 'desc' },
              take: 50,
            })
          : [];
        return { clientRecord, timeline };
      },
      { maxWait: 10_000, timeout: 10_000 },
    );

    const {
      contacts,
      matters = [],
      contracts = [],
      receivables: loadedReceivables = [],
      payments = [],
      documents = [],
      tasks = [],
      calendarEvents: events = [],
      internalNotes: notes = [],
      clientMessages: messages = [],
      ...client
    } = clientRecord;
    const balanceReceivables = loadedReceivables as unknown as OverviewReceivable[];
    const receivables = balanceReceivables.slice(0, 50);
    const outstanding = calculateOutstandingByCurrency(
      balanceReceivables.map((receivable) => ({
        currency: receivable.currency,
        status: receivable.status,
        installments: receivable.installments.map((installment) => ({
          amount: installment.amount.toString(),
          status: installment.status,
          allocations: installment.allocations.map(({ amount }) => ({ amount: amount.toString() })),
          adjustments: installment.adjustments.map(({ amount, kind }) => ({
            amount: amount.toString(),
            kind,
          })),
        })),
      })),
    );
    return {
      client: { ...client, contacts },
      contacts,
      matters,
      contracts,
      financial: {
        receivables,
        payments,
        outstanding,
      },
      documents,
      tasks,
      upcomingEvents: events,
      internalNotes: notes,
      clientMessages: messages,
      timeline,
    };
  }

  async create(actor: AuthenticatedActor, input: CreateClientInput) {
    let taxIdNormalized: string | undefined;
    try {
      taxIdNormalized = normalizeAndValidateTaxId(input.taxId);
    } catch {
      throw new BadRequestException('CPF/CNPJ inválido');
    }
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const client = await transaction.client.create({
          data: {
            organizationId: actor.organizationId,
            type: input.type,
            displayName: input.displayName,
            ...(input.legalName ? { legalName: input.legalName } : {}),
            ...(taxIdNormalized ? { taxIdNormalized } : {}),
            ...(input.email ? { email: input.email.toLowerCase() } : {}),
            ...(input.phone ? { phone: input.phone } : {}),
            ...(input.source ? { source: input.source } : {}),
            ...(input.address ? { address: input.address as Prisma.InputJsonValue } : {}),
            ...(input.customFields
              ? { customFields: input.customFields as Prisma.InputJsonValue }
              : {}),
          },
        });
        await this.audit.record(transaction, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          action: 'CREATE',
          resource: 'client',
          resourceId: client.id,
          after: client,
        });
        return client;
      });
    } catch (error) {
      if (
        taxIdNormalized &&
        matchesUniqueConstraint(error, {
          fieldNames: ['tax_id_normalized', 'taxIdNormalized'],
          indexName: 'clients_organization_id_tax_id_normalized_key',
        })
      ) {
        throw new ConflictException('Este CPF/CNPJ já está cadastrado nesta organização.');
      }
      throw error;
    }
  }

  async update(actor: AuthenticatedActor, id: string, input: UpdateClientInput) {
    const before = await this.get(actor, id);
    const { taxId, address, customFields, expectedUpdatedAt, ...changes } = input;
    let taxIdNormalized: string | undefined;
    try {
      taxIdNormalized = taxId === undefined ? undefined : normalizeAndValidateTaxId(taxId);
    } catch {
      throw new BadRequestException('CPF/CNPJ inválido');
    }
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const client = await transaction.client.update({
          where: {
            id,
            organizationId: actor.organizationId,
            deletedAt: null,
            ...(expectedUpdatedAt ? { updatedAt: new Date(expectedUpdatedAt) } : {}),
          },
          data: {
            ...changes,
            ...(expectedUpdatedAt
              ? {
                  updatedAt: new Date(
                    Math.max(Date.now(), new Date(expectedUpdatedAt).getTime() + 1),
                  ),
                }
              : {}),
            ...(address !== undefined ? { address: address as Prisma.InputJsonValue } : {}),
            ...(customFields !== undefined
              ? { customFields: customFields as Prisma.InputJsonValue }
              : {}),
            ...(input.email !== undefined
              ? { email: input.email ? input.email.toLowerCase() : null }
              : {}),
            ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
            ...(input.source !== undefined ? { source: input.source || null } : {}),
            ...(taxId !== undefined ? { taxIdNormalized: taxIdNormalized ?? null } : {}),
          },
        });
        await this.audit.record(transaction, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          action: 'UPDATE',
          resource: 'client',
          resourceId: id,
          before,
          after: client,
        });
        return client;
      });
    } catch (error) {
      if (
        expectedUpdatedAt &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      )
        throw new ConflictException(
          'O cadastro foi alterado em outra sessão. Atualize a ficha antes de salvar.',
        );
      if (
        taxIdNormalized &&
        matchesUniqueConstraint(error, {
          fieldNames: ['tax_id_normalized', 'taxIdNormalized'],
          indexName: 'clients_organization_id_tax_id_normalized_key',
        })
      ) {
        throw new ConflictException('Este CPF/CNPJ ja esta cadastrado nesta organizacao.');
      }
      throw error;
    }
  }

  async archive(actor: AuthenticatedActor, id: string): Promise<void> {
    if (actor.clientId) throw new ForbiddenException('Operação restrita à equipe');
    const before = await this.get(actor, id);
    await this.prisma.$transaction(async (transaction) => {
      const archived = await transaction.client.updateMany({
        where: { id, organizationId: actor.organizationId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (!archived.count)
        throw new ConflictException('O cadastro foi alterado em outra sessão. Atualize a lista.');
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'DELETE',
        resource: 'client',
        resourceId: id,
        before,
      });
    });
  }

  async reactivate(actor: AuthenticatedActor, id: string): Promise<void> {
    if (actor.clientId) throw new ForbiddenException('Operação restrita à equipe');
    await this.prisma.$transaction(async (transaction) => {
      const where = { id, organizationId: actor.organizationId };
      const before = await transaction.client.findFirst({ where, select: { deletedAt: true } });
      if (!before) throw new NotFoundException('Cliente não encontrado');
      if (!before.deletedAt) return;
      const restored = await transaction.client.updateMany({
        where: { ...where, deletedAt: before.deletedAt },
        data: { deletedAt: null },
      });
      if (!restored.count)
        throw new ConflictException('O cadastro foi alterado em outra sessão. Atualize a lista.');
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'client',
        resourceId: id,
        before,
        after: { deletedAt: null },
        metadata: { operation: 'REACTIVATE' },
      });
    });
  }

  async addContact(actor: AuthenticatedActor, clientId: string, input: CreateContactInput) {
    await this.get(actor, clientId);
    return this.prisma.$transaction(async (transaction) => {
      if (input.isPrimary)
        await transaction.clientContact.updateMany({
          where: { organizationId: actor.organizationId, clientId },
          data: { isPrimary: false },
        });
      const contact = await transaction.clientContact.create({
        data: { organizationId: actor.organizationId, clientId, ...input },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'client_contact',
        resourceId: contact.id,
        after: contact,
      });
      return contact;
    });
  }

  async updateContact(
    actor: AuthenticatedActor,
    clientId: string,
    contactId: string,
    input: UpdateContactInput,
  ) {
    await this.get(actor, clientId);
    const before = await this.prisma.clientContact.findFirst({
      where: { id: contactId, clientId, organizationId: actor.organizationId },
    });
    if (!before) throw new NotFoundException('Contato não encontrado');
    return this.prisma.$transaction(async (transaction) => {
      if (input.isPrimary)
        await transaction.clientContact.updateMany({
          where: { organizationId: actor.organizationId, clientId },
          data: { isPrimary: false },
        });
      const contact = await transaction.clientContact.update({
        where: { id: contactId },
        data: input,
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'client_contact',
        resourceId: contactId,
        before,
        after: contact,
      });
      return contact;
    });
  }
}
