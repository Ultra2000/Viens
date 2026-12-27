/**
 * Vérifie le site en ligne, sans rien y modifier : npm run verifier
 * Une autre adresse : npm run verifier -- https://exemple.fr
 */
const site = (process.argv[2] ?? 'https://kichill.com').replace(/\/$/, '');
let failures = 0;

async function check(label, test) {
  let problem;
  try {
    problem = await test();
  } catch (e) {
    problem = e.cause?.code ?? e.message;
  }
  if (problem) failures++;
  console.log(`${problem ? 'NON' : 'ok '}  ${label}${problem ? ` : ${problem}` : ''}`);
}

const get = (path, options) => fetch(path.startsWith('http') ? path : site + path, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...options });

/** Attend ce statut, et ce texte s'il est donné. */
const page = (path, status, text) => async () => {
  const response = await get(path);
  const body = await response.text();
  if (response.status !== status) return `réponse ${response.status} au lieu de ${status}`;
  if (text && !body.includes(text)) return `« ${text} » est absent`;
};

await check('Le serveur et la base répondent', page('/up', 200));
await check('L’accueil est celui de l’app', page('/', 200, '/_expo/static/js/web/'));
await check('Un écran de l’app', page('/creer', 200, '/_expo/static/js/web/'));
await check('Un lien d’invitation, avec son aperçu', page('/c/verification', 200, 'og:title'));
await check('Une page inconnue', page('/nulle-part', 404));
await check('L’API répond, sans détails techniques', async () => {
  const response = await get('/api/v1/invitations/verification', { headers: { Accept: 'application/json' } });
  const body = await response.text();
  if (response.status !== 404 || !body.startsWith('{')) return `réponse ${response.status}`;
  if (body.includes('"trace"')) return 'APP_DEBUG doit être à false';
});
await check('Les fichiers de l’app, gardés par le navigateur', async () => {
  const script = (await (await get('/')).text()).match(/\/_expo\/static\/js\/web\/[^"]+\.js/)?.[0];
  if (!script) return 'aucun fichier trouvé';
  const response = await get(script);
  if (response.status !== 200) return `réponse ${response.status}`;
  if (!response.headers.get('cache-control')?.includes('immutable')) return 'pas de mise en cache';
});
for (const path of ['/conditions', '/confidentialite']) {
  await check(`${path} est complète`, async () => {
    const response = await get(path);
    if (response.status !== 200) return `réponse ${response.status}`;
    if ((await response.text()).includes('compléter]')) return 'LEGAL_EDITOR ou PRIVACY_CONTACT manque dans .env';
  });
}
await check('La page de suppression de compte', page('/supprimer-mon-compte', 200, 'Recevoir le lien'));
for (const path of ['/.env', '/api/.env', '/../.env', '/%2e%2e/.env', '/composer.json', '/artisan', '/storage/logs/laravel.log', '/web/index.html', '/.htaccess']) {
  await check(`${path} n’est pas public`, async () => {
    const response = await get(path);
    if (![301, 302, 400, 403, 404].includes(response.status)) return `réponse ${response.status}`;
  });
}
if (site.startsWith('https://')) {
  const redirects = (from) => async () => {
    const response = await get(from);
    const to = response.headers.get('location') ?? '';
    if (![301, 302, 308].includes(response.status) || !to.startsWith(site)) return `réponse ${response.status} ${to}`;
  };
  await check('http mène à https', redirects(site.replace('https:', 'http:') + '/conditions'));
  await check('www mène au site', redirects(site.replace('https://', 'https://www.') + '/conditions'));
}

console.log(failures ? `\n${failures} point${failures > 1 ? 's' : ''} à corriger.` : '\nTout est bon.');
process.exitCode = failures ? 1 : 0;
