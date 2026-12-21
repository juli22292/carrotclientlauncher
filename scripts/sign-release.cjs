const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { version, fullInstaller } = require('./release-config.cjs');

async function main() {
  assert(process.env.UPDATE_SIGNING_KEY, 'Set UPDATE_SIGNING_KEY in the release environment.');
  const key = crypto.createPrivateKey(process.env.UPDATE_SIGNING_KEY);
  const publicKey = crypto.createPublicKey(fs.readFileSync('installer/update-public.pem'));
  assert.equal(key.asymmetricKeyType, 'rsa');
  assert.equal(key.asymmetricKeyDetails.modulusLength, 3072);
  assert(crypto.createPublicKey(key).equals(publicKey), 'Signing key does not match the client trust anchor.');
  const output = path.resolve(process.env.CARROT_RELEASE_DIR || 'release');
  const installerPath = path.join(output, fullInstaller);
  const size = fs.statSync(installerPath).size;
  assert(size > 0 && size <= 512 * 1024 * 1024, 'Invalid installer size.');
  const hash = crypto.createHash('sha512');
  for await (const chunk of fs.createReadStream(installerPath)) hash.update(chunk);
  const manifest = Buffer.from(JSON.stringify({
    version,
    installer: { name: fullInstaller, size, sha512: hash.digest('base64') }
  }) + '\n', 'utf8');
  const signature = crypto.sign('sha256', manifest, key);
  assert(crypto.verify('sha256', manifest, publicKey, signature), 'Manifest signature check failed.');
  fs.writeFileSync(path.join(output, 'latest.json'), manifest);
  fs.writeFileSync(path.join(output, 'latest.json.sig'), signature.toString('base64') + '\n', 'ascii');
  console.log(`Signed update manifest for ${version}.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
