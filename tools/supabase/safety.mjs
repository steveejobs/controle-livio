import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';

// This project serves the public deployment even if a local .env labels it development.
const productionRef = 'ioebcdpyrszokdyaoaqv';
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const supportedActions = new Set(['local-reset', 'remote-migrate', 'database-tool', 'seed']);

export function loadLocalEnvironment(env = process.env) {
  for (const file of ['.env', '.env.infrastructure']) {
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(readFileSync(file, 'utf8')))) {
      env[key] ??= value;
    }
  }
  return env;
}

function fail(message) {
  throw new Error('Operacao Supabase bloqueada: ' + message);
}

function parseUrl(raw) {
  try {
    return new URL(raw ?? '');
  } catch {
    fail('URL obrigatoria ou invalida');
  }
}

function verifyQueryParameters(url, sessionOnly = false) {
  const allowedParams = new Set([
    'sslmode',
    'pgbouncer',
    'connection_limit',
    'pool_timeout',
    'connect_timeout',
    'schema',
    'application_name',
  ]);
  const seen = new Set();
  for (const key of url.searchParams.keys()) {
    if (!allowedParams.has(key) || seen.has(key)) fail('parametro PostgreSQL nao permitido');
    seen.add(key);
  }
  if (sessionOnly && url.searchParams.get('pgbouncer') === 'true') {
    fail('migration exige conexao de sessao');
  }
}

function isLocalDatabase(raw) {
  const url = parseUrl(raw);
  verifyQueryParameters(url);
  return (
    ['postgres:', 'postgresql:'].includes(url.protocol) &&
    localHosts.has(url.hostname) &&
    Boolean(url.username && url.pathname.slice(1))
  );
}

function isProtected(ref, env) {
  return ref === productionRef || Boolean(ref && ref === env.PRODUCTION_SUPABASE_PROJECT_REF);
}

function verifyDatabase(raw, ref, sessionOnly = false) {
  const url = parseUrl(raw);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.username ||
    !url.pathname.slice(1)
  ) {
    fail('URL PostgreSQL invalida');
  }
  verifyQueryParameters(url, sessionOnly);

  let user;
  try {
    user = decodeURIComponent(url.username);
  } catch {
    fail('usuario PostgreSQL invalido');
  }
  const direct = url.hostname === 'db.' + ref + '.supabase.co';
  const pooler =
    /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) &&
    user.endsWith('.' + ref) &&
    user.slice(0, -(ref.length + 1)).length > 0;
  if (!direct && !pooler) fail('URL PostgreSQL nao identifica o projeto confirmado');
  const port = url.port || '5432';
  if (port !== '5432' && !(pooler && !sessionOnly && port === '6543')) {
    fail('porta PostgreSQL incompativel com a operacao');
  }
  if (['disable', 'no-verify', 'allow', 'prefer'].includes(url.searchParams.get('sslmode'))) {
    fail('conexao remota exige TLS validado');
  }
}

export function validateOperation(action, env) {
  const environment = env.SUPABASE_ENVIRONMENT;
  const ref = env.SUPABASE_PROJECT_REF;
  if (!supportedActions.has(action)) fail('operacao desconhecida');
  if (!['development', 'test', 'staging', 'production'].includes(environment)) {
    fail('SUPABASE_ENVIRONMENT deve ser explicito');
  }
  // Convenience commands do not constitute an approved production change.
  if (environment === 'production' || isProtected(ref, env)) {
    fail('projeto de producao protegido; use procedimento separado e autorizado');
  }
  if (action === 'local-reset' || (action === 'database-tool' && env.SUPABASE_LOCAL === 'true')) {
    if (!['development', 'test'].includes(environment))
      fail('operacao local exige development/test');
    if (env.SUPABASE_LOCAL !== 'true') fail('SUPABASE_LOCAL=true e obrigatorio');
    if (!isLocalDatabase(env.DATABASE_URL)) fail('DATABASE_URL nao aponta para a stack local');
    const api = parseUrl(env.SUPABASE_URL);
    if (!['http:', 'https:'].includes(api.protocol) || !localHosts.has(api.hostname)) {
      fail('SUPABASE_URL nao aponta para a stack local');
    }
    return;
  }
  if (env.SUPABASE_LOCAL !== 'false') fail('operacao remota exige SUPABASE_LOCAL=false');
  if (!/^[a-z0-9]{20}$/.test(ref ?? '')) fail('SUPABASE_PROJECT_REF invalido');
  if (ref !== env.CONFIRM_SUPABASE_PROJECT_REF) fail('confirmacao do project ref nao confere');
  const api = parseUrl(env.SUPABASE_URL);
  if (
    api.origin !== 'https://' + ref + '.supabase.co' ||
    api.username ||
    api.password ||
    api.pathname !== '/' ||
    api.search ||
    api.hash
  ) {
    fail('SUPABASE_URL nao corresponde ao projeto confirmado');
  }
  verifyDatabase(env.DATABASE_URL, ref);
  if (action === 'remote-migrate') verifyDatabase(env.DIRECT_URL, ref, true);
  if (action === 'seed') {
    if (!['development', 'test'].includes(environment)) fail('seed exige development/test');
    if (env.ALLOW_DEVELOPMENT_SEED !== 'true') fail('seed nao foi autorizado');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action, ...rest] = process.argv.slice(2);
  if (rest.length) fail('argumentos adicionais nao permitidos');
  validateOperation(action, loadLocalEnvironment());
  process.stdout.write('Safeguard Supabase aprovado para ' + action + '.\n');
}
