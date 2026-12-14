import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';

const progressPattern =
  /^LIVIO_QA_TEST (START|END) ([a-z0-9-]+\.integrated\.e2e\.ts):([1-9]\d{0,6})(?: (passed|failed|timedOut|skipped|interrupted) (\d{1,9}))?$/;

export function parseTestProgress(line) {
  const match = progressPattern.exec(line.trim());
  if (!match || (match[1] === 'START' && match[4]) || (match[1] === 'END' && !match[4])) {
    return null;
  }
  return {
    event: match[1] === 'START' ? 'test-start' : 'test-end',
    file: match[2],
    line: Number(match[3]),
    ...(match[4] ? { status: match[4], durationMs: Number(match[5]) } : {}),
  };
}

function killOwnedGroup(child, signal) {
  if (!child.pid) return;
  try {
    if (process.platform === 'linux') process.kill(-child.pid, signal);
    else if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  } catch {
    // Only this owned process/group is targeted; it may already have exited.
  }
}

// This runner never forwards arbitrary child output live. Only the strict test-progress
// record format is forwarded, and the full captured output passes through the caller's sanitizer.
export function runBoundedCommand({
  command,
  args,
  env,
  cwd,
  label,
  timeoutMs,
  heartbeatMs = 30_000,
  graceMs = 5_000,
  sanitize,
  onEvent,
  writeOutput,
}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || typeof sanitize !== 'function') {
    throw new Error('Invalid bounded command configuration.');
  }
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const emit = (event, details = {}) =>
      onEvent({
        event,
        stage: label,
        elapsedMs: Math.round(performance.now() - started),
        ...details,
      });
    const child = spawn(command, args, {
      cwd,
      env,
      detached: process.platform === 'linux',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let pending = '';
    let discardLine = false;
    let overflow = false;
    let timedOut = false;
    let settled = false;
    let killTimer;
    let forceTimer;
    const maxCapture = 8 * 1024 * 1024;
    const heartbeat = setInterval(() => emit('heartbeat'), heartbeatMs);
    const deadline = setTimeout(() => {
      timedOut = true;
      emit('timeout');
      killOwnedGroup(child, 'SIGTERM');
      killTimer = setTimeout(() => killOwnedGroup(child, 'SIGKILL'), graceMs);
      forceTimer = setTimeout(() => {
        // A descendant holding a pipe must not prevent finalization.
        child.stdout.destroy();
        child.stderr.destroy();
        child.unref();
        finish(null, 'TIMEOUT');
      }, graceMs * 2);
    }, timeoutMs);

    function capture(which, chunk) {
      if (!overflow) {
        if (stdout.length + stderr.length + chunk.length > maxCapture) {
          // Discard the complete capture instead of emitting a truncated secret.
          stdout = '';
          stderr = '';
          overflow = true;
        } else if (which === 'stdout') stdout += chunk;
        else stderr += chunk;
      }
      if (which !== 'stdout') return;
      const lines = chunk.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        if (!discardLine) pending += lines[i];
        if (pending.length > 512) {
          pending = '';
          discardLine = true;
        }
        if (i < lines.length - 1) {
          if (!discardLine) {
            const progress = parseTestProgress(pending);
            if (progress) {
              const { event, ...details } = progress;
              emit(event, details);
            }
          }
          pending = '';
          discardLine = false;
        }
      }
    }

    function finish(code, signal) {
      if (settled) return;
      settled = true;
      clearInterval(heartbeat);
      clearTimeout(deadline);
      clearTimeout(killTimer);
      clearTimeout(forceTimer);
      if (timedOut) killOwnedGroup(child, 'SIGKILL');
      if (overflow)
        writeOutput('Captured command output exceeded the diagnostic limit; discarded safely.\n');
      else {
        const rendered = sanitize(stdout + stderr);
        if (rendered.trim()) writeOutput(rendered.endsWith('\n') ? rendered : rendered + '\n');
      }
      const status = timedOut ? 'TIMEOUT' : code === 0 ? 'PASS' : 'FAIL';
      emit('stage-end', { status, exitCode: Number.isInteger(code) ? code : null });
      if (status === 'PASS') resolve();
      else reject(new Error(label + ' finalizou: ' + status + (signal ? ' (' + signal + ')' : '')));
    }

    emit('stage-start', { timeoutMs });
    child.stdout.setEncoding('utf8').on('data', (chunk) => capture('stdout', chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk) => capture('stderr', chunk));
    child.once('error', () => finish(null, 'SPAWN_FAILED'));
    child.once('close', finish);
  });
}
