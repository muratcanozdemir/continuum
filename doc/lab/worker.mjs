// Runs one lab's study away from the page, so that the page stays awake.

import { onProgress } from './progress.mjs';

self.addEventListener('message', async ({ data: { lab, config } }) => {
  try {
    onProgress((done, total) => self.postMessage({ done, total }));
    const { default: study } = await import(`./${lab}/study.mjs`);
    self.postMessage({ rows: study(config) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
});
