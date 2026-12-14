import { spawn } from 'node:child_process';
import { loadLocalEnvironment, validateOperation } from './safety.mjs';

const args = process.argv.slice(2);
const projectRef = loadLocalEnvironment().SUPABASE_PROJECT_REF;
const apply = args.includes('--apply');
const confirmations = args.filter((arg) => arg.startsWith('--confirm-project='));
if (
  args.some((arg) => arg !== '--apply' && !arg.startsWith('--confirm-project=')) ||
  args.filter((arg) => arg === '--apply').length > 1 ||
  confirmations.length > 1
) {
  throw new Error('Operacao bloqueada: argumentos nao permitidos.');
}
const confirmation = confirmations[0]?.slice('--confirm-project='.length);
if ((apply || confirmations.length) && (!confirmation || confirmation !== projectRef)) {
  throw new Error('Aplicar exige --confirm-project igual ao projeto confirmado.');
}
validateOperation('remote-migrate', process.env);
const directUrl = process.env.DIRECT_URL;

const privateValues = Object.entries(process.env)
  .filter(
    ([key, value]) =>
      value && /SECRET|TOKEN|PASSWORD|PRIVATE|DATABASE_URL|DIRECT_URL|SERVICE_ROLE/.test(key),
  )
  .map(([, value]) => value);
privateValues.push(new URL(directUrl).password, decodeURIComponent(new URL(directUrl).password));
const redact = (text) =>
  privateValues
    .filter(Boolean)
    .reduce((output, secret) => output.replaceAll(secret, '[REDACTED]'), text);

async function run(args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { shell: false, windowsHide: true });
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      process.stdout.write(redact(output));
      if (code === 0) resolve();
      else reject(new Error('A operação falhou; nenhuma confirmação automática será tentada.'));
    });
  });
}

await run([
  'node_modules/supabase/dist/supabase.js',
  'db',
  'push',
  '--db-url',
  directUrl,
  ...(apply ? ['--yes'] : ['--dry-run']),
]);
