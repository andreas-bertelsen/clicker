const assert = require('node:assert/strict');
const test = require('node:test');
const { Readable, Writable } = require('node:stream');
const { ServerResponse } = require('node:http');
const { createHandler } = require('../src/server');

const setupHost = '127.0.0.1:48213';
const phoneHost = '192.168.1.7:48213';
const setupOrigin = 'http://' + setupHost;
const phoneOrigin = 'http://' + phoneHost;

function request(handler, path, { method = 'GET', host = phoneHost, ip = '192.168.1.8', headers = {}, body = '' } = {}) {
  const req = Readable.from(body ? [Buffer.from(body)] : []);
  Object.assign(req, { method, url: path, headers: { host, ...headers }, socket: { remoteAddress: ip } });
  return new Promise((resolve, reject) => {
    let raw = '';
    const socket = new Writable({
      write(chunk, _, callback) {
        raw += chunk.toString();
        callback();
      },
    });
    const res = new ServerResponse(req);
    res.useChunkedEncodingByDefault = false;
    res.assignSocket(socket);
    res.once('finish', () => {
      resolve({ status: res.statusCode, body: raw.split('\r\n\r\n')[1] });
    });
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

function fixture(sendKey = async () => {}) {
  return createHandler({
    port: 48213,
    interfaces: [{ name: 'Wi-Fi', address: '192.168.1.7' }],
    sendKey,
  });
}

function local(handler, path, options = {}) {
  return request(handler, path, { ...options, host: setupHost, ip: '127.0.0.1' });
}

async function getSession(handler) {
  const response = await local(handler, '/setup/session');
  assert.equal(response.status, 200);
  return JSON.parse(response.body);
}

function changeSession(handler, change) {
  return local(handler, '/setup/session', {
    method: 'POST',
    headers: { origin: setupOrigin, 'content-type': 'application/json' },
    body: JSON.stringify(change),
  });
}

function phone(handler, path, token, method = 'GET') {
  return request(handler, path, { method, headers: { authorization: 'Bearer ' + token, origin: phoneOrigin } });
}

test('setup returns a Wi-Fi pairing link and matching QR data on the desktop only', async () => {
  const handler = fixture();
  assert.equal((await request(handler, '/setup/session')).status, 404);
  assert.equal((await request(handler, '/setup/session', { host: setupHost })).status, 404);
  assert.equal((await local(handler, '/setup')).status, 200);

  const session = await getSession(handler);
  const { url, qr } = session.links[0];
  assert.match(url, /^http:\/\/192\.168\.1\.7:48213\/#[-\w]{22}$/);
  assert.ok(qr.length >= 21 && qr.every(row => row.length === qr.length && /^[01]+$/.test(row)));
  assert.match((await request(handler, '/')).body, /Next slide/);
});

test('pairing works with browser-normalized hosts on the default HTTP port', async () => {
  const handler = createHandler({
    port: 80,
    interfaces: [{ name: 'Wi-Fi', address: '192.168.1.7' }],
    sendKey: async () => {},
  });
  const response = await request(handler, '/setup/session', { host: '127.0.0.1', ip: '127.0.0.1' });
  assert.equal(response.status, 200);
  const url = new URL(JSON.parse(response.body).links[0].url);
  const remote = await request(handler, '/api/turn/next', {
    method: 'POST',
    host: url.host,
    headers: { origin: url.origin, authorization: 'Bearer ' + url.hash.slice(1) },
  });
  assert.equal(remote.status, 204);
});

test('only a paired phone can send the two supported navigation keys', async () => {
  const keys = [];
  const handler = fixture(async key => keys.push(key));
  const token = new URL((await getSession(handler)).links[0].url).hash.slice(1);

  assert.equal((await phone(handler, '/api/turn/next', 'bad', 'POST')).status, 401);
  assert.equal((await phone(handler, '/api/turn/escape', token, 'POST')).status, 404);
  assert.equal((await phone(handler, '/api/turn/next', token)).status, 405);
  assert.equal((await phone(handler, '/api/turn/next', token, 'POST')).status, 204);
  assert.equal((await phone(handler, '/api/turn/previous', token, 'POST')).status, 204);
  assert.deepEqual(keys, ['right', 'left']);
});

test('the desktop can pause, switch key bindings and revoke a pairing link', async () => {
  const keys = [];
  const handler = fixture(async key => keys.push(key));
  const oldToken = new URL((await getSession(handler)).links[0].url).hash.slice(1);
  assert.equal((await changeSession(handler, { action: 'pause' })).status, 200);
  assert.equal((await phone(handler, '/api/status', oldToken)).status, 423);
  assert.equal((await phone(handler, '/api/turn/next', oldToken, 'POST')).status, 423);
  assert.equal((await changeSession(handler, { action: 'bindings', value: 'pages' })).status, 200);
  assert.equal((await changeSession(handler, { action: 'resume' })).status, 200);
  assert.equal((await phone(handler, '/api/turn/previous', oldToken, 'POST')).status, 204);
  assert.equal((await changeSession(handler, { action: 'rotate' })).status, 200);
  assert.equal((await phone(handler, '/api/status', oldToken)).status, 401);

  const newToken = new URL((await getSession(handler)).links[0].url).hash.slice(1);
  assert.equal((await phone(handler, '/api/turn/next', newToken, 'POST')).status, 204);
  assert.deepEqual(keys, ['pageup', 'pagedown']);
});

test('a foreign origin cannot change pairing or submit remote actions', async () => {
  const handler = fixture();
  const token = new URL((await getSession(handler)).links[0].url).hash.slice(1);
  const response = await local(handler, '/setup/session', {
    method: 'POST',
    headers: { origin: 'http://example.test', 'content-type': 'application/json' },
    body: '{"action":"rotate"}',
  });
  assert.equal(response.status, 403);
  assert.equal((await request(handler, '/api/turn/next', {
    method: 'POST',
    headers: { origin: 'http://example.test', authorization: 'Bearer ' + token },
  })).status, 403);
  assert.equal((await phone(handler, '/api/status', token)).status, 204);
  assert.equal((await request(handler, '/', { host: 'example.test' })).status, 421);
});

test('key delivery reports busy and failure and accepts a later press', async () => {
  let release;
  let started;
  const running = new Promise(resolve => { started = resolve; });
  const handler = fixture(() => {
    if (release) return;
    return new Promise((_, reject) => { release = reject; started(); });
  });
  const token = new URL((await getSession(handler)).links[0].url).hash.slice(1);
  const pending = phone(handler, '/api/turn/next', token, 'POST');
  await running;
  assert.equal((await phone(handler, '/api/turn/previous', token, 'POST')).status, 409);
  release(new Error('Keyboard permission needed.'));
  const failed = await pending;
  assert.equal(failed.status, 503);
  assert.match(failed.body, /Keyboard permission needed/);
  assert.equal((await phone(handler, '/api/turn/previous', token, 'POST')).status, 204);
});
