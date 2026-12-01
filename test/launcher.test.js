const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { delimiter, join } = require('node:path');
const test = require('node:test');

const fixtureVersion = 'v22.0.0';
const fixtureName = 'node-v22.0.0-darwin-arm64';
const skip = process.platform === 'win32';

function fixture(t, validChecksum) {
  const folder = mkdtempSync(join(tmpdir(), 'Clicker launch '));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const tools = join(folder, 'tools');
  mkdirSync(tools);
  mkdirSync(join(folder, fixtureName, 'bin'), { recursive: true });
  mkdirSync(join(folder, 'platform'));
  copyFileSync(join(__dirname, '../Start Clicker.command'), join(folder, 'Start Clicker.command'));

  writeFileSync(join(tools, 'node'), '#!/bin/sh\necho v20.0.0\n', { mode: 0o700 });
  writeFileSync(join(tools, 'uname'), '#!/bin/sh\necho arm64\n', { mode: 0o700 });
  writeFileSync(join(tools, 'curl'), `#!/bin/sh
while [ "$1" != "--output" ]; do [ "$#" -gt 1 ] || exit 1; shift; done
cp "$CLICKER_TEST_ARCHIVE" "$2"
`, { mode: 0o700 });
  writeFileSync(join(folder, fixtureName, 'bin/node'), `#!/bin/sh
if [ "$1" = "--version" ]; then echo v22.0.0; exit; fi
printf 'launched %s %s\\n' "$1" "$2"
`, { mode: 0o700 });

  const archive = join(folder, 'fixture.tar.gz');
  execFileSync('tar', ['-czf', archive, fixtureName], { cwd: folder, stdio: 'ignore' });
  const hash = validChecksum
    ? createHash('sha256').update(readFileSync(archive)).digest('hex')
    : '0'.repeat(64);
  writeFileSync(join(folder, 'platform/node-runtime.txt'), fixtureVersion + '\n' + hash + '  ' + fixtureName + '.tar.gz\n');

  return {
    cachedNode: join(folder, 'Library/Caches/Clicker', fixtureVersion, 'darwin-arm64/node'),
    launch() {
      const out = join(folder, 'stdout');
      const err = join(folder, 'stderr');
      const stdout = openSync(out, 'w');
      const stderr = openSync(err, 'w');
      try {
        const result = spawnSync('/bin/bash', [join(folder, 'Start Clicker.command'), '--help'], {
          stdio: ['ignore', stdout, stderr],
          timeout: 5000,
          env: { ...process.env, PATH: tools + delimiter + process.env.PATH, HOME: folder, CLICKER_TEST_ARCHIVE: archive },
        });
        if (result.error) throw result.error;
        return { status: result.status, stdout: readFileSync(out, 'utf8'), stderr: readFileSync(err, 'utf8') };
      } finally {
        closeSync(stdout);
        closeSync(stderr);
      }
    },
    removeDownload: () => rmSync(archive),
  };
}

test('macOS launcher checks a downloaded runtime and reuses it offline', { skip }, t => {
  const app = fixture(t, true);
  const initial = app.launch();
  assert.equal(initial.status, 0, initial.stderr);
  assert.match(initial.stdout, /launched src\/main\.js --help/);
  assert.ok(existsSync(app.cachedNode));
  app.removeDownload();
  assert.match(app.launch().stdout, /launched src\/main\.js --help/);
});

test('macOS launcher rejects a runtime with the wrong checksum', { skip }, t => {
  const app = fixture(t, false);
  const launch = app.launch();
  assert.equal(launch.status, 1);
  assert.match(launch.stderr, /checksum/i);
  assert.ok(!existsSync(app.cachedNode));
});
