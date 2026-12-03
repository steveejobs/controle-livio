import type { Request, Response } from 'express';
import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type ExceptionFilter,
} from '@nestjs/common';
import { Prisma, postgresErrorCode } from '@livio/db';
import type { ApiErrorBody } from '@livio/shared';

export function sanitizeRequestPath(path: string): string {
  const pathname = path.split('?', 1)[0] || '/';
  return pathname.replace(/(\/public\/signatures\/)[^/?#]+(?=\/|$)/g, '$1[REDACTED]');
}

function scannerDiagnostic(payload: string | object | undefined) {
  if (
    !payload ||
    typeof payload !== 'object' ||
    !('dependency' in payload) ||
    payload.dependency !== 'scanner' ||
    !('phase' in payload) ||
    typeof payload.phase !== 'string' ||
    !['configuration', 'transport', 'timeout', 'upstream_http', 'protocol'].includes(payload.phase)
  )
    return undefined;
  return {
    dependency: 'scanner',
    phase: payload.phase,
    ...('upstreamStatus' in payload &&
    typeof payload.upstreamStatus === 'number' &&
    Number.isInteger(payload.upstreamStatus) &&
    payload.upstreamStatus >= 100 &&
    payload.upstreamStatus <= 599
      ? { upstreamStatus: payload.upstreamStatus }
      : {}),
  };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const isHttpException = exception instanceof HttpException;
    const databaseError = isHttpException ? undefined : this.databaseError(exception);
    const status = isHttpException
      ? exception.getStatus()
      : (databaseError?.status ?? HttpStatus.INTERNAL_SERVER_ERROR);
    const exceptionResponse = isHttpException ? exception.getResponse() : undefined;
    const scanner =
      status === HttpStatus.SERVICE_UNAVAILABLE ? scannerDiagnostic(exceptionResponse) : undefined;
    const safeMessage = scanner
      ? 'A varredura de segurança está temporariamente indisponível. Tente novamente em instantes.'
      : (databaseError?.message ?? this.messageFor(status, exceptionResponse));
    const requestId = String(request.headers['x-request-id'] ?? request.id ?? 'unknown');
    const body: ApiErrorBody = {
      statusCode: status,
      code: this.codeFor(status),
      message: safeMessage,
      requestId,
      timestamp: new Date().toISOString(),
      path: sanitizeRequestPath(request.originalUrl),
    };

    if (status >= 500) {
      // Exceptions may embed signed URLs, SQL parameters and financial payloads.
      // Keep correlation and classification without serializing untrusted error data.
      const databaseCode =
        exception instanceof Prisma.PrismaClientKnownRequestError ? exception.code : undefined;
      const databaseState = postgresErrorCode(exception);
      request.log?.error(
        {
          requestId,
          statusCode: status,
          ...(databaseCode ? { databaseCode } : {}),
          ...(databaseState ? { databaseState } : {}),
          ...scanner,
        },
        'Falha não tratada',
      );
    }
    response.status(status).json(body);
  }

  private messageFor(status: number, payload: string | object | undefined): string {
    if (status >= 500) return 'Ocorreu um erro interno';
    if (status === HttpStatus.PAYLOAD_TOO_LARGE) return 'A requisição excede o limite de upload.';
    if (typeof payload === 'string') return payload;
    if (payload && 'message' in payload) {
      const message = payload.message;
      return Array.isArray(message) ? message.join('; ') : String(message);
    }
    return 'Não foi possível processar a solicitação';
  }

  private codeFor(status: number): string {
    return HttpStatus[status]?.toString().toLowerCase() ?? 'request_error';
  }

  private databaseError(exception: unknown): { status: number; message: string } | undefined {
    if (!(exception instanceof Prisma.PrismaClientKnownRequestError)) return undefined;

    if (
      exception.code === 'P2010' &&
      ['40001', '40P01'].includes(postgresErrorCode(exception) ?? '')
    )
      return {
        status: HttpStatus.CONFLICT,
        message: 'Os dados mudaram durante a operação. Atualize a tela e tente novamente.',
      };

    switch (exception.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          message:
            'Já existe um registro com esses dados. Confira as informações e tente novamente.',
        };
      case 'P2003':
        return {
          status: HttpStatus.CONFLICT,
          message:
            'Um vínculo relacionado mudou ou não está disponível. Atualize a tela e tente novamente.',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          message: 'O registro não foi encontrado. Atualize a tela e tente novamente.',
        };
      case 'P2034':
        return {
          status: HttpStatus.CONFLICT,
          message: 'Os dados mudaram durante a operação. Atualize a tela e tente novamente.',
        };
      default:
        return undefined;
    }
  }
}
