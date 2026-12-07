// Bygger den publiserte versjonen: obfuskerer src/game.js og flytter den ut av HTML-en.
// Kilden i src/ er lesbar; bare public/ blir deployet.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { transformSync } from 'esbuild';

rmSync('public', { recursive: true, force: true });
mkdirSync('public', { recursive: true });

const source = readFileSync('src/game.js', 'utf8');
const obfuscated = JavaScriptObfuscator.obfuscate(source, {
  target: 'browser',
  compact: true,
  simplify: true,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  renameProperties: false,        // canvas/WebAudio-API-navn må beholdes
  stringArray: true,
  stringArrayEncoding: ['rc4'],
  stringArrayThreshold: 0.8,
  rotateStringArray: true,
  shuffleStringArray: true,
  splitStrings: false,
  controlFlowFlattening: false,   // for tregt for en 60 fps-løkke
  deadCodeInjection: false,
  selfDefending: true,            // koden slutter å virke hvis den formateres/endres
  debugProtection: false,
  disableConsoleOutput: false,
  sourceMap: false,
}).getObfuscatedCode();

const sri = (data) => 'sha384-' + createHash('sha384').update(data).digest('base64');
const hash = createHash('sha256').update(obfuscated).digest('hex').slice(0, 10);
const file = `g-${hash}.js`;
writeFileSync(`public/${file}`, obfuscated);

// CSS ut av HTML-en, minimert
const css = transformSync(readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: true }).code;
const cssFile = `s-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css`;
writeFileSync(`public/${cssFile}`, css);

// Streng CSP: ingen inline script/stil, ingen eksterne kilder. Holdes lik med vercel.json
// (som i tillegg setter frame-ancestors, som ikke virker i <meta>).
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; " +
  "connect-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; " +
  "base-uri 'none'; form-action 'none'";

let html = readFileSync('src/index.html', 'utf8');
// Subresource Integrity: nettleseren nekter å kjøre/bruke filene hvis innholdet er endret
const jsSri = sri(obfuscated), cssSri = sri(css);
for (const [needle, repl] of [
  ['src="game.js"', `src="${file}" integrity="${jsSri}" crossorigin="anonymous"`],
  ['href="style.css"', `href="${cssFile}" integrity="${cssSri}" crossorigin="anonymous"`],
]) {
  if (!html.includes(needle)) throw new Error(`src/index.html mangler ${needle}`);
  html = html.replace(needle, repl);
}
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
if (/<style|\sstyle=|<script>|\son\w+=/i.test(html)) throw new Error('HTML inneholder fortsatt inline kode/stil');
writeFileSync('public/index.html', html);
cpSync('src/fonts', 'public/fonts', { recursive: true });

console.log(`bygget public/ (${file} ${(obfuscated.length / 1024).toFixed(0)} kB, ${cssFile} ${(css.length / 1024).toFixed(1)} kB, SRI på begge)`);
