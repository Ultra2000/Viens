/**
 * Prépare le paquet à envoyer sur l'hébergement : npm run paquet
 * Pour une autre adresse : npm run paquet -- https://exemple.fr
 *
 * dist/kichill-<date>.zip contient l'API avec ses dépendances, l'app web et le script d'installation.
 * Ni .env, ni base locale, ni photos, ni tests. La marche à suivre est dans serveur/LISEZ-MOI.md.
 */
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOMAIN = 'kichill.com';
const SITE = (process.argv[2] ?? `https://${DOMAIN}`).replace(/\/$/, '');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';

/** Inutile en ligne. */
const SKIPPED = /^api\/(tests|\.claude|resources\/(css|js))\/|^api\/(\.editorconfig|\.gitattributes|\.gitignore|\.npmrc|\.env[^/]*|AGENTS\.md|CLAUDE\.md|README\.md|boost\.json|package\.json|phpunit\.xml|vite\.config\.js)$/;

/** Lance une commande ; ses messages ne sont montrés qu'en cas d'échec. */
function run(command, cwd, env = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('error', fail);
    child.on('close', (status) => (status === 0 ? done() : fail(new Error(`Échec : ${command}\n${output.slice(-3000)}`))));
  });
}

function files(directory) {
  return readdirSync(directory, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const work = mkdtempSync(join(tmpdir(), 'kichill-'));
const target = join(work, 'kichill-nouveau');
const api = join(target, 'api');

try {
  if (git('status', '--porcelain', '--', 'api', 'src', 'assets', 'app.json', 'package.json', 'serveur').trim()) {
    console.log('Attention : le paquet contient des changements pas encore committés.');
  }

  console.log('1/3 · L’API');
  for (const file of git('ls-files', '-z', '-co', '--exclude-standard', '--', 'api').split('\0')) {
    if (!file || SKIPPED.test(file) || !existsSync(join(root, file))) continue;
    mkdirSync(dirname(join(target, file)), { recursive: true });
    cpSync(join(root, file), join(target, file));
  }

  console.log('2/3 · Ses dépendances, et l’app web (deux à trois minutes)');
  const web = join(work, 'web');
  const steps = await Promise.allSettled([
    run('composer install --no-dev --optimize-autoloader --no-interaction --no-progress', api),
    // Ces valeurs passent avant celles de .env.local.
    run(`npx expo export -p web --output-dir "${web}"`, root, { EXPO_PUBLIC_API_URL: `${SITE}/api/v1`, EXPO_PUBLIC_DEMO_TOKEN: '', CI: '1' }),
  ]);
  for (const step of steps) if (step.status === 'rejected') throw step.reason;

  const scripts = files(web).filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8'));
  if (!scripts.some((s) => s.includes(`${SITE}/api/v1`))) throw new Error(`L’app web n’appelle pas ${SITE}.`);
  if (scripts.some((s) => /https?:\/\/(192\.168\.|10\.|localhost:8000)/.test(s))) throw new Error('L’app web contient une adresse de développement.');
  // Les fichiers fixes sont publics ; les pages passent par Laravel, qui les choisit selon l'adresse.
  for (const name of ['_expo', 'assets', 'favicon.ico']) cpSync(join(web, name), join(api, 'public', name), { recursive: true });
  for (const name of ['_expo', 'assets', 'favicon.ico']) rmSync(join(web, name), { recursive: true });
  rmSync(join(api, 'public', '_expo', '.routes.json'), { force: true });
  renameSync(web, join(api, 'web'));

  console.log('3/3 · Le paquet');
  for (const name of ['installer.sh', 'env.exemple']) {
    // Les réglages d'exemple (adresse du site, e-mails) suivent l'adresse choisie.
    const text = readFileSync(join(root, 'serveur', name), 'utf8').replaceAll('\r\n', '\n').replaceAll(DOMAIN, new URL(SITE).host);
    writeFileSync(join(target, name), text);
  }
  const leaked = files(target).filter((f) => /[\\/]\.env$|\.sqlite$|\.log$/.test(f));
  if (leaked.length) throw new Error(`Fichiers privés dans le paquet : ${leaked.join(', ')}`);

  const date = new Date();
  const stamp = [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join('');
  const zip = join(root, 'dist', `kichill-${stamp}.zip`);
  mkdirSync(dirname(zip), { recursive: true });
  rmSync(zip, { force: true });
  if (windows) execFileSync(join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, '-C', work, 'kichill-nouveau'], { stdio: 'inherit' });
  else execFileSync('zip', ['-qr', zip, 'kichill-nouveau'], { cwd: work, stdio: 'inherit' });

  console.log(`\nPrêt : ${zip} (${Math.round(statSync(zip).size / 1e6)} Mo, ${files(target).length} fichiers)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
