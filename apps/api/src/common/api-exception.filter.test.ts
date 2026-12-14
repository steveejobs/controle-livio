import {
  PayloadTooLargeException,
  ServiceUnavailableException,
  type ArgumentsHost,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@livio/db';
import { ApiExceptionFilter, sanitizeRequestPath } from './api-exception.filter';

describe('API error path sanitization', () => {
  it.each([
    ['40001', false],
    ['40P01', false],
    ['40001', true],
    ['40P01', true],
  ] as const)('maps SQLSTATE %s to a safe conflict (direct adapter: %s)', (code, direct) => {
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ originalUrl: '/v1/finance/payments', headers: {}, id: 'conflict' }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    const error = new Prisma.PrismaClientKnownRequestError('Synthetic raw conflict', {
      code: 'P2010',
      clientVersion: '7.10.1',
      meta: {
        driverAdapterError: { cause: { originalCode: code, originalMessage: 'secret-bank-data' } },
      },
    });
    const failure = direct
      ? Object.assign(new Error('TransactionWriteConflict'), {
          name: 'DriverAdapterError',
          cause: {
            kind: 'TransactionWriteConflict',
            originalCode: code,
            originalMessage: 'secret-bank-data',
          },
        })
      : error;
    new ApiExceptionFilter().catch(failure, host);
    expect(response.status).toHaveBeenCalledWith(409);
    expect(JSON.stringify(json.mock.calls)).not.toContain('secret-bank-data');
  });
  it('normalizes the Multer upload limit response', () => {
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          originalUrl: '/v1/documents',
          headers: {},
          id: 'upload-limit',
        }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    new ApiExceptionFilter().catch(new PayloadTooLargeException('File too large'), host);
    expect(response.status).toHaveBeenCalledWith(413);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'payload_too_large',
        message: 'A requisição excede o limite de upload.',
      }),
    );
  });

  it('never copies exception secrets or financial payloads into logs or the response', () => {
    const error = vi.fn();
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          originalUrl: '/v1/public/signatures/secret-signature/sign?token=secret-query',
          headers: {},
          id: 'correlation-id',
          log: { error },
        }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    new ApiExceptionFilter().catch(
      new Error('secret-signature secret-query bank-account amount=1234.56'),
      host,
    );
    expect(error).toHaveBeenCalledWith(
      { requestId: 'correlation-id', statusCode: 500 },
      'Falha não tratada',
    );
    const serialized = JSON.stringify([error.mock.calls, json.mock.calls]);
    for (const secret of ['secret-signature', 'secret-query', 'bank-account', '1234.56']) {
      expect(serialized).not.toContain(secret);
    }
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });
  it('provides a safe scanner outage message and logs only the classification', () => {
    const error = vi.fn();
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }) };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          originalUrl: '/v1/documents',
          headers: {},
          id: 'scanner-failure',
          log: { error },
        }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    new ApiExceptionFilter().catch(
      new ServiceUnavailableException({
        dependency: 'scanner',
        phase: 'upstream_http',
        upstreamStatus: 503,
        message: 'private-provider-details',
      }),
      host,
    );
    expect(response.status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'service_unavailable',
        message:
          'A varredura de segurança está temporariamente indisponível. Tente novamente em instantes.',
      }),
    );
    expect(error).toHaveBeenCalledWith(
      {
        requestId: 'scanner-failure',
        statusCode: 503,
        dependency: 'scanner',
        phase: 'upstream_http',
        upstreamStatus: 503,
      },
      'Falha não tratada',
    );
    expect(JSON.stringify([error.mock.calls, json.mock.calls])).not.toContain(
      'private-provider-details',
    );
  });
  it('redacts public signature tokens and omits query strings', () => {
    expect(sanitizeRequestPath('/v1/public/signatures/synthetic-token/sign?return=secret')).toBe(
      '/v1/public/signatures/[REDACTED]/sign',
    );
  });

  it('preserves ordinary route paths', () => {
    expect(sanitizeRequestPath('/v1/clients/123/overview?limit=20')).toBe(
      '/v1/clients/123/overview',
    );
  });
});
