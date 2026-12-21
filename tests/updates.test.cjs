const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { createHash, generateKeyPairSync, sign } = require('node:crypto');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { NsisUpdater } = require('electron-updater');
const { Updates, UPDATE_INTERVAL_MS, UPDATE_SOURCE } = require('../electron/core/updates.cjs');
const {
  SETUP_NAME, LATEST_ASSETS, SignedUpdateProvider, getSignedRelease, parseSignedManifest, verifyInstaller
} = require('../electron/core/update-feed.cjs');

const release = {
  version: '0.0.2',
  files: [{ url: SETUP_NAME, size: 1000, sha512: Buffer.alloc(64).toString('base64') }]
};

class Client extends EventEmitter {
  checks = 0;
  downloads = 0;
  installations = [];

  setFeedURL(value) { this.feed = value; }
  async checkForUpdates() { this.checks++; return { isUpdateAvailable: true, updateInfo: release }; }
  async downloadUpdate() {
    this.downloads++;
    this.emit('download-progress', { percent: 50, transferred: 500, total: 1000 });
    return ['unused-test-setup.exe'];
  }
  quitAndInstall(...args) { this.installations.push(args); this.emit('install'); }
}

function fixture(t, options = {}) {
  const client = new Client();
  const events = [];
  const service = new Updates({
    client, version: '0.0.1', emit: (name, state) => events.push({ name, state }),
    idleDelayMs: 0, validateInstaller: async () => {}, ...options
  });
  t.after(() => service.stop());
  return { client, service, events };
}

test('launch checks the signed feed and downloads and installs silently without user input', async t => {
  const f = fixture(t);
  assert.equal(UPDATE_INTERVAL_MS, 60000);
  assert.deepEqual(f.client.feed, UPDATE_SOURCE);
  assert.equal(f.client.autoDownload, false);
  assert.equal(f.client.autoInstallOnAppQuit, false);
  assert.equal(f.client.disableDifferentialDownload, true);
  assert.equal(f.client.disableWebInstaller, true);
  const installed = once(f.client, 'install', { signal: AbortSignal.timeout(1000) });
  f.service.start();
  f.service.start();
  await installed;
  assert.equal(f.client.checks, 1);
  assert.equal(f.client.downloads, 1);
  assert.deepEqual(f.client.installations, [[true, true]]);
  assert.ok(f.events.some(e => e.state.status === 'downloading' && e.state.progress === 50));
  assert.equal(f.service.state().status, 'installing');
});

test('idle installations wait for active games, operations and dialogs to finish', async t => {
  let busy = true;
  const f = fixture(t, { canInstall: () => !busy });
  await f.service.check();
  assert.equal(f.service.state().status, 'downloaded');
  assert.equal(f.service.state().transferred, 1000);
  assert.deepEqual(f.client.installations, []);
  await assert.rejects(f.service.install(), /Beende zuerst/);
  busy = false;
  await f.service.applyWhenIdle();
  assert.deepEqual(f.client.installations, [[true, true]]);
});

test('application rechecks activity after validating a staged installer and before quitting', async t => {
  let busy = false;
  let finishValidation;
  let validationCalls = 0;
  const f = fixture(t, {
    canInstall: () => !busy,
    validateInstaller: async () => {
      if (++validationCalls === 1) await new Promise(resolve => { finishValidation = resolve; });
    }
  });
  const result = f.service.check();
  while (!finishValidation) await delay(1);
  busy = true;
  f.service.markActivity();
  finishValidation();
  await result;
  assert.equal(f.service.state().status, 'downloaded');
  assert.equal(f.client.installations.length, 0);
  busy = false;
  await f.service.applyWhenIdle();
  assert.equal(f.client.installations.length, 1);
});

test('concurrent checks and explicit requests share one installer and one restart', async t => {
  const f = fixture(t);
  const begin = f.client.checkForUpdates.bind(f.client);
  f.client.checkForUpdates = async () => { await delay(15); return begin(); };
  await Promise.all([f.service.check(), f.service.check(), f.service.check()]);
  assert.equal(f.client.checks, 1);
  assert.equal(f.client.downloads, 1);
  assert.equal(f.client.installations.length, 1);
});

