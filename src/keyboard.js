const { spawn, execFile } = require('node:child_process');
const { createInterface } = require('node:readline');
const { join } = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const windowsCodes = { left: 0x25, right: 0x27, pageup: 0x21, pagedown: 0x22 };
const macCodes = { left: 123, right: 124, pageup: 116, pagedown: 121 };

function createKeyboardWorker(command, args, timeout = 5500) {
  let child;
  let pending;

  function finish(error) {
    if (!pending) return;
    const { timer, resolve, reject } = pending;
    pending = undefined;
    clearTimeout(timer);
    if (error) reject(error);
    else resolve();
  }

  function start() {
    const worker = spawn(command, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    child = worker;
    const lines = createInterface({ input: worker.stdout });
    function failed(message) {
      if (child !== worker) return;
      child = undefined;
      worker.kill();
      finish(new Error(message));
    }

    lines.on('line', line => {
      if (child !== worker) return;
      if (line === 'ok') finish();
      if (line === 'blocked') {
        finish(new Error('Windows blocked the key. Keep a regular browser window in focus.'));
      }
      if (line === 'modifiers') {
        finish(new Error('Release the modifier keys on your computer and try again.'));
      }
    });
    worker.on('error', () => failed('Couldn’t start the Windows keyboard helper.'));
    worker.on('exit', () => failed('The Windows keyboard helper stopped. Try again.'));
    worker.stdin.on('error', () => failed('The Windows keyboard helper stopped. Try again.'));
    return worker;
  }

  return {
    send(code) {
      if (pending) return Promise.reject(new Error('The Windows keyboard helper is busy.'));
      const worker = child || start();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          child = undefined;
          worker.kill();
          finish(new Error('The Windows keyboard helper timed out. Try again.'));
        }, timeout);
        pending = { resolve, reject, timer };
        worker.stdin.write(String(code) + '\n');
      });
    },
    close() {
      const worker = child;
      child = undefined;
      worker?.kill();
      finish(new Error('Clicker has closed.'));
    },
  };
}

function createKeyboard() {
  if (process.platform === 'win32') {
    const script = join(__dirname, '../platform/windows-keys.ps1');
    const worker = createKeyboardWorker('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script,
    ]);
    return { send: key => worker.send(windowsCodes[key]), close: worker.close };
  }

  return {
    async send(key) {
      try {
        await run('/usr/bin/osascript', ['-e', `tell application "System Events" to key code ${macCodes[key]}`], {
          timeout: 5500,
        });
      } catch {
        throw new Error('macOS couldn’t send the key. Allow Accessibility and System Events access for your launcher on the Mac.');
      }
    },
    close() {},
  };
}

module.exports = { createKeyboard, createKeyboardWorker };
