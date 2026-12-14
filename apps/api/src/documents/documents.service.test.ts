import { recoveryWriterDouble } from '../storage-recovery/writer-test-double';
import { createServer, type AddressInfo } from 'node:net';
import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { AuthenticatedActor } from '@livio/shared';
import { describe, expect, it, vi } from 'vitest';
import { DocumentsService } from './documents.service';
import { DocumentScannerService } from './document-scanner.service';

const actor: AuthenticatedActor = {
  userId: 'user',
  sessionId: 'session',
  organizationId: 'org-a',
  clientId: 'client-a',
  permissions: [],
};

describe('documentos privados', () => {
  it('verifica a imagem de identificação antes de devolver autorização de leitura', async () => {
    const scanner = { assertClean: vi.fn().mockResolvedValue(undefined) };
    const storage = { upload: vi.fn() };
    const service = new DocumentsService(
      {} as never,
      storage as never,
      {} as never,
      { get: vi.fn().mockReturnValue(4) } as never,
      {} as never,
      {} as never,
      scanner as never,
      recoveryWriterDouble(storage as never) as never,
    );
    const staff: AuthenticatedActor = {
      ...actor,
      clientId: undefined,
      permissions: ['clients:create'],
    };
    const image = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const file = {
      buffer: image,
      size: image.length,
      mimetype: 'image/png',
    } as Express.Multer.File;

    await expect(service.scanIdentification(actor, file)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.scanIdentification(staff, { ...file, mimetype: 'image/jpeg' }),
    ).rejects.toThrow('conteúdo incompatível');
    expect(scanner.assertClean).not.toHaveBeenCalled();

    await expect(service.scanIdentification(staff, file)).resolves.toBeUndefined();
    expect(scanner.assertClean).toHaveBeenCalledExactlyOnceWith(image, 'image/png');
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it.each([
    ['arquivo infectado', new UnprocessableEntityException('Arquivo de teste bloqueado')],
    ['scanner indisponível', new ServiceUnavailableException('Scanner de teste indisponível')],
  ])('%s não chega ao Storage nem cria metadados', async (_scenario, scannerError) => {
    const documentCreate = vi.fn();
    const transactionClient = {};
    const transaction = vi.fn(async (operation: (tx: unknown) => unknown) =>
      operation(transactionClient),
    );
    const prisma = { document: { create: documentCreate }, $transaction: transaction };
    const storage = { upload: vi.fn(), remove: vi.fn() };
    const auditRecord = vi.fn().mockResolvedValue(undefined);
    const audit = { record: auditRecord };
    const scanner = { assertClean: vi.fn().mockRejectedValue(scannerError) };
    const service = new DocumentsService(
      prisma as never,
      storage as never,
      audit as never,
      { get: vi.fn().mockReturnValue(4) } as never,
      {} as never,
      {} as never,
      scanner as never,
      recoveryWriterDouble(storage as never) as never,
    );
    const bytes = Buffer.from('%PDF-1.7 synthetic QA document');

    await expect(
      service.create(actor, { title: 'Documento seguro de teste', visibility: 'INTERNAL' }, {
        originalname: 'qa-document.pdf',
        mimetype: 'application/pdf',
        size: bytes.length,
        buffer: bytes,
      } as Express.Multer.File),
    ).rejects.toBe(scannerError);

    expect(scanner.assertClean).toHaveBeenCalledWith(bytes, 'application/pdf');
    expect(storage.upload).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
    expect(transaction).toHaveBeenCalledOnce();
    expect(documentCreate).not.toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(
      transactionClient,
      expect.objectContaining({
        action: 'CREATE',
        resource: 'document_upload',
        after: expect.objectContaining({
          outcome: 'blocked',
          mimeType: 'application/pdf',
          sizeBytes: bytes.length,
        }),
      }),
    );
    expect(auditRecord.mock.calls[0]?.[1]).not.toHaveProperty('after.fileName');
  });

  it('rejeita EICAR extraído da página PDF antes de promover o arquivo ao Storage', async () => {
    const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([600, 144]);
    const font = await pdf.embedFont(StandardFonts.Courier);
    page.drawText(eicar, { x: 12, y: 72, size: 9, font });
    const bytes = Buffer.from(await pdf.save());
    const scanned: Buffer[] = [];
    const server = createServer((socket) => {
      let input = Buffer.alloc(0);
      let file = Buffer.alloc(0);
      let commandRead = false;
      socket.on('data', (chunk) => {
        input = Buffer.concat([input, chunk]);
        if (!commandRead) {
          const commandEnd = input.indexOf(0);
          if (commandEnd < 0) return;
          input = input.subarray(commandEnd + 1);
          commandRead = true;
        }
        while (input.length >= 4) {
          const length = input.readUInt32BE(0);
          if (input.length < 4 + length) return;
          if (length > 0) file = Buffer.concat([file, input.subarray(4, 4 + length)]);
          input = input.subarray(4 + length);
          if (length === 0) {
            scanned.push(file);
            const isExtractedText =
              file.toString('ascii').includes(eicar) && !file.includes(Buffer.from('Tj'));
            socket.end(isExtractedText ? 'stream: Eicar-Test-Signature FOUND\0' : 'stream: OK\0');
            return;
          }
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address() as AddressInfo;
    const scanner = new DocumentScannerService({
      get: (key: string) =>
        ({
          SUPABASE_ENVIRONMENT: 'staging',
          SUPABASE_LOCAL: true,
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: address.port,
          CLAMAV_TIMEOUT_MS: 2_000,
        })[key],
    } as never);
    const storage = { upload: vi.fn(), remove: vi.fn() };
    const transactionClient = {};
    const transaction = vi.fn(async (operation: (tx: unknown) => unknown) =>
      operation(transactionClient),
    );
    const auditRecord = vi.fn().mockResolvedValue(undefined);
    const service = new DocumentsService(
      { $transaction: transaction } as never,
      storage as never,
      { record: auditRecord } as never,
      { get: vi.fn().mockReturnValue(4) } as never,
      {} as never,
      {} as never,
      scanner,
      recoveryWriterDouble(storage as never) as never,
    );
    try {
      await expect(
        service.create(actor, { title: 'Documento EICAR sintético', visibility: 'INTERNAL' }, {
          originalname: 'qa-eicar-page.pdf',
          mimetype: 'application/pdf',
          size: bytes.length,
          buffer: bytes,
        } as Express.Multer.File),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(scanned).toHaveLength(3);
      expect(scanned[0]?.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(scanned[2]?.toString('ascii')).toContain(eicar);
      expect(storage.upload).not.toHaveBeenCalled();
      expect(storage.remove).not.toHaveBeenCalled();
      expect(auditRecord).toHaveBeenCalledWith(
        transactionClient,
        expect.objectContaining({
          resource: 'document_upload',
          after: expect.objectContaining({ outcome: 'blocked', reason: 'content_rejected' }),
        }),
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it('não permite que o filtro da listagem substitua o cliente autenticado do portal', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const prisma = {
      document: { findMany, count },
      $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
    };
    const service = new DocumentsService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      recoveryWriterDouble({} as never) as never,
    );
    await service.list(actor, { clientId: 'outro-cliente', page: 1, pageSize: 25 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: actor.organizationId,
          clientId: actor.clientId,
          visibility: 'CLIENT',
        }),
      }),
    );
    expect(count).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ clientId: actor.clientId }) }),
    );
  });
  it('inclui organização, cliente do portal e visibilidade no filtro', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const prisma = { document: { findFirst } };
    const service = new DocumentsService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      recoveryWriterDouble({} as never) as never,
    );
    await expect(service.getDocument(actor, 'doc-b')).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-a',
          clientId: 'client-a',
          visibility: 'CLIENT',
        }),
      }),
    );
  });

  it('não assina URL quando o documento não pertence ao tenant', async () => {
    const storage = { signedUrl: vi.fn() };
    const prisma = { document: { findFirst: vi.fn().mockResolvedValue(null) } };
    const service = new DocumentsService(
      prisma as never,
      storage as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      recoveryWriterDouble(storage as never) as never,
    );
    await expect(service.downloadUrl(actor, 'foreign-document')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.signedUrl).not.toHaveBeenCalled();
  });

  it.each(['sucesso', 'falha de DOCX', 'falha de PDF', 'primeira emissão concorrente'])(
    'salva DOCX e PDF do rascunho juntos (%s)',
    async (scenario) => {
      const generatedActor: AuthenticatedActor = {
        ...actor,
        permissions: ['clients:view', 'documents:create'],
      };
      const client = {
        id: actor.clientId,
        type: 'PERSON',
        displayName: 'Cliente QA',
        legalName: null,
        taxIdNormalized: '52998224725',
        address: { street: 'Rua Central', number: '10', city: 'Balsas', state: 'MA' },
        customFields: {},
      };
      const documentFind = vi.fn().mockResolvedValue(null);
      const documentCreate = vi.fn().mockResolvedValue({
        id: 'generated-document',
        title: 'Gerado automaticamente · Declaração de hipossuficiência',
        status: 'DRAFT',
        versions: [{ id: 'version-1', sizeBytes: 4096n }],
      });
      const versionCreate = vi.fn().mockResolvedValue({ version: 2, sizeBytes: 13n });
      const existingDraftInTransaction = vi.fn(async ({ where }: { where: object }) => {
        if (!('category' in where)) return { currentVersion: 1 };
        return scenario === 'primeira emissão concorrente' ? { id: 'other-draft' } : null;
      });
      const transactionClient = {
        $queryRaw: vi.fn(),
        document: {
          create: documentCreate,
          findFirst: existingDraftInTransaction,
          update: vi.fn(),
        },
        documentVersion: { create: versionCreate },
        documentSigningRequest: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      };
      const prisma = {
        client: { findFirst: vi.fn().mockResolvedValue(client) },
        document: { findFirst: documentFind },
        $transaction: vi.fn(async (operation: (tx: unknown) => unknown) =>
          operation(transactionClient),
        ),
      };
      const storage = { upload: vi.fn().mockResolvedValue(undefined), remove: vi.fn() };
      const generator = {
        generate: vi.fn().mockResolvedValue(Buffer.from('PK\x03\x04mock')),
        generatePdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.7 mock')),
      };
      const settings = {
        forGeneration: vi.fn().mockResolvedValue({ template: 'Modelo de declaração' }),
      };
      const audit = { record: vi.fn().mockResolvedValue(undefined) };
      const config = { get: vi.fn().mockReturnValue(10) };
      const scannerError = new ServiceUnavailableException('Scanner de teste indisponível');
      const scanner = {
        assertClean: vi.fn(async (_buffer: Buffer, mime: string) => {
          if (scenario === 'falha de DOCX' && mime !== 'application/pdf') throw scannerError;
          if (scenario === 'falha de PDF' && mime === 'application/pdf') throw scannerError;
        }),
      };
      const service = new DocumentsService(
        prisma as never,
        storage as never,
        audit as never,
        config as never,
        generator as never,
        settings as never,
        scanner as never,
        recoveryWriterDouble(storage as never) as never,
      );
      const generatedResult = {
        id: 'generated-document',
        status: 'DRAFT',
        versions: [{ id: 'version-2', sizeBytes: String(Buffer.from('%PDF-1.7 mock').length) }],
      };
      vi.spyOn(service, 'getDocument').mockResolvedValue(generatedResult as never);

      const generation = service.generate(generatedActor, {
        clientId: actor.clientId!,
        category: 'HIPOSSUFICIENCIA',
      });

      if (scenario === 'falha de DOCX') {
        await expect(generation).rejects.toBe(scannerError);
        expect(scanner.assertClean).toHaveBeenCalledOnce();
        expect(storage.upload).not.toHaveBeenCalled();
        expect(documentCreate).not.toHaveBeenCalled();
        expect(versionCreate).not.toHaveBeenCalled();
        return;
      }

      if (scenario === 'falha de PDF') {
        await expect(generation).rejects.toBe(scannerError);
        expect(documentCreate).not.toHaveBeenCalled();
        expect(versionCreate).not.toHaveBeenCalled();
        expect(storage.remove).toHaveBeenCalledWith(
          storage.upload.mock.calls[0]?.[0],
          'legal-documents',
        );
        return;
      }

      if (scenario === 'primeira emissão concorrente') {
        await expect(generation).rejects.toMatchObject({ status: 409 });
        expect(documentCreate).not.toHaveBeenCalled();
        expect(versionCreate).not.toHaveBeenCalled();
        expect(storage.upload).toHaveBeenCalledTimes(2);
        for (const [key] of storage.upload.mock.calls) {
          expect(storage.remove).toHaveBeenCalledWith(key, 'legal-documents');
        }
        return;
      }

      const result = await generation;

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
        maxWait: 10_000,
        timeout: 15_000,
      });
      expect(result.status).toBe('DRAFT');
      expect(result.versions?.[0]?.sizeBytes).toBe(String(Buffer.from('%PDF-1.7 mock').length));
      expect(storage.upload).toHaveBeenCalledWith(
        expect.stringMatching(/^organizations\/org-a\/documents\/[0-9a-f-]{36}\//),
        Buffer.from('PK\x03\x04mock'),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'legal-documents',
      );
      const draftScope = expect.objectContaining({ signedFromRequests: { none: {} } });
      expect(documentFind).toHaveBeenCalledWith(expect.objectContaining({ where: draftScope }));
      expect(existingDraftInTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ where: draftScope }),
      );
      expect(documentCreate.mock.calls[0]![0].data).toMatchObject({
        clientId: actor.clientId,
        category: 'HIPOSSUFICIENCIA',
        visibility: 'INTERNAL',
        status: 'DRAFT',
      });
      expect(settings.forGeneration).toHaveBeenCalledWith('org-a', 'HIPOSSUFICIENCIA');
      expect(generator.generate).toHaveBeenCalledWith(
        'HIPOSSUFICIENCIA',
        client,
        expect.objectContaining({ template: 'Modelo de declaração' }),
      );
      expect(generator.generatePdf).toHaveBeenCalledWith(
        'HIPOSSUFICIENCIA',
        client,
        expect.objectContaining({ template: expect.any(String) }),
      );
      expect(versionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ version: 2, mimeType: 'application/pdf' }),
        }),
      );
      expect(prisma.$transaction).toHaveBeenCalledOnce();
      expect(audit.record).toHaveBeenCalledTimes(2);
    },
  );

  it('nega a geração sem permissão de leitura dos dados usados no documento', async () => {
    const service = new DocumentsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      recoveryWriterDouble({} as never) as never,
    );
    await expect(
      service.generate(actor, { clientId: actor.clientId!, category: 'HIPOSSUFICIENCIA' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
