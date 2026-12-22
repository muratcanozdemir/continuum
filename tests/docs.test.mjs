// Keeps the book honest: its examples run, its includes and links resolve, its
// numbers come from the code, and every module of the lab is accounted for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PAGE, TABLE, convergenceTable } from './table.mjs';

const root = resolve(import.meta.dirname, '..');
const doc = join(root, 'doc');
const pages = readdirSync(doc).filter((name) => name.endsWith('.md'));
const read = (name) => readFileSync(join(doc, name), 'utf8');
const includes = pages.flatMap((page) =>
  [...read(page).matchAll(/\{\{#include (.+?)\}\}/g)].map(([, target]) => ({ page, path: target.split(':')[0], anchor: target.split(':')[1] })),
);

test('the examples in the book run', async () => {
  let count = 0;
  for (const page of pages) {
    for (const [, block] of read(page).matchAll(/^```js\n([\s\S]*?)^```/gm)) {
      if (block.includes('{{#include')) continue;
      const source = block.replaceAll("from './lab/", `from '${pathToFileURL(join(doc, 'lab'))}/`);
      await import(`data:text/javascript,${encodeURIComponent(source)}`);
      count++;
    }
  }
  assert.equal(count, 1);
});

test('anchors are included, closed and used', () => {
  const used = new Set();
  for (const { page, path, anchor } of includes) {
    assert.ok(existsSync(join(doc, path)), `${page}: ${path}`);
    assert.ok(readFileSync(join(doc, path), 'utf8').includes(`ANCHOR: ${anchor}\n`), `${page}: ${path}:${anchor}`);
    used.add(`${path}:${anchor}`);
  }
  for (const name of readdirSync(join(doc, 'lab'))) {
    const text = readFileSync(join(doc, 'lab', name), 'utf8');
    const starts = [...text.matchAll(/\/\/ ANCHOR: (\S+)/g)].map((m) => m[1]);
    const ends = [...text.matchAll(/\/\/ ANCHOR_END: (\S+)/g)].map((m) => m[1]);
    assert.deepEqual(starts.sort(), ends.sort(), name);
    for (const anchor of starts) assert.ok(used.has(`lab/${name}:${anchor}`), `lab/${name}:${anchor} is in no page`);
  }
});

test('links between pages resolve, and every page is in the summary', () => {
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\((?!https?:|#)([^)#]+)/g)) {
      assert.ok(existsSync(join(doc, target)), `${page}: ${target}`);
    }
    if (page !== 'SUMMARY.md') assert.ok(read('SUMMARY.md').includes(`(${page})`), `${page} is not in the summary`);
  }
});

test('the convergence table matches the code (node tests/table.mjs rewrites it)', () => {
  assert.equal(readFileSync(PAGE, 'utf8').match(TABLE)[2], convergenceTable());
});

test('every module of the lab is loaded by the page or by another module', () => {
  const lab = join(doc, 'lab');
  const names = readdirSync(lab);
  const text = names.map((name) => readFileSync(join(lab, name), 'utf8')).join('') + pages.map(read).join('');
  for (const name of names.filter((n) => n !== 'index.html')) assert.ok(text.includes(name), name);
});
