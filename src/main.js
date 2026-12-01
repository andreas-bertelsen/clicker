const { createServer } = require('node:http');
const { networkInterfaces } = require('node:os');
const { spawn } = require('node:child_process');
const { createHandler } = require('./server');
const { createKeyboard } = require('./keyboard');

function addresses() {
  const interfaces = Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
    addresses.filter(entry => entry.family === 'IPv4' && !entry.internal)
      .map(({ address }) => ({ name, address })),
  );
  const isWiFi = ({ name }) => /wi.?fi|wireless|wlan/i.test(name);
  interfaces.sort((first, second) => Number(isWiFi(second)) - Number(isWiFi(first)));
  return [...new Map(interfaces.map(entry => [entry.address, entry])).values()];
}

function openBrowser(url) {
  const [command, args] = process.platform === 'darwin'
    ? ['/usr/bin/open', [url]]
    : ['cmd.exe', ['/d', '/c', 'start', '', url]];
  const launcher = spawn(command, args, { stdio: 'ignore', windowsHide: true });
  launcher.on('error', () => console.error('Open the setup page using the address above.'));
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: node src/main.js [--port=48213] [--no-open]');
    return;
  }

  const portOption = args.find(arg => arg.startsWith('--port='));
  const portValue = portOption?.slice('--port='.length) ?? '48213';
  const port = Number(portValue);
  if (!/^\d+$/.test(portValue) || port < 0 || port > 65535) {
    console.error('Choose a port from 0 to 65535. Use 0 to select a free port.');
    process.exitCode = 1;
    return;
  }
  if (!['darwin', 'win32'].includes(process.platform)) {
    console.error('The desktop clicker runs on Windows and macOS.');
    process.exitCode = 1;
    return;
  }

  const keyboard = createKeyboard();
  const server = createServer({ requestTimeout: 12000, headersTimeout: 8000 });
  server.on('error', error => {
    console.error(`Clicker couldn’t start. ${error.code === 'EADDRINUSE'
      ? 'That port is already in use. Try --port=0.'
      : error.message}`);
    process.exitCode = 1;
  });
  server.listen(port, '0.0.0.0', () => {
    const activePort = server.address().port;
    const handler = createHandler({ port: activePort, interfaces: addresses(), sendKey: keyboard.send });
    server.on('request', (req, res) => {
      handler(req, res).catch(() => {
        if (!res.headersSent && !res.destroyed) res.writeHead(500).end();
      });
    });

    const setupURL = new URL(`http://127.0.0.1:${activePort}/setup`).href;
    console.log(`Clicker setup: ${setupURL}\nKeep this window open while presenting. Press Ctrl+C to stop.`);
    if (!args.includes('--no-open')) openBrowser(setupURL);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      keyboard.close();
      server.close();
    });
  }
}

main();
