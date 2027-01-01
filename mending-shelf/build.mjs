import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false });
const range = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F', vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9,U+20AB' };
const face = (name, pkg, w, st) => Object.keys(range).map((s) => `@font-face{font-family:"${name}";font-weight:${w};font-style:${st};font-display:swap;unicode-range:${range[s]};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-${s}-${w}-${st}.woff2`).toString('base64')})}`).join('');
const fonts = face('Fraunces', 'fraunces', 400, 'normal') + face('Fraunces', 'fraunces', 600, 'normal') + face('Fraunces', 'fraunces', 400, 'italic') + face('Be Vietnam Pro', 'be-vietnam-pro', 400, 'normal') + face('Be Vietnam Pro', 'be-vietnam-pro', 600, 'normal');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*GAME*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', html); console.log('dist/index.html', (html.length / 1024).toFixed(0), 'KB');
