const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');

test('a new pairing link opened in the same tab reloads the phone remote', () => {
  const listeners = new Map();
  let reloaded = false;
  runInNewContext(readFileSync(join(__dirname, '../web/remote.js'), 'utf8'), {
    location: { hash: '', reload: () => { reloaded = true; } },
    document: {
      querySelector: () => ({ dataset: {} }),
      querySelectorAll: () => [],
    },
    window: { addEventListener: (name, listener) => listeners.set(name, listener) },
    clearTimeout,
  });
  listeners.get('hashchange')?.();
  assert.equal(reloaded, true);
});

test('the phone remote drops pending turns when the browser tab is hidden', async () => {
  const listeners = new Map();
  const paths = [];
  let finishFirstTurn;
  const next = { dataset: { direction: 'next' }, addEventListener: (_, listener) => { next.tap = listener; } };
  const document = {
    hidden: false,
    querySelector: () => ({ dataset: {} }),
    querySelectorAll: () => [next],
    addEventListener: (name, listener) => listeners.set(name, listener),
  };
  runInNewContext(readFileSync(join(__dirname, '../web/remote.js'), 'utf8'), {
    location: { hash: '#abcdefghijklmnopqrstuv' },
    document,
    window: { addEventListener() {} },
    AbortController,
    async fetch(path) {
      paths.push(path);
      if (paths.length === 2) await new Promise(resolve => { finishFirstTurn = resolve; });
      return { ok: true, status: 204 };
    },
    setTimeout() {},
    clearTimeout() {},
    setInterval() {},
  });
  await new Promise(resolve => setImmediate(resolve));
  next.tap();
  next.tap();
  document.hidden = true;
  listeners.get('visibilitychange')();
  finishFirstTurn();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(paths, ['/api/status', '/api/turn/next']);
});
