const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { build, Platform, Arch } = require('electron-builder');

process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ||= '5';
const output = path.resolve(process.env.CARROT_RELEASE_DIR || 'release');
async function main() {
  await build({
    targets: Platform.WINDOWS.createTarget(['nsis', 'portable'], Arch.x64),
    config: { directories: { output } },
    publish: 'never'
  });
  const bootstrap = spawnSync(process.execPath, ['scripts/build-bootstrap.cjs', output], { stdio: 'inherit', windowsHide: true });
  if (bootstrap.error || bootstrap.status !== 0) throw bootstrap.error || new Error('Universal installer build failed.');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
