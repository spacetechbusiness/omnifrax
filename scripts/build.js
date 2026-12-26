// Makes the single-file libraries and the demo pages in docs/, which GitHub Pages serves.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import './make-schema.js';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(at('docs'), { recursive: true });
const about = (what) => `/*! omnifrax ${what}, version 0.1.0. Copyright 2026 Kumaran Kanniappan. Apache-2.0.`;
const common = { bundle: true, format: 'esm', target: 'es2022', legalComments: 'eof', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning', charset: 'utf8' };
const parts = {
  omnifrax_frontend: ' Includes React (MIT).', omnifrax_backend: ' Includes multiomniandrometocs (Apache-2.0).',
  omnifrax_nosql: ' Includes multiomniandrometocs (Apache-2.0).', omnifrax_studio: ' Includes acorn (MIT) and multiomniandrometocs (Apache-2.0).',
};
for (const [name, more] of Object.entries(parts)) {
  await build({ ...common, minify: true, entryPoints: [at(`src/${name}.js`)], outfile: at(`docs/${name}.js`), banner: { js: `${about(name)}${more} */` } });
}
for (const [from, to] of [['page', 'studio'], ['glasses', 'glasses']]) {
  await build({ ...common, minify: true, entryPoints: [at(`src/site/${from}.js`)], outfile: at(`docs/${to}.js`), banner: { js: `${about(`${to} page`)} */` }, external: ['./omnifrax_*'] });
}
copyFileSync(at('schema/omnifrax.schema.json'), at('docs/omnifrax.schema.json'));
copyFileSync(at('examples/clinic.omnifrax.json'), at('docs/demo.json'));
const outputs = JSON.parse(readFileSync(at('examples/old-code/outputs.json'), 'utf8'));
const samples = readdirSync(at('examples/old-code')).filter((f) => f !== 'outputs.json').map((file) => ({ file, code: readFileSync(at(`examples/old-code/${file}`), 'utf8'), ...(outputs[file] && { output: outputs[file] }) }));
writeFileSync(at('docs/samples.json'), JSON.stringify(samples));
writeFileSync(at('docs/.nojekyll'), '');
console.log('Made docs/');
