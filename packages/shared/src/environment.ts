import { z } from 'zod';

export const MAX_DOCUMENT_UPLOAD_SIZE_MB = 4;
export const MAX_CLIENT_PHOTO_SIZE_MB = MAX_DOCUMENT_UPLOAD_SIZE_MB;

const productionSupabaseProjectRef = 'ioebcdpyrszokdyaoaqv';

const postgresqlUrl = z
  .string()
  .url()
  .refine((value) => ['postgres:', 'postgresql:'].includes(new URL(value).protocol), {
    message: 'DATABASE_URL deve usar PostgreSQL',
  });

const baseEnvironmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const booleanEnvironmentValue = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true');

export const apiEnvironmentSchema = baseEnvironmentSchema
  .extend({
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    DATABASE_URL: postgresqlUrl,
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    SUPABASE_ENVIRONMENT: z.enum(['development', 'test', 'staging', 'production']).optional(),
    SUPABASE_PROJECT_REF: z
      .string()
      .regex(/^[a-z0-9-]{8,40}$/)
      .optional(),
    CONFIRM_SUPABASE_PROJECT_REF: z
      .string()
      .regex(/^[a-z0-9-]{8,40}$/)
      .optional(),
    SUPABASE_LOCAL: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((value) => value === true || value === 'true')
      .default(false),
    SUPABASE_URL: z.string().url(),
    SUPABASE_ANON_KEY: z.string().min(20),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    SUPABASE_AUTH_REDIRECT_URL: z.string().url().default('http://localhost:3000/auth/confirm'),
    STORAGE_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
    MAX_DOCUMENT_SIZE_MB: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_DOCUMENT_UPLOAD_SIZE_MB)
      .default(MAX_DOCUMENT_UPLOAD_SIZE_MB),
    CLAMAV_GATEWAY_URL: z
      .string()
      .url()
      .refine((value) => {
        const url = new URL(value);
        return (
          url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
        );
      })
      .optional(),
    CLAMAV_GATEWAY_TOKEN: z.string().min(32).optional(),
    DOCUMENT_SCANNING_UNAVAILABLE: booleanEnvironmentValue.default(false),
    VERCEL_ENV: z.string().optional(),
    CLAMAV_HOST: z.string().min(1).optional(),
    CLAMAV_PORT: z.coerce.number().int().min(1).max(65_535).default(3310),
    CLAMAV_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(10_000),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).optional(),
    SMTP_SECURE: booleanEnvironmentValue.default(true),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    SMTP_FROM: z.string().email().optional(),
    STORAGE_RECOVERY_DISPATCH_ENABLED: booleanEnvironmentValue.default(false),
    STORAGE_RECOVERY_DELETE_ENABLED: booleanEnvironmentValue.default(false),
    CRON_SECRET: z.string().min(32).optional(),
    VAPID_PUBLIC_KEY: z.string().min(20).optional(),
    VAPID_PRIVATE_KEY: z.string().min(20).optional(),
    VAPID_SUBJECT: z.string().min(8).optional(),
    TRUST_PROXY: booleanEnvironmentValue.default(false),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    API_RATE_LIMIT_READ: z.coerce.number().int().min(1).max(10_000).default(300),
    API_RATE_LIMIT_WRITE: z.coerce.number().int().min(1).max(10_000).default(60),
  })
  .superRefine((environment, context) => {
    if (Boolean(environment.CLAMAV_GATEWAY_URL) !== Boolean(environment.CLAMAV_GATEWAY_TOKEN)) {
      context.addIssue({
        code: 'custom',
        path: ['CLAMAV_GATEWAY_URL'],
        message: 'O gateway ClamAV exige URL HTTPS e token configurados em conjunto',
      });
    }
    const scannerConfigured = Boolean(environment.CLAMAV_HOST || environment.CLAMAV_GATEWAY_URL);
    if (
      environment.DOCUMENT_SCANNING_UNAVAILABLE &&
      (environment.SUPABASE_ENVIRONMENT !== 'staging' ||
        environment.SUPABASE_LOCAL ||
        scannerConfigured)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['DOCUMENT_SCANNING_UNAVAILABLE'],
        message: 'Operação sem varredura exige staging remoto com envios bloqueados',
      });
    }
    if (
      ['staging', 'production'].includes(environment.SUPABASE_ENVIRONMENT ?? '') &&
      !scannerConfigured &&
      !environment.DOCUMENT_SCANNING_UNAVAILABLE
    ) {
      context.addIssue({
        code: 'custom',
        path: ['CLAMAV_HOST'],
        message: 'Configure ClamAV por host ou gateway HTTPS autenticado antes de liberar uploads',
      });
    }
    const vapidConfigured = Boolean(
      environment.VAPID_PUBLIC_KEY || environment.VAPID_PRIVATE_KEY || environment.VAPID_SUBJECT,
    );
    if (
      vapidConfigured &&
      (!environment.VAPID_PUBLIC_KEY ||
        !environment.VAPID_PRIVATE_KEY ||
        !environment.VAPID_SUBJECT ||
        !/^(mailto:.+|https:\/\/.+)$/.test(environment.VAPID_SUBJECT))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['VAPID_PUBLIC_KEY'],
        message: 'Push exige VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT válidos',
      });
    }
    const origins = environment.CORS_ORIGINS.split(',').map((origin) => origin.trim());
    if (origins.some((origin) => origin === '*')) {
      context.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'CORS_ORIGINS não permite wildcard',
      });
    }
    if (
      environment.SUPABASE_PROJECT_REF &&
      environment.SUPABASE_PROJECT_REF !== environment.CONFIRM_SUPABASE_PROJECT_REF
    ) {
      context.addIssue({
        code: 'custom',
        path: ['CONFIRM_SUPABASE_PROJECT_REF'],
        message: 'Project ref Supabase nao confirmado',
      });
    }
    const databaseHost = new URL(environment.DATABASE_URL).hostname;
    const supabaseHost = new URL(environment.SUPABASE_URL).hostname;
    const expectedProjectRef = environment.SUPABASE_PROJECT_REF ?? supabaseHost.split('.')[0];
    const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
    if (
      environment.SUPABASE_LOCAL &&
      (environment.SUPABASE_ENVIRONMENT === 'production' ||
        !localHosts.has(databaseHost) ||
        !localHosts.has(supabaseHost))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['SUPABASE_LOCAL'],
        message: 'Stack Supabase local exige host local e ambiente nao produtivo',
      });
    }
    if (
      !environment.SUPABASE_LOCAL &&
      (!environment.DATABASE_URL.includes('supabase') ||
        !environment.DATABASE_URL.includes(expectedProjectRef ?? 'invalid-project-ref'))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL deve apontar para o projeto Supabase confirmado',
      });
    }
    if (
      !environment.SUPABASE_LOCAL &&
      !environment.SUPABASE_URL.includes(expectedProjectRef ?? 'invalid-project-ref')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['SUPABASE_URL'],
        message: 'SUPABASE_URL deve corresponder ao project ref confirmado',
      });
    }
    if (environment.NODE_ENV === 'production') {
      if (environment.VERCEL_ENV === 'preview' && environment.SUPABASE_ENVIRONMENT !== 'staging') {
        context.addIssue({
          code: 'custom',
          path: ['SUPABASE_ENVIRONMENT'],
          message: 'Preview Vercel exige o Supabase de homologação',
        });
      }
      if (environment.SUPABASE_ENVIRONMENT === 'staging') {
        const projectRef = environment.SUPABASE_PROJECT_REF;
        const supabaseUrl = new URL(environment.SUPABASE_URL);
        const databaseUrl = new URL(environment.DATABASE_URL);
        if (
          projectRef === productionSupabaseProjectRef ||
          supabaseUrl.origin !== `https://${projectRef}.supabase.co`
        ) {
          context.addIssue({
            code: 'custom',
            path: ['SUPABASE_URL'],
            message: 'Staging exige o endpoint HTTPS do projeto de homologação confirmado',
          });
        }
        if (
          databaseHost !== `db.${projectRef}.supabase.co` &&
          !(
            /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(databaseHost) &&
            databaseUrl.username.endsWith(`.${projectRef}`)
          )
        ) {
          context.addIssue({
            code: 'custom',
            path: ['DATABASE_URL'],
            message: 'Staging exige conexão PostgreSQL do projeto de homologação confirmado',
          });
        }
      }
      if (!['staging', 'production'].includes(environment.SUPABASE_ENVIRONMENT ?? '')) {
        context.addIssue({
          code: 'custom',
          path: ['SUPABASE_ENVIRONMENT'],
          message: 'Runtime de produção exige ambiente Supabase staging ou production',
        });
      }
      if (
        !environment.SUPABASE_PROJECT_REF ||
        environment.SUPABASE_PROJECT_REF !== environment.CONFIRM_SUPABASE_PROJECT_REF
      ) {
        context.addIssue({
          code: 'custom',
          path: ['CONFIRM_SUPABASE_PROJECT_REF'],
          message: 'Runtime de produção exige project ref confirmado',
        });
      }
      if (
        origins.some((origin) => {
          try {
            const url = new URL(origin);
            return url.protocol !== 'https:' || localHosts.has(url.hostname);
          } catch {
            return true;
          }
        })
      ) {
        context.addIssue({
          code: 'custom',
          path: ['CORS_ORIGINS'],
          message: 'Runtime de produção exige origens HTTPS não locais',
        });
      }
      const authRedirect = new URL(environment.SUPABASE_AUTH_REDIRECT_URL);
      if (authRedirect.protocol !== 'https:' || localHosts.has(authRedirect.hostname)) {
        context.addIssue({
          code: 'custom',
          path: ['SUPABASE_AUTH_REDIRECT_URL'],
          message: 'Runtime de produção exige redirect HTTPS não local',
        });
      }
    }
  });

export type ApiEnvironment = z.infer<typeof apiEnvironmentSchema>;

export function parseApiEnvironment(values: Record<string, unknown>): ApiEnvironment {
  return apiEnvironmentSchema.parse({ ...values, API_PORT: values.API_PORT ?? values.PORT });
}

export function parseCorsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
