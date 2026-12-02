const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { compilerPath } = require('../scripts/build-bootstrap.cjs');

test('Windows bootstrap follows the latest signed release and rejects tampering', {
  skip: process.platform !== 'win32'
}, async () => {
  const root = path.join(__dirname, '..');
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'carrot-bootstrap-fixture-'));
  const files = [];
  async function write(name, content) {
    files.push(name);
    await fs.writeFile(path.join(temp, name), content);
  }
  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
    const { n, e } = publicKey.export({ format: 'jwk' });
    await write('modulus', Buffer.from(n, 'base64url').toString('base64'));
    await write('exponent', Buffer.from(e, 'base64url').toString('base64'));
    const payload = Buffer.from('Fixture bytes. Never executed.');
    await write('payload', payload);
    const installer = {
      name: 'carrotclientlaunchersetup.exe',
      size: payload.length,
      sha512: crypto.createHash('sha512').update(payload).digest('base64')
    };
    for (const [file, version] of [['0.0.8', '0.0.8'], ['0.0.9', '0.0.9'], ['invalid', '../invalid']]) {
      const body = Buffer.from(JSON.stringify({ version, installer }));
      await write(file + '.json', body);
      await write(file + '.sig', crypto.sign('sha256', body, privateKey).toString('base64'));
    }
    files.push('fixture.exe', 'verified');
    const executable = path.join(temp, 'fixture.exe');
    const build = spawnSync(compilerPath(), [
      '/nologo', '/target:exe', '/platform:x64', '/warnaserror+',
      '/reference:System.Net.Http.dll', '/reference:System.Web.Extensions.dll',
      '/out:' + executable, path.join(root, 'installer', 'BootstrapRelease.cs'),
      path.join(__dirname, 'bootstrap-fixture.cs')
    ], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.ok(!build.error, [build.error, build.stdout, build.stderr].filter(Boolean).join('\n'));
    assert.equal(build.status, 0, build.stdout + build.stderr);
    const run = spawnSync(executable, [temp], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.ok(!run.error, [run.error, run.stdout, run.stderr].filter(Boolean).join('\n'));
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /redirect checks passed/);
  } finally {
    await Promise.all(files.map(name => fs.unlink(path.join(temp, name)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    })));
    await fs.rmdir(temp);
  }
});
