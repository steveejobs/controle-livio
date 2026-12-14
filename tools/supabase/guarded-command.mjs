import { spawnSync } from 'node:child_process';
import { loadLocalEnvironment, validateOperation } from './safety.mjs';

const [action, ...rest] = process.argv.slice(2);
const commands = {
  'local-reset': ['node_modules/supabase/dist/supabase.js', 'db', 'reset', '--local'],
  'database-tool': [
    'node_modules/prisma/build/index.js',
    'studio',
    '--schema',
    'packages/db/prisma/schema.prisma',
  ],
};
if (!Object.hasOwn(commands, action) || rest.length) {
  throw new Error('Operacao bloqueada: argumentos ou comando nao permitidos.');
}
const env = loadLocalEnvironment();
validateOperation(action, env);
const child = spawnSync(process.execPath, commands[action], {
  stdio: 'inherit',
  env,
  shell: false,
});
if (child.error) throw new Error('Nao foi possivel iniciar a ferramenta validada.');
process.exitCode = child.status ?? 1;