test('failed checks and downloads recover on automatic retry', async t => {
  const f = fixture(t, { intervalMs: 16 });
  let attempts = 0;
  f.client.checkForUpdates = async () => {
    attempts++;
    if (attempts === 1) throw new Error('network down');
    return { isUpdateAvailable: true, updateInfo: release };
  };
  const download = f.client.downloadUpdate.bind(f.client);
  f.client.downloadUpdate = async () => {
    if (attempts === 2) throw new Error('network down');
    return download();
  };
  const installed = once(f.client, 'install', { signal: AbortSignal.timeout(1500) });
  f.service.start();
  await installed;
  assert.equal(attempts, 3);
  assert.ok(f.events.some(e => e.state.error.startsWith('Die Update-Prüfung ist fehlgeschlagen')));
  assert.ok(f.events.some(e => e.state.error.startsWith('Das Update konnte nicht sicher heruntergeladen')));
});

test('development and portable builds never check or launch an installer', async t => {
  const f = fixture(t, { enabled: false, disabledReason: 'portable' });
  f.service.start();
  await f.service.check();
  assert.equal(f.service.state().status, 'disabled');
  assert.equal(f.service.state().disabledReason, 'portable');
  assert.equal(f.client.checks, 0);
  await assert.rejects(f.service.download(), /deaktiviert/);
  await assert.rejects(f.service.install(), /vollständig/);
});

test('current version repeats checks on the scheduled interval and stop cancels timers', async t => {
  const f = fixture(t, { intervalMs: 15 });
  f.client.checkForUpdates = async () => { f.client.checks++; return { isUpdateAvailable: false }; };
  f.service.start();
  const deadline = Date.now() + 1000;
  while (f.client.checks < 2 && Date.now() < deadline) await delay(5);
  f.service.stop();
  assert.ok(f.client.checks >= 2);
  assert.equal(f.service.state().status, 'current');
  assert.equal(f.service.state().version, null);
  const count = f.client.checks;
  await delay(30);
  assert.equal(f.client.checks, count);
});

test('installer launch failure preserves the staged update and retries silently', async t => {
  const f = fixture(t, { intervalMs: 30 });
  const go = f.client.quitAndInstall.bind(f.client);
  const failure = new Error('start failed');
  f.client.quitAndInstall = () => { f.client.quitAndInstall = go; f.client.emit('error', failure); };
  const installed = once(f.client, 'install', { signal: AbortSignal.timeout(1500) });
  // This expected error is handled by the service, not by the test event waiter.
  const observed = installed.catch(error => {
    assert.equal(error, failure);
    return once(f.client, 'install', { signal: AbortSignal.timeout(1500) });
  });
  f.service.start();
  await observed;
  assert.ok(f.events.some(e => e.state.status === 'downloaded' && e.state.error.includes('Installer')));
  assert.deepEqual(f.client.installations, [[true, true]]);
});

let keys;
function signedManifest(document) {
  keys ??= generateKeyPairSync('rsa', { modulusLength: 3072 });
  const bytes = Buffer.from(JSON.stringify(document) + '\n');
  return {
    bytes, signature: sign('sha256', bytes, keys.privateKey).toString('base64'), publicKey: keys.publicKey
  };
}

function document(overrides = {}) {
  return {
    version: release.version,
    installer: { name: SETUP_NAME, size: release.files[0].size, sha512: release.files[0].sha512 },
    ...overrides
  };
}

test('verifies exact release bytes and rejects unsigned, malformed and oversized metadata', () => {
  const valid = document();
  const { bytes, signature, publicKey } = signedManifest(valid);
  assert.deepEqual(parseSignedManifest(bytes, signature + '\n', publicKey), valid);
  assert.throws(() => parseSignedManifest(Buffer.concat([bytes, Buffer.from(' ')]), signature, publicKey), /signature/);
  assert.throws(() => parseSignedManifest(bytes, Buffer.alloc(384).toString('base64'), publicKey), /signature/);
  for (const invalid of [
    document({ version: '0.0.2-beta' }),
    document({ version: '0.00.2' }),
    document({ installer: { ...valid.installer, name: '../elsewhere.exe' } }),
    document({ installer: { ...valid.installer, size: 2 ** 32 } }),
    document({ installer: { ...valid.installer, sha512: 'wrong-size' } })
  ]) {
    const signed = signedManifest(invalid);
    assert.throws(() => parseSignedManifest(signed.bytes, signed.signature, signed.publicKey), /Invalid release/);
  }
});

