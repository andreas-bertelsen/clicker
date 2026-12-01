const assert = require('node:assert/strict');
const test = require('node:test');
const { createKeyboardWorker } = require('../src/keyboard');

const workerScript = `
  const { createReadStream, writeSync } = require('node:fs');
  const { createInterface } = require('node:readline');
  createInterface({ input: createReadStream(null, { fd: 0 }) }).on('line', input => {
    if (input === '23') process.exit(1);
    if (input === '39') writeSync(1, 'ok\\n');
    else if (input === '37') writeSync(1, 'blocked\\n');
    else if (input === '33') writeSync(1, 'modifiers\\n');
  });
`;

test('Windows worker delivers keys in the same process and surfaces OS rejection', async t => {
  const keyboard = createKeyboardWorker(process.execPath, ['-e', workerScript], 2000);
  t.after(() => keyboard.close());
  await keyboard.send(39);
  await assert.rejects(keyboard.send(37), /Windows blocked/);
  await assert.rejects(keyboard.send(33), /modifier keys/);
  await keyboard.send(39);
});

test('Windows worker can restart after its process exits', async t => {
  const keyboard = createKeyboardWorker(process.execPath, ['-e', workerScript], 2000);
  t.after(() => keyboard.close());
  await assert.rejects(keyboard.send(23), /stopped/);
  await keyboard.send(39);
});
