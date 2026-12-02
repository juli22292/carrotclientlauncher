const { version } = require('../package.json');

const sourceRepo = 'juli22292/carrotclientlauncher';
const downloadRepo = 'juli22292/carrotclientlauncher-downloads';
const bridgeVersion = '0.0.8';
const tag = 'v' + version;
const fullInstaller = 'carrotclientlaunchersetup.exe';
const bootstrap = 'CarrotClientLauncher-Setup-x64.exe';
const files = [
  bootstrap, fullInstaller, fullInstaller + '.blockmap',
  'carrotclientlauncher.exe', 'latest.yml', 'latest.json', 'latest.json.sig'
];

function stableVersion(value) {
  return /^v?(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/.test(value);
}

function compareVersions(a, b) {
  const left = a.replace(/^v/, '').split('.').map(Number);
  const right = b.replace(/^v/, '').split('.').map(Number);
  for (let index = 0; index < 3; index++) {
    if (left[index] !== right[index]) return Math.sign(left[index] - right[index]);
  }
  return 0;
}

async function releaseAt(repo, path, token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'CarrotClientLauncher-Release' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/${path}`, {
    headers, signal: AbortSignal.timeout(30000)
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cannot inspect ${repo}: HTTP ${response.status}`);
  return response.json();
}

module.exports = { version, sourceRepo, downloadRepo, bridgeVersion, tag, fullInstaller, bootstrap, files, stableVersion, compareVersions, releaseAt };