test('latest manifest and signature are fetched from the same immutable tag without credentials', async () => {
  const valid = document();
  const { bytes, signature, publicKey } = signedManifest(valid);
  const tag = LATEST_ASSETS.replace('latest/download/', 'download/v0.0.2/');
  const cdn = 'https://release-assets.githubusercontent.com/immutable-manifest';
  const visits = [];
  const result = await getSignedRelease({
    publicKey,
    request: async (url, options) => {
      visits.push(url.href);
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'manual');
      if (url.href === LATEST_ASSETS + 'latest.json') return Response.redirect(tag + 'latest.json', 302);
      if (url.href === tag + 'latest.json') return Response.redirect(cdn, 302);
      if (url.href === cdn) return new Response(bytes);
      if (url.href === tag + 'latest.json.sig') return new Response(signature);
      throw new Error('Unexpected request');
    }
  });
  assert.deepEqual(result, valid);
  assert.equal(visits.length, 4);
  const provider = new SignedUpdateProvider({ publicKey }, null, {});
  const [file] = provider.resolveFiles(release);
  assert.equal(file.url.href, tag + SETUP_NAME);
  assert.equal(file.info.sha512, valid.installer.sha512);
});

test('feed refuses non-GitHub redirects, mismatched versions and unbounded responses', async () => {
  const { bytes, signature, publicKey } = signedManifest(document());
  await assert.rejects(getSignedRelease({
    publicKey,
    request: async () => Response.redirect('https://unrelated.example/latest.json', 302)
  }), /Unexpected release download address/);
  const wrongTag = LATEST_ASSETS.replace('latest/download/', 'download/v0.0.3/');
  await assert.rejects(getSignedRelease({
    publicKey,
    request: async url => {
      if (url.href.startsWith(LATEST_ASSETS)) return Response.redirect(wrongTag + 'latest.json', 302);
      return new Response(url.pathname.endsWith('.sig') ? signature : bytes);
    }
  }), /Release tag does not match/);
  await assert.rejects(getSignedRelease({
    publicKey, request: async () => new Response(Buffer.alloc(16385))
  }), /size limit/);
});

test('downloaded installer must match both size and SHA512 immediately before launch', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'carrot-installer-verification-'));
  t.after(async () => {
    assert.equal(path.dirname(root), os.tmpdir());
    assert.match(path.basename(root), /^carrot-installer-verification-/);
    await rm(root, { recursive: true, force: true });
  });
  const installer = path.join(root, SETUP_NAME);
  const content = Buffer.from('original installer bytes');
  const info = { sha512: createHash('sha512').update(content).digest('base64'), size: content.length };
  await writeFile(installer, content);
  await verifyInstaller(installer, info);
  await assert.rejects(verifyInstaller(installer, { ...info, size: 1 }), /size mismatch/);
  await writeFile(installer, Buffer.alloc(content.length));
  await assert.rejects(verifyInstaller(installer, info), /checksum mismatch/);

  const f = fixture(t, { validateInstaller: verifyInstaller });
  f.client.downloadUpdate = async () => [installer];
  await f.service.check();
  assert.equal(f.service.state().status, 'error');
  assert.equal(f.client.installations.length, 0);
});

test('electron-updater does not offer a signed release older than the running version', async t => {
  const client = new NsisUpdater(undefined, { version: '0.0.3' });
  const service = new Updates({ client, version: '0.0.3', emit: () => {} });
  t.after(() => service.stop());
  assert.equal(await client.isUpdateAvailable(release), false);
  assert.equal(await client.isUpdateAvailable({ ...release, version: '0.0.3' }), false);
  assert.equal(await client.isUpdateAvailable({ ...release, version: '0.0.4' }), true);
});
