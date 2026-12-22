// Keeps the book honest: its examples run, its includes and links resolve, its
// numbers come from the code, and every module of the lab is accounted for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TABLE, TABLES, pagePath } from './table.mjs';

const root = resolve(import.meta.dirname, '..');
const doc = join(root, 'doc');
const pages = readdirSync(doc).filter((name) => name.endsWith('.md'));
const read = (name) => readFileSync(join(doc, name), 'utf8');
const lab = join(doc, 'lab');
const sources = readdirSync(lab, { recursive: true }).filter((name) => /\.(mjs|html|css)$/.test(name));
const source = (name) => readFileSync(join(lab, name), 'utf8');
const includes = pages.flatMap((page) =>
  [...read(page).matchAll(/\{\{#include (.+?)\}\}/g)].map(([, target]) => ({ page, path: target.split(':')[0], anchor: target.split(':')[1] })),
);

test('the examples in the book run', async () => {
  let count = 0;
  for (const page of pages) {
    for (const [, block] of read(page).matchAll(/^```js\n([\s\S]*?)^```/gm)) {
      if (block.includes('{{#include')) continue;
      const module = block.replaceAll("from './lab/", `from '${pathToFileURL(join(doc, 'lab'))}/`);
      await import(`data:text/javascript,${encodeURIComponent(module)}`);
      count++;
    }
  }
  assert.equal(count, 40);
});

test('anchors are included, closed and used', () => {
  const used = new Set();
  for (const { page, path, anchor } of includes) {
    assert.ok(existsSync(join(doc, path)), `${page}: ${path}`);
    assert.ok(readFileSync(join(doc, path), 'utf8').includes(`ANCHOR: ${anchor}\n`), `${page}: ${path}:${anchor}`);
    used.add(`${path}:${anchor}`);
  }
  for (const name of sources) {
    const text = source(name);
    const starts = [...text.matchAll(/\/\/ ANCHOR: (\S+)/g)].map((m) => m[1]);
    const ends = [...text.matchAll(/\/\/ ANCHOR_END: (\S+)/g)].map((m) => m[1]);
    assert.deepEqual(starts.sort(), ends.sort(), name);
    for (const anchor of starts) assert.ok(used.has(`lab/${name}:${anchor}`), `lab/${name}:${anchor} is in no page`);
  }
});

/** The ids mdBook gives the headings of a page. */
function headings(text) {
  const prose = text.replace(/^```[\s\S]*?^```/gm, '');
  return [...prose.matchAll(/^#{1,6}\s+(.*?)\s*$/gm)].map(([, title]) =>
    title
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .replaceAll(' ', '-'),
  );
}

test('links between pages resolve, and every page is in the summary', () => {
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\((?!https?:)([^)\s]+)\)/g)) {
      const [path, fragment] = target.split('#');
      assert.ok(existsSync(join(doc, path || page)), `${page}: ${target}`);
      if (fragment) assert.ok(headings(read(path || page)).includes(fragment), `${page}: no heading for ${target}`);
    }
    if (page !== 'SUMMARY.md') assert.ok(read('SUMMARY.md').includes(`(${page})`), `${page} is not in the summary`);
  }
});

test('the convergence tables match the code (node tests/table.mjs rewrites them)', () => {
  for (const [page, table] of Object.entries(TABLES)) assert.equal(readFileSync(pagePath(page), 'utf8').match(TABLE)[2], table(), page);
});

test('every module of the labs is loaded by a page or by another module', () => {
  // Resolve what each file names against the folder it is in.
  const loaded = new Set();
  for (const name of sources) {
    for (const [, target] of source(name).matchAll(/(?:from |src=|href=)['"](\.[^'"]+|[\w/]+\.(?:mjs|html|css))['"]/g)) {
      loaded.add(join(lab, name, '..', target));
    }
  }
  for (const { path } of includes) loaded.add(join(doc, path));
  for (const page of pages) for (const [, path] of read(page).matchAll(/\]\((lab\/[^)#]+)\)/g)) loaded.add(join(doc, path));
  for (const name of sources) {
    if (name !== 'index.html') assert.ok(loaded.has(join(lab, name)), name);
  }
});
