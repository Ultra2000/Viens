/**
 * Les fonds des images d'aperçu des liens (WhatsApp, iMessage…), dessinés avec les mêmes motifs que l'app.
 * Une image par type de soirée et par couleur, dans api/resources/posters ; l'API y écrit ensuite le titre.
 * À relancer si src/components/PosterArt.tsx change (demande Edge ou Chrome) :
 *   node scripts/affiches-partage.js
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const out = path.join(root, 'api/resources/posters');
const W = 1200;
const H = 630;

const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));
if (!browser) throw new Error('Edge ou Chrome introuvable : indique son chemin dans CHROME_PATH.');

/** Charge un fichier de l'app en remplaçant react-native-svg par de vraies balises SVG. */
function load(file) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const svg = { __esModule: true, default: 'svg', Circle: 'circle', Ellipse: 'ellipse', G: 'g', Path: 'path', Rect: 'rect' };
  const module = { exports: {} };
  const req = (name) => (name === '@/theme' ? load('src/theme/tokens.ts') : name === 'react-native-svg' ? svg : name === 'react-native' ? {} : require(name));
  new Function('require', 'module', 'exports', outputText)(req, module, module.exports);
  return module.exports;
}

const { PosterArt, partyMotif } = load('src/components/PosterArt.tsx');
const { colors, posterColors, posterAccent } = load('src/theme/tokens.ts');

const line = `stroke="${colors.ink}" stroke-width="5"`;
function confetti(color) {
  const a = posterAccent[color];
  const c = color === 'tangerine' ? colors.lime : colors.tangerine;
  return `<circle cx="640" cy="80" r="20" fill="${a}" ${line}/>
    <rect x="1112" y="520" width="38" height="38" fill="${a}" ${line} transform="rotate(-15 1131 539)"/>
    <circle cx="1140" cy="86" r="24" fill="${colors.surface}" ${line}/>
    <rect x="590" y="196" width="32" height="32" fill="${c}" ${line} transform="rotate(20 606 212)"/>
    <path d="M1096 200 q26 -28 52 0" fill="none" ${line} stroke-linecap="round"/>`;
}

fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'affiches-'));
for (const kind of ['cremaillere', 'anniv', 'afterwork', 'evjf', 'bde', 'autre']) {
  for (const color of Object.keys(posterColors)) {
    const motif = partyMotif(kind);
    const shapes = motif === 'shapes';
    const size = shapes ? H : 470;
    const art = renderToStaticMarkup(React.createElement(PosterArt, { motif, color, size })).replace('<svg ', `<svg x="${shapes ? W - H : 650}" y="${shapes ? 0 : 90}" `);
    const html = path.join(tmp, 'a.html');
    fs.writeFileSync(
      html,
      `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="display:block"><rect width="${W}" height="${H}" fill="${posterColors[color]}"/>${shapes ? '' : confetti(color)}${art}</svg>`,
    );
    const png = path.join(out, `${kind}-${color}.png`);
    execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(tmp, 'profil')}`, `--window-size=${W},${H}`, `--screenshot=${png}`, `file:///${html.replaceAll('\\', '/')}`], { stdio: 'ignore' });
    console.log(path.relative(root, png), Math.round(fs.statSync(png).size / 1024), 'Ko');
  }
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
