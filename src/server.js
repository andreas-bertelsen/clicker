const { randomBytes, timingSafeEqual } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const QRCode = require('../vendor/qrcode');
const { M: mediumCorrection } = require('../vendor/qrcode/QRErrorCorrectLevel');

const bindings = new Map([
  ['arrows', { next: 'right', previous: 'left' }],
  ['pages', { next: 'pagedown', previous: 'pageup' }],
]);

const assets = new Map([
  ['/', ['remote.html', 'text/html']],
  ['/setup', ['setup.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/remote.js', ['remote.js', 'text/javascript']],
  ['/setup.js', ['setup.js', 'text/javascript']],
].map(([route, [file, type]]) => [route, {
  content: readFileSync(join(__dirname, '../web', file)),
  type: type + '; charset=utf-8',
}]));

function pairingLinks(interfaces, port, token) {
  return interfaces.map(({ name, address }) => {
    const url = new URL(`http://${address}:${port}/#${token}`).href;
    const qr = new QRCode(-1, mediumCorrection);
    qr.addData(url);
    qr.make();
    return { name, address, url, qr: qr.modules.map(row => row.map(Number).join('')) };
  });
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function empty(res, status, allowedMethod) {
  if (allowedMethod) res.setHeader('Allow', allowedMethod);
  res.writeHead(status);
  res.end();
}

async function readChange(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 512) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

function createHandler({ port, interfaces, sendKey }) {
  const { host: setupHost, origin: setupOrigin } = new URL(`http://127.0.0.1:${port}`);
  const hosts = new Set([setupHost, ...interfaces.map(({ address }) => new URL(`http://${address}:${port}`).host)]);
  let token = randomBytes(16).toString('base64url');
  let links = pairingLinks(interfaces, port, token);
  let paused = false;
  let keyBinding = 'arrows';
  let sending = false;

  async function changeSession(req, res) {
    if (req.headers.origin !== setupOrigin) return empty(res, 403);
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return empty(res, 415);

    const change = await readChange(req);
    switch (change?.action) {
      case 'pause':
        paused = true;
        break;
      case 'resume':
        paused = false;
        break;
      case 'rotate':
        token = randomBytes(16).toString('base64url');
        links = pairingLinks(interfaces, port, token);
        break;
      case 'bindings':
        if (!bindings.has(change.value)) return empty(res, 400);
        keyBinding = change.value;
        break;
      default:
        return empty(res, 400);
    }

    json(res, 200, { links, paused, keyBinding });
  }

  return async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");

    const { host, origin, authorization } = req.headers;
    if (!hosts.has(host)) return empty(res, 421);

    const path = req.url.split('?')[0];
    if (path.startsWith('/setup') && path !== '/setup.js') {
      if (host !== setupHost || req.socket.remoteAddress !== '127.0.0.1') return empty(res, 404);
    }

    if (path === '/setup/session') {
      if (req.method === 'GET') return json(res, 200, { links, paused, keyBinding });
      if (req.method === 'POST') return changeSession(req, res);
      return empty(res, 405, 'GET, POST');
    }

    const asset = assets.get(path);
    if (asset) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return empty(res, 405, 'GET, HEAD');
      res.writeHead(200, { 'Content-Type': asset.type });
      return res.end(req.method === 'HEAD' ? undefined : asset.content);
    }

    const direction = path === '/api/turn/next' ? 'next' : path === '/api/turn/previous' ? 'previous' : null;
    const isStatus = path === '/api/status';
    if (!direction && !isStatus) return empty(res, 404);
    const method = isStatus ? 'GET' : 'POST';
    if (req.method !== method) return empty(res, 405, method);
    if (origin && origin !== 'http://' + host) return empty(res, 403);

    const expected = Buffer.from('Bearer ' + token);
    const actual = Buffer.from(authorization || '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return json(res, 401, { message: 'Scan the current pairing code on your computer.' });
    }
    if (paused) return json(res, 423, { message: 'Resume the remote on your computer.' });
    if (isStatus) return empty(res, 204);
    if (sending) return json(res, 409, { message: 'A key is still being sent. Try again.' });

    sending = true;
    try {
      await sendKey(bindings.get(keyBinding)[direction]);
      empty(res, 204);
    } catch (error) {
      json(res, 503, { message: error.message });
    } finally {
      sending = false;
    }
  };
}

module.exports = { createHandler };
