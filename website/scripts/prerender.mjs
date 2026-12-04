// Build-time prerender: writes the server-rendered home page into dist/index.html so search
// engines and AI crawlers see the full content without running JavaScript. The browser still
// renders the app normally on load (main.tsx replaces this markup).
import { readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

const { render } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);
const appHtml = render();
const indexPath = path.join(dist, 'index.html');
const template = await readFile(indexPath, 'utf8');
const marker = '<div id="root"></div>';
if (!template.includes(marker)) throw new Error('prerender: <div id="root"></div> not found in dist/index.html');
await writeFile(indexPath, template.replace(marker, `<div id="root">${appHtml}</div>`));
await rm(ssrDir, { recursive: true, force: true });
console.log(`prerender: wrote ${Math.round(appHtml.length / 1024)} KB of HTML into dist/index.html`);
