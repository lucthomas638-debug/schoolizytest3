// Construit la version publiée du site dans dist/ : HTML, CSS et JavaScript compressés.
// Lancé automatiquement par Cloudflare Pages (commande « npm run build », dossier publié « dist »).
// Le site fonctionne pareil ; le code est seulement beaucoup plus difficile à lire et plus léger à télécharger.
import { readdir, readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { minify as minifyJs } from 'terser';
import { minify as minifyHtml } from 'html-minifier-terser';
import CleanCSS from 'clean-css';

const OUT = 'dist';
const SKIP = new Set(['build.mjs', 'package.json', 'package-lock.json', 'README.md', '.gitignore']);
// Les noms globaux (fonctions appelées par onclick="…") ne sont jamais renommés : seules les variables locales le sont.
const TERSER = { ecma: 2020, compress: { passes: 2 }, mangle: true, format: { comments: false } };

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
let before = 0, after = 0;
for (const f of await readdir('.', { withFileTypes: true })) {
    if (!f.isFile() || SKIP.has(f.name) || f.name.startsWith('.')) continue;
    const src = await readFile(f.name, 'utf8').catch(() => null);
    let out = null;
    if (f.name.endsWith('.js')) {
        const r = await minifyJs(src, TERSER);
        out = r.code;
    } else if (f.name.endsWith('.html')) {
        out = await minifyHtml(src, {
            collapseWhitespace: true, conservativeCollapse: true, removeComments: true,
            minifyCSS: true, minifyJS: TERSER, decodeEntities: false, keepClosingSlash: true
        });
    } else if (f.name.endsWith('.css')) {
        out = new CleanCSS({ level: 1 }).minify(src).styles;
    }
    if (out !== null) {
        await writeFile(`${OUT}/${f.name}`, out);
        before += Buffer.byteLength(src); after += Buffer.byteLength(out);
    } else await copyFile(f.name, `${OUT}/${f.name}`);   // _headers, images…
}
console.log(`Schoolizy : ${(before / 1024).toFixed(0)} Ko → ${(after / 1024).toFixed(0)} Ko (dossier ${OUT}/)`);
