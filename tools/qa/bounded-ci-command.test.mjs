import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTestProgress, runBoundedCommand } from './bounded-ci-command.mjs';
import IntegratedProgressReporter from './integrated-progress-reporter.mjs';

function run(code, overrides = {}) {
  const events = [];
  const output = [];
  const { onEvent: observer, ...options } = overrides;
  const promise = runBoundedCommand({
    command: process.execPath,
    args: ['-e', code],
    cwd: process.cwd(),
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    label: 'synthetic-command',
    timeoutMs: 5000,
    heartbeatMs: 100,
    graceMs: 100,
    sanitize: (value) => value.replaceAll('SYNTHETIC_SECRET', '[REDACTED]'),
    onEvent: (event) => {
      events.push(event);
      observer?.(event);
    },
    writeOutput: (value) => output.push(value),
    ...options,
  });
  return { promise, events, output };
}

test('only strict source-location and result records are admitted', () => {
  assert.deepEqual(
    parseTestProgress('LIVIO_QA_TEST START calendar-recurrence.integrated.e2e.ts:23'),
    {
      event: 'test-start',
      file: 'calendar-recurrence.integrated.e2e.ts',
      line: 23,
    },
  );
  assert.deepEqual(parseTestProgress('LIVIO_QA_TEST END x.integrated.e2e.ts:1 passed 42'), {
    event: 'test-end',
    file: 'x.integrated.e2e.ts',
    line: 1,
    status: 'passed',
    durationMs: 42,
  });
  for (const line of [
    'LIVIO_QA_TEST START https://host/x.integrated.e2e.ts:1',
    'LIVIO_QA_TEST START x.integrated.e2e.ts:1 passed 42',
    'LIVIO_QA_TEST END x.integrated.e2e.ts:1',
    'LIVIO_QA_TEST END x.integrated.e2e.ts:1 passed 42 SYNTHETIC_SECRET',
    'LIVIO_QA_TEST START ../x.integrated.e2e.ts:1',
    'Bearer SYNTHETIC_SECRET',
  ])
    assert.equal(parseTestProgress(line), null);
});

test('progress arrives before completion, arbitrary output is withheld and sanitized', async () => {
  let markStarted;
  const started = new Promise((resolve) => {
    markStarted = resolve;
  });
  const r = run(
    "process.stdout.write('LIVIO_QA_TEST START x.integrated.e2e.ts:1\\n');" +
      "process.stdout.write('Bearer SYNTHETIC_');" +
      "setTimeout(()=>process.stdout.write('SECRET\\n'),70);" +
      "setTimeout(()=>process.stdout.write('LIVIO_QA_TEST END x.integrated.e2e.ts:1 passed 700\\n'),700);",
    {
      onEvent: (event) => {
        if (event.event === 'test-start') markStarted();
      },
    },
  );
  await Promise.race([
    started,
    r.promise.then(() => {
      throw new Error('Command completed without a live test-start event.');
    }),
  ]);
  assert.ok(r.events.some((event) => event.event === 'test-start'));
  assert.equal(r.output.length, 0);
  await r.promise;
  assert.ok(r.events.some((event) => event.event === 'heartbeat'));
  assert.ok(r.events.some((event) => event.event === 'test-end'));
  assert.equal(r.events.at(-1).status, 'PASS');
  assert.match(r.output.join(''), /\[REDACTED\]/);
  assert.doesNotMatch(JSON.stringify([r.events, r.output]), /SYNTHETIC_SECRET/);
});

test('a nonzero exit stays failed and evidence is retained', async () => {
  const r = run("console.error('SYNTHETIC_SECRET');process.exitCode=7;");
  await assert.rejects(r.promise, /FAIL/);
  assert.equal(r.events.at(-1).exitCode, 7);
  assert.equal(r.events.at(-1).status, 'FAIL');
  assert.match(r.output.join(''), /\[REDACTED\]/);
});

test('hung command is stopped and recorded as timeout rather than passed', async () => {
  const r = run('setInterval(()=>{},1000);', { timeoutMs: 300, graceMs: 100 });
  await assert.rejects(r.promise, /TIMEOUT/);
  assert.ok(r.events.some((event) => event.event === 'timeout'));
  assert.equal(r.events.at(-1).status, 'TIMEOUT');
});

test('overlong untrusted progress line never becomes a valid record', async () => {
  const r = run(
    "process.stdout.write('x'.repeat(700));process.stdout.write('LIVIO_QA_TEST START x.integrated.e2e.ts:1\\n');",
  );
  await r.promise;
  assert.ok(!r.events.some((event) => event.event === 'test-start'));
});

test('reporter exposes source location and result only, not title or error', () => {
  const events = [];
  const original = process.stdout.write;
  process.stdout.write = (value) => {
    events.push(value);
    return true;
  };
  try {
    const reporter = new IntegratedProgressReporter();
    const fixture = {
      title: 'SYNTHETIC_SECRET',
      location: { file: 'path/x.integrated.e2e.ts', line: 9 },
    };
    reporter.onTestBegin(fixture);
    reporter.onTestEnd(fixture, { status: 'failed', duration: 54, error: 'SYNTHETIC_SECRET' });
  } finally {
    process.stdout.write = original;
  }
  assert.equal(events.length, 2);
  assert.equal(parseTestProgress(events[0]).event, 'test-start');
  assert.equal(parseTestProgress(events[1]).status, 'failed');
  assert.doesNotMatch(events.join(''), /SYNTHETIC_SECRET/);
});

test(
  'Linux watchdog terminates the owned subprocess group, including a descendant',
  {
    skip: process.platform !== 'linux',
  },
  async () => {
    const code = [
      "const { spawn } = require('node:child_process');",
      "const nested = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' });",
      "process.on('SIGTERM', () => {});",
      "nested.on('close', () => process.exit(0));",
      "console.log('OWNED_DESCENDANT=' + nested.pid);",
      'setInterval(()=>{},1000);',
    ].join('');
    const r = run(code, { timeoutMs: 1200, graceMs: 500 });
    await assert.rejects(r.promise, /TIMEOUT/);
    const match = /OWNED_DESCENDANT=(\d+)/.exec(r.output.join(''));
    assert.ok(match, 'synthetic descendant must have been started');
    const pid = Number(match[1]);
    assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
    assert.equal(r.events.at(-1).status, 'TIMEOUT');
  },
);
