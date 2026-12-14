import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { validateOperation } from './safety.mjs';

const production = 'ioebcdpyrszokdyaoaqv';
const qa = 'abcdefghijklmnopqrst';
const another = 'zyxwvutsrqponmlkjihg';
const remote = (ref = qa) => ({
  SUPABASE_ENVIRONMENT: 'development',
  SUPABASE_LOCAL: 'false',
  SUPABASE_PROJECT_REF: ref,
  CONFIRM_SUPABASE_PROJECT_REF: ref,
  SUPABASE_URL: 'https://' + ref + '.supabase.co',
  DATABASE_URL:
    'postgresql://postgres.' + ref + ':synthetic@aws-0-test.pooler.supabase.com:6543/postgres',
  DIRECT_URL:
    'postgresql://postgres.' + ref + ':synthetic@aws-0-test.pooler.supabase.com:5432/postgres',
});
const local = {
  SUPABASE_ENVIRONMENT: 'test',
  SUPABASE_LOCAL: 'true',
  SUPABASE_PROJECT_REF: 'local-fixture',
  SUPABASE_URL: 'http://127.0.0.1:54321',
  DATABASE_URL: 'postgresql://postgres:synthetic@127.0.0.1:54322/postgres',
};

for (const action of ['remote-migrate', 'database-tool', 'seed']) {
  for (const environment of ['development', 'test', 'staging', 'production']) {
    test(action + ' rejects protected ref labelled ' + environment, () => {
      assert.throws(
        () =>
          validateOperation(action, {
            ...remote(production),
            SUPABASE_ENVIRONMENT: environment,
            ALLOW_PRODUCTION_MIGRATION: 'true',
            ALLOW_DEVELOPMENT_SEED: 'true',
          }),
        /producao protegido/,
      );
    });
  }
}
for (const [name, change] of [
  [
    'foreign DB host',
    {
      DATABASE_URL:
        'postgresql://postgres:synthetic@db.' + another + '.supabase.co/postgres?ref=' + qa,
    },
  ],
  [
    'wrong pooler user',
    {
      DATABASE_URL:
        'postgresql://postgres.' +
        another +
        ':synthetic@aws-0-test.pooler.supabase.com/postgres?ref=' +
        qa,
    },
  ],
  [
    'spoofed pooler host',
    {
      DATABASE_URL:
        'postgresql://postgres.' +
        qa +
        ':synthetic@aws-0-test.pooler.supabase.com.invalid.example/postgres',
    },
  ],
  [
    'reference only in password',
    { DATABASE_URL: 'postgresql://postgres:' + qa + '@db.' + another + '.supabase.co/postgres' },
  ],
  ['wrong direct target', { DIRECT_URL: remote(another).DIRECT_URL }],
  ['transaction pooler for migration', { DIRECT_URL: remote().DATABASE_URL }],
  ['wrong Auth host', { SUPABASE_URL: 'https://' + another + '.supabase.co' }],
  ['unconfirmed reference', { CONFIRM_SUPABASE_PROJECT_REF: another }],
  ['wrong local marker', { SUPABASE_LOCAL: 'true' }],
  ['no TLS verification', { DIRECT_URL: remote().DIRECT_URL + '?sslmode=no-verify' }],
  [
    'host query override',
    { DIRECT_URL: remote().DIRECT_URL + '?host=db.' + production + '.supabase.co' },
  ],
  ['user query override', { DIRECT_URL: remote().DIRECT_URL + '?user=postgres.' + production }],
  [
    'duplicate TLS parameters',
    { DIRECT_URL: remote().DIRECT_URL + '?sslmode=require&sslmode=disable' },
  ],
  ['transaction mode on session port', { DIRECT_URL: remote().DIRECT_URL + '?pgbouncer=true' }],

  ['missing direct URL', { DIRECT_URL: '' }],
  ['configured protected reference', { PRODUCTION_SUPABASE_PROJECT_REF: qa }],
]) {
  test('migration rejects ' + name, () => {
    assert.throws(
      () => validateOperation('remote-migrate', { ...remote(), ...change }),
      /bloqueada/,
    );
  });
}
test('valid isolated session pooler accepted by guard only', () => {
  assert.doesNotThrow(() => validateOperation('remote-migrate', remote()));
});
test('valid direct connection accepted by guard only', () => {
  const direct =
    'postgresql://postgres:synthetic@db.' + qa + '.supabase.co:5432/postgres?sslmode=require';
  assert.doesNotThrow(() =>
    validateOperation('remote-migrate', { ...remote(), DIRECT_URL: direct }),
  );
});
test('unknown operation rejected', () => {
  assert.throws(() => validateOperation('unknown', remote()), /desconhecida/);
});
test('local guard accepts only explicit local configuration', () => {
  assert.doesNotThrow(() => validateOperation('local-reset', local));
  assert.doesNotThrow(() => validateOperation('database-tool', local));
  for (const change of [
    { SUPABASE_PROJECT_REF: production },
    { DATABASE_URL: remote().DATABASE_URL },
    { DATABASE_URL: '' },
    { SUPABASE_URL: remote().SUPABASE_URL },
    { SUPABASE_LOCAL: 'false' },
  ])
    assert.throws(() => validateOperation('local-reset', { ...local, ...change }), /bloqueada/);
});
test('seed requires authorization even in isolated development', () => {
  assert.throws(() => validateOperation('seed', remote()), /nao foi autorizado/);
  assert.doesNotThrow(() =>
    validateOperation('seed', { ...remote(), ALLOW_DEVELOPMENT_SEED: 'true' }),
  );
});
function blockedProcess(file, args, env, pattern) {
  const cwd = mkdtempSync(join(tmpdir(), 'livio-guard-'));
  try {
    const script = fileURLToPath(new URL(file, import.meta.url));
    const child = spawnSync(process.execPath, [script, ...args], {
      cwd,
      env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, ...env },
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.equal(child.error, undefined);
    assert.notEqual(child.status, 0);
    assert.match(child.stderr, pattern);
    assert.doesNotMatch(child.stdout + child.stderr, /synthetic@|postgresql:\/\//);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
test('actual migration entrypoint rejects production before launching a CLI', () => {
  blockedProcess(
    './migrate.mjs',
    ['--apply', '--confirm-project=' + production],
    remote(production),
    /producao protegido/,
  );
});
test('actual migration entrypoint requires explicit confirmation', () => {
  blockedProcess('./migrate.mjs', ['--apply'], remote(), /confirm-project/);
});
test('actual migration entrypoint refuses linked project override', () => {
  blockedProcess(
    './migrate.mjs',
    ['--apply', '--confirm-project=' + qa, '--linked'],
    remote(),
    /argumentos/,
  );
});
test('actual migration entrypoint rejects different DIRECT_URL', () => {
  blockedProcess(
    './migrate.mjs',
    [],
    { ...remote(), DIRECT_URL: remote(another).DIRECT_URL },
    /projeto confirmado/,
  );
});
test('actual local reset entrypoint rejects extra linked flag before execution', () => {
  blockedProcess('./guarded-command.mjs', ['local-reset', '--linked'], local, /argumentos/);
});
test('actual Studio entrypoint rejects target override before execution', () => {
  blockedProcess(
    './guarded-command.mjs',
    ['database-tool', '--url', remote(production).DATABASE_URL],
    remote(),
    /argumentos/,
  );
});
test('package scripts do not invoke unchecked linked/reset/studio commands', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts['db:migrate:deploy'], 'node tools/supabase/migrate.mjs --apply');
  assert.equal(
    pkg.scripts['db:migrate:dev'],
    'node tools/supabase/guarded-command.mjs local-reset',
  );
  assert.equal(pkg.scripts['db:seed:local'], 'node tools/supabase/guarded-command.mjs local-reset');
  assert.equal(pkg.scripts['db:studio'], 'node tools/supabase/guarded-command.mjs database-tool');
});

test('local Studio rejects query parameters that redirect its connection', () => {
  for (const key of ['host', 'hostaddr', 'user', 'port', 'dbname']) {
    assert.throws(
      () =>
        validateOperation('database-tool', {
          ...local,
          DATABASE_URL: local.DATABASE_URL + '?' + key + '=synthetic',
        }),
      /parametro PostgreSQL nao permitido/,
    );
  }
});

function fakeCli(file, args, env, bin, expected) {
  const cwd = mkdtempSync(join(tmpdir(), 'livio-guard-positive-'));
  try {
    const entry = join(cwd, bin);
    const trace = join(cwd, 'trace.json');
    mkdirSync(dirname(entry), { recursive: true });
    // The subprocess is only an inert test fixture: never install or run real database CLIs.
    writeFileSync(
      entry,
      'require("node:fs").writeFileSync(process.env.LIVIO_FAKE_TRACE, JSON.stringify(process.argv.slice(2)));',
    );
    const child = spawnSync(
      process.execPath,
      [fileURLToPath(new URL(file, import.meta.url)), ...args],
      {
        cwd,
        env: {
          SystemRoot: process.env.SystemRoot,
          PATH: process.env.PATH,
          ...env,
          LIVIO_FAKE_TRACE: trace,
        },
        encoding: 'utf8',
        timeout: 10000,
      },
    );
    assert.equal(child.error, undefined);
    assert.equal(child.status, 0, child.stderr);
    assert.deepEqual(JSON.parse(readFileSync(trace, 'utf8')), expected);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
test('dry-run selects the confirmed session URL and never linked target', () => {
  fakeCli('./migrate.mjs', [], remote(), 'node_modules/supabase/dist/supabase.js', [
    'db',
    'push',
    '--db-url',
    remote().DIRECT_URL,
    '--dry-run',
  ]);
});
test('explicit isolated apply passes only the confirmed session URL to inert fixture', () => {
  fakeCli(
    './migrate.mjs',
    ['--apply', '--confirm-project=' + qa],
    remote(),
    'node_modules/supabase/dist/supabase.js',
    ['db', 'push', '--db-url', remote().DIRECT_URL, '--yes'],
  );
});
test('local wrapper passes fixed loopback-only selector to inert fixture', () => {
  fakeCli(
    './guarded-command.mjs',
    ['local-reset'],
    local,
    'node_modules/supabase/dist/supabase.js',
    ['db', 'reset', '--local'],
  );
});
test('Studio wrapper passes only its fixed schema to inert fixture', () => {
  fakeCli('./guarded-command.mjs', ['database-tool'], local, 'node_modules/prisma/build/index.js', [
    'studio',
    '--schema',
    'packages/db/prisma/schema.prisma',
  ]);
});
