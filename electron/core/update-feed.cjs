const { constants, createHash, createPublicKey, verify } = require('node:crypto');
const { createReadStream, readFileSync } = require('node:fs');
const { lstat } = require('node:fs/promises');
const path = require('node:path');
const { Provider } = require('electron-updater');

const RELEASES = 'https://github.com/juli22292/carrotclientlauncher-downloads/releases/';
const LATEST_ASSETS = RELEASES + 'latest/download/';
const SETUP_NAME = 'carrotclientlaunchersetup.exe';
const MANIFEST_NAME = 'latest.json';
const SIGNATURE_NAME = MANIFEST_NAME + '.sig';
const VERSION_PATTERN = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
const MAX_SETUP_SIZE = 512 * 1024 * 1024;
const DOWNLOAD_HOSTS = new Set([
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com'
]);

function decodeBase64(value, bytes) {
  if (typeof value !== 'string' || value.length !== 4 * Math.ceil(bytes / 3)) {
    throw new Error('Invalid release encoding');
  }
  const buffer = Buffer.from(value, 'base64');
  if (buffer.length !== bytes || buffer.toString('base64') !== value) {
    throw new Error('Invalid release encoding');
  }
  return buffer;
}

function parseSignedManifest(bytes, signature, publicKey) {
  const key = publicKey?.type === 'public' ? publicKey : createPublicKey(publicKey);
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength !== 3072) {
    throw new Error('Unexpected release verification key');
  }
  const signatureBytes = decodeBase64(signature.trim(), 384);
  if (!verify('sha256', bytes, { key, padding: constants.RSA_PKCS1_PADDING }, signatureBytes)) {
    throw new Error('Invalid release signature');
  }
  const document = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const { version, installer } = document || {};
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version) ||
      installer?.name !== SETUP_NAME || !Number.isSafeInteger(installer.size) ||
      installer.size < 1 || installer.size > MAX_SETUP_SIZE) {
    throw new Error('Invalid release details');
  }
  decodeBase64(installer.sha512, 64);
  return { version, installer: { name: SETUP_NAME, size: installer.size, sha512: installer.sha512 } };
}

async function fetchReleaseAsset(initialUrl, request, signal) {
  let url = new URL(initialUrl);
  let versionedBase = null;
  for (let redirects = 0; redirects < 5; redirects++) {
    if (url.protocol !== 'https:' || !DOWNLOAD_HOSTS.has(url.hostname) ||
        url.username || url.password || url.port) {
      throw new Error('Unexpected release download address');
    }
    const response = await request(url, { signal, redirect: 'manual', cache: 'no-store', credentials: 'omit' });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) throw new Error('Missing release redirect');
      url = new URL(location, url);
      if (initialUrl === LATEST_ASSETS + MANIFEST_NAME && redirects === 0) {
        const base = RELEASES + 'download/v';
        const href = url.href;
        if (href.startsWith(base) && href.endsWith('/' + MANIFEST_NAME)) {
          const version = href.slice(base.length, -(MANIFEST_NAME.length + 1));
          if (VERSION_PATTERN.test(version)) versionedBase = base + version + '/';
        }
      }
      continue;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error('Release file unavailable');
    }
    return { response, versionedBase };
  }
  throw new Error('Too many release redirects');
}

async function readBounded(response, limit) {
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, total);
      total += value.byteLength;
      if (total > limit) throw new Error('Release file exceeds size limit');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function getSignedRelease({ request = globalThis.fetch, publicKey, signal = AbortSignal.timeout(20_000) }) {
  const { response, versionedBase } = await fetchReleaseAsset(LATEST_ASSETS + MANIFEST_NAME, request, signal);
  const bytes = await readBounded(response, 16 * 1024);
  // Use the same versioned release for both files even if "latest" moves between requests.
  const signature = await fetchReleaseAsset((versionedBase || LATEST_ASSETS) + SIGNATURE_NAME, request, signal);
  const release = parseSignedManifest(bytes, (await readBounded(signature.response, 1024)).toString('ascii'), publicKey);
  if (versionedBase && versionedBase !== RELEASES + 'download/v' + release.version + '/') {
    throw new Error('Release tag does not match signed version');
  }
  return release;
}

class SignedUpdateProvider extends Provider {
  constructor(options, updater, runtime) {
    super({ ...runtime, isUseMultipleRangeRequest: false });
    this.publicKey = options.publicKey;
  }

  async getLatestVersion() {
    const publicKey = this.publicKey || readFileSync(path.join(__dirname, '../../installer/update-public.pem'));
    const { version, installer } = await getSignedRelease({ publicKey });
    return {
      version,
      files: [{ url: installer.name, size: installer.size, sha512: installer.sha512 }]
    };
  }

  resolveFiles(info) {
    return info.files.map(file => ({
      // Both the tag and the installer name came from the validated signed manifest.
      url: new URL(RELEASES + 'download/v' + info.version + '/' + file.url),
      info: file
    }));
  }
}

async function verifyInstaller(file, info) {
  const stat = await lstat(file);
  if (!stat.isFile() || stat.size !== info.size) throw new Error('Update installer size mismatch');
  const hash = createHash('sha512');
  let size = 0;
  for await (const chunk of createReadStream(file)) {
    size += chunk.length;
    if (size > info.size) throw new Error('Update installer size mismatch');
    hash.update(chunk);
  }
  if (size !== info.size || hash.digest('base64') !== info.sha512) {
    throw new Error('Update installer checksum mismatch');
  }
}

module.exports = { LATEST_ASSETS, SETUP_NAME, SignedUpdateProvider, getSignedRelease, parseSignedManifest, verifyInstaller };
