const fs = require('node:fs');
const { version, tag, repo, stableVersion, compareVersions, releaseAt } = require('./release-config.cjs');

async function main() {
  if (!stableVersion(version) || version.startsWith('v')) throw new Error('Use a stable major.minor.patch version.');
  const [published, latest] = await Promise.all([
    releaseAt(repo, 'tags/' + tag, process.env.GH_TOKEN),
    releaseAt(repo, 'latest', process.env.GH_TOKEN)
  ]);
  if (latest && (!stableVersion(latest.tag_name) || compareVersions(tag, latest.tag_name) < 0)) {
    throw new Error('This build would move the public update channel backwards.');
  }
  const publish = !published || published.draft;
  console.log(`Release ${tag}: ${publish ? 'pending' : 'already published'}.`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `publish=${publish}\n`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
