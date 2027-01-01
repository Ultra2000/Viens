/**
 * Compile l'app web et la dépose sur GitHub, dans la branche « site », où le serveur vient la chercher :
 *   npm run publier                          pour https://kichill.com
 *   npm run publier -- https://exemple.fr    pour une autre adresse
 *
 * Cette branche ne contient que la dernière version compilée, sans historique. Le code, lui, se pousse comme d'habitude.
 * La marche à suivre est dans serveur/LISEZ-MOI.md.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = new URL(process.argv[2] ?? 'https://kichill.com').origin;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'kichill-'));
const web = join(work, 'web');

/** Lance une commande ; ses messages ne sont montrés qu'en cas d'échec. */
function run(command, env = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('error', fail);
    child.on('close', (status) => (status === 0 ? done() : fail(new Error(`Échec : ${command}\n${output.slice(-3000)}`))));
  });
}

const git = (args, env = {}) => execFileSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim();

try {
  if (git(['status', '--porcelain', '--', 'src', 'assets', 'app.json', 'app.config.js', 'package.json'])) {
    throw new Error('L’app a des changements pas encore committés : committe-les d’abord.');
  }

  console.log(`1/2 · L’app web, pour ${SITE} (une à trois minutes)`);
  // Ces valeurs passent avant celles de .env.local.
  await run(`npx expo export -p web --output-dir "${web}"`, { EXPO_PUBLIC_API_URL: `${SITE}/api/v1`, EXPO_PUBLIC_DEMO_TOKEN: '', CI: '1' });

  const scripts = readdirSync(web, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith('.js'))
    .map((f) => readFileSync(join(f.parentPath, f.name), 'utf8'));
  if (!scripts.some((s) => s.includes(`${SITE}/api/v1`))) throw new Error(`L’app web n’appelle pas ${SITE}.`);
  if (scripts.some((s) => /https?:\/\/(192\.168\.|10\.|localhost:8000)/.test(s))) throw new Error('L’app web contient une adresse de développement.');

  // Les fichiers fixes sont publics ; les pages passent par Laravel, qui les choisit selon l'adresse.
  mkdirSync(join(work, 'public'));
  for (const name of ['_expo', 'assets']) renameSync(join(web, name), join(work, 'public', name));
  rmSync(join(work, 'public', '_expo', '.routes.json'), { force: true });
  rmSync(join(web, 'favicon.ico'), { force: true });
  writeFileSync(join(work, 'adresse'), `${new URL(SITE).host}\n`);

  console.log('2/2 · L’envoi sur GitHub');
  // Un index à part : la copie de travail et la branche en cours ne bougent pas.
  const env = { GIT_DIR: git(['rev-parse', '--absolute-git-dir']), GIT_WORK_TREE: work, GIT_INDEX_FILE: join(work, '.index') };
  execFileSync('git', ['-c', 'core.autocrlf=false', 'add', '-f', 'adresse', 'public', 'web'], { cwd: work, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  const tree = git(['write-tree'], env);
  const commit = git(['commit-tree', tree, '-m', `Site compilé pour ${SITE}, depuis ${git(['rev-parse', '--short', 'HEAD'])}`]);
  git(['push', '--quiet', '--force', 'origin', `${commit}:refs/heads/site`]);

  console.log('\nPublié. Si le code a changé, pousse-le aussi. Puis, sur le serveur, dans le dossier du projet :');
  console.log('git pull && bash serveur/installer.sh');
} finally {
  rmSync(work, { recursive: true, force: true });
}
