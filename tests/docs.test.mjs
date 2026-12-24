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
  assert.equal(count, 59);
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
  // The worker is named by its address, and each lab's study by the lab.
  loaded.add(join(lab, 'worker.mjs'));
  for (const name of sources.filter((name) => name.endsWith('index.html') && source(name).includes('id="refine"'))) {
    const study = join(lab, name, '..', 'study.mjs');
    assert.ok(existsSync(study), `${name} measures, so it needs a study.mjs`);
    loaded.add(study);
  }
  for (const page of pages) for (const [, path] of read(page).matchAll(/\]\((lab\/[^)#]+)\)/g)) loaded.add(join(doc, path));
  for (const name of sources) {
    if (name !== 'index.html') assert.ok(loaded.has(join(lab, name)), name);
  }
});

/** [title, page] for every page that SUMMARY.md lists. */
const summary = () => new Map([...read('SUMMARY.md').matchAll(/\[([^\]]+)\]\(([^)]+)\.md\)/g)].map(([, title, page]) => [page, title]));

/** A short name is the start of the page's title, ending where a word does. */
const names = (short, title) => title === short || [' ', "'"].some((after) => title.startsWith(short + after));

test('the tables of the front pages name each page as the summary does', () => {
  const titles = summary();
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  for (const [, short, page] of readme.matchAll(/^\| \[([^\]]+)\]\(doc\/([\w-]+)\.md\)/gm)) {
    // A foundation's row may use a shorter title of its own.
    if (titles.get(page)?.includes('equation')) assert.ok(names(short, titles.get(page)), `README.md: ${short}`);
  }
  for (const [, short, title, page] of read('introduction.md').matchAll(/^\| ([^|]+?) \| \[([^\]]+)\]\(([\w-]+)\.md\)/gm)) {
    assert.equal(title, titles.get(page), `introduction.md: ${page}`);
    assert.ok(names(short, title), `introduction.md: ${short}`);
  }
});

test('every list of labs follows the catalogue', async () => {
  const { FAMILIES } = await import('../doc/lab/catalogue.mjs');
  const labs = FAMILIES.flatMap((family) => family.labs);
  const folders = readdirSync(lab, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  assert.deepEqual(labs.map(([slug]) => slug).sort(), folders.map((entry) => entry.name).sort());

  const slugs = labs.map(([slug]) => slug);
  const found = (text, pattern) => [...text.matchAll(pattern)].map(([, slug]) => slug);
  assert.deepEqual(found(source('index.html'), /href="([\w-]+)\/index\.html"/g), slugs, 'the list of labs');
  assert.deepEqual(found(readFileSync(join(root, 'README.md'), 'utf8'), /^\| \[[^\]]+\]\(doc\/([\w-]+)\.md\)/gm).slice(-slugs.length), slugs, 'README.md');
  assert.deepEqual(found(read('introduction.md'), /\(lab\/([\w-]+)\/index\.html\)/g), slugs, 'introduction.md');

  const titles = summary();
  for (const [slug, title] of labs) {
    assert.equal(titles.get(slug), title, slug);
    assert.ok(source(join(slug, 'index.html')).includes('src="../nav.mjs"'), `${slug} has no way to the others`);
  }
});

test('every page of the labs says what it is for those who search', () => {
  const said = sources.filter((name) => name.endsWith('.html')).map((name) => source(name).match(/<meta name="description" content="([^"]{40,})">/)?.[1] ?? name);
  for (const text of said) assert.ok(text.length > 40, text);
  assert.equal(new Set(said).size, said.length, 'each its own');
});

test('a lab offers drawing only where it can be done', () => {
  for (const entry of readdirSync(lab, { withFileTypes: true })) {
    const script = join(entry.name, 'ui.mjs');
    if (!entry.isDirectory() || !existsSync(join(lab, script)) || !source(script).includes('drawable: false')) continue;
    assert.ok(!/drag on|Drag to/i.test(source(join(entry.name, 'index.html'))), `${entry.name} cannot be drawn on`);
  }
});

test('every lab page and the book carry the main site\'s look and top bar', () => {
  const bar = '<script src="/theme/v1/bar.js" defer></script>';
  for (const name of sources.filter((source) => source.endsWith('.html'))) {
    for (const file of ['tokens.css', 'bar.css']) assert.ok(source(name).includes(`href="/theme/v1/${file}"`), `${name}: ${file}`);
    assert.ok(source(name).includes(bar), name);
  }
  const head = readFileSync(join(root, 'theme', 'head.hbs'), 'utf8');
  assert.ok(head.includes('href="/theme/v1/mdbook.css"') && head.includes(bar));
});
