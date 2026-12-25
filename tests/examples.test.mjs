// The examples written out in the book run. A file of their own, so that they
// run beside the other checks on the book and not after them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const doc = resolve(import.meta.dirname, '..', 'doc');
const pages = readdirSync(doc).filter((name) => name.endsWith('.md'));
const read = (name) => readFileSync(join(doc, name), 'utf8');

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
