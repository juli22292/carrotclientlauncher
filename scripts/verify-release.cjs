const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const yaml = require('js-yaml');
const { version, files, fullInstaller, bootstrap } = require('./release-config.cjs');

async function main() {
  const output = path.resolve(process.env.CARROT_RELEASE_DIR || 'release');
  const resolve = file => path.join(output, file);
  const read = file => fs.readFileSync(resolve(file));
  const size = file => fs.statSync(resolve(file)).size;
  for (const file of files) assert(size(file) > 0, file + ' is missing or empty');
  const bootstrapBinary = read(bootstrap);
  const peHeader = bootstrapBinary.readUInt32LE(0x3c);
  assert.equal(bootstrapBinary.toString('ascii', 0, 2), 'MZ');
  assert.equal(bootstrapBinary.toString('ascii', peHeader, peHeader + 4), 'PE\0\0');
  assert.equal(bootstrapBinary.readUInt16LE(peHeader + 4), 0x8664, 'Bootstrap must target x64.');
  assert(size(bootstrap) < 1024 * 1024, 'Bootstrap must be a standalone small installer.');

  const raw = read('latest.json');
  const signature = Buffer.from(read('latest.json.sig').toString('ascii').trim(), 'base64');
  assert(crypto.verify('sha256', raw, fs.readFileSync('installer/update-public.pem'), signature), 'The public key rejected the manifest.');
  const manifest = JSON.parse(raw);
  const legacy = yaml.load(read('latest.yml').toString('utf8'));
  const legacyFile = legacy.files.find(file => file.url === fullInstaller);
  assert(legacyFile, 'Legacy manifest must reference the full installer.');
  assert.equal(manifest.version, version);
  assert.equal(legacy.version, version);
  const sha512 = crypto.createHash('sha512');
  for await (const chunk of fs.createReadStream(resolve(fullInstaller))) sha512.update(chunk);
  const digest = sha512.digest('base64');
  assert.deepEqual(manifest.installer, { name: fullInstaller, size: size(fullInstaller), sha512: digest });
  assert.equal(legacyFile.size, manifest.installer.size);
  assert.equal(legacyFile.sha512, digest);
  assert.equal(legacy.path, fullInstaller);
  assert.equal(legacy.sha512, digest);
  const sums = [];
  for (const file of files) {
    const hash = crypto.createHash('sha256');
    for await (const chunk of fs.createReadStream(resolve(file))) hash.update(chunk);
    sums.push(`${hash.digest('hex')}  ${file}`);
  }
  fs.writeFileSync(resolve('SHA256SUMS.txt'), sums.join('\n') + '\n');
  console.log(`Verified ${version}: x64 bootstrap, signed update manifest and all Windows artifacts.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
