const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const artifactName = 'CarrotClientLauncher-Setup-x64.exe';

function compilerPath() {
  if (process.platform !== 'win32' || !process.env.WINDIR) {
    throw new Error('The bootstrap installer must be built on Windows.');
  }
  const compiler = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  if (!fs.existsSync(compiler)) throw new Error('The Windows .NET Framework x64 compiler is missing.');
  return compiler;
}

function buildBootstrap(outputDirectory = path.join(root, 'release')) {
  const installer = path.join(root, 'installer');
  const publicKeyPath = path.join(installer, 'update-public.pem');
  const publicKey = crypto.createPublicKey(fs.readFileSync(publicKeyPath));
  if (publicKey.asymmetricKeyType !== 'rsa' || publicKey.asymmetricKeyDetails.modulusLength !== 3072) {
    throw new Error('The bootstrap requires the repository RSA-3072 public key.');
  }
  const { n, e } = publicKey.export({ format: 'jwk' });
  const modulus = Buffer.from(n, 'base64url').toString('base64');
  const exponent = Buffer.from(e, 'base64url').toString('base64');

  fs.mkdirSync(outputDirectory, { recursive: true });
  const destination = path.resolve(outputDirectory, artifactName);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'carrot-bootstrap-build-'));
  const pinnedKey = path.join(work, 'PinnedKey.cs');
  const temporary = path.join(work, artifactName);
  try {
    fs.writeFileSync(pinnedKey, `using System;
using System.Security.Cryptography;
namespace CarrotClientLauncher.Setup
{
    internal static class PinnedKey
    {
        internal static RSAParameters Parameters
        {
            get
            {
                return new RSAParameters
                {
                    Modulus = Convert.FromBase64String("${modulus}"),
                    Exponent = Convert.FromBase64String("${exponent}")
                };
            }
        }
    }
}
`);

    const result = spawnSync(compilerPath(), [
      '/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/warnaserror+', '/codepage:65001',
      '/reference:System.Net.Http.dll', '/reference:System.Web.Extensions.dll',
      '/reference:System.Drawing.dll', '/reference:System.Windows.Forms.dll',
      '/win32manifest:' + path.join(installer, 'Bootstrap.manifest'),
      '/win32icon:' + path.join(root, 'assets', 'icon.ico'),
      '/out:' + temporary,
      path.join(installer, 'Bootstrap.cs'), path.join(installer, 'BootstrapRelease.cs'), pinnedKey
    ], { stdio: 'inherit', windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('The bootstrap compiler failed.');
    fs.copyFileSync(temporary, destination);
    console.log(`Built ${artifactName} (${fs.statSync(destination).size} bytes).`);
    return destination;
  } finally {
    for (const file of [pinnedKey, temporary]) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    fs.rmdirSync(work);
  }
}

if (require.main === module) {
  try { buildBootstrap(process.argv[2]); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { artifactName, buildBootstrap, compilerPath };
