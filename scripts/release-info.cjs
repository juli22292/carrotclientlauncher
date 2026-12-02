const fs = require('node:fs');
const { version, tag, bridgeVersion, sourceRepo, downloadRepo, stableVersion, compareVersions, releaseAt } = require('./release-config.cjs');

async function main() {
  if (!stableVersion(version) || version.startsWith('v')) throw new Error('Use a stable major.minor.patch version.');
  const [published, latest, legacy] = await Promise.all([
    releaseAt(downloadRepo, 'tags/' + tag),
    releaseAt(downloadRepo, 'latest'),
    version === bridgeVersion ? releaseAt(sourceRepo, 'tags/' + tag, process.env.GH_TOKEN) : null
  ]);
  if (latest && (!stableVersion(latest.tag_name) || compareVersions(tag, latest.tag_name) < 0)) {
    throw new Error('This build would move the public update channel backwards.');
  }
  const publishPublic = !published || published.draft;
  const publishBridge = version === bridgeVersion && (!legacy || legacy.draft);
  console.log(`Public release ${tag}: ${publishPublic ? 'pending' : 'already published'}.`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,
    `publish=${publishPublic || publishBridge}\npublish_public=${publishPublic}\npublish_bridge=${publishBridge}\n`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
