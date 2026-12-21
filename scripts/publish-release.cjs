const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { version, tag, repo, files, releaseAt, stableVersion, compareVersions } = require('./release-config.cjs');

function gh(args) {
  const result = spawnSync('gh', args, { stdio: 'inherit', windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(result.error?.message || 'GitHub CLI failed.');
}

async function main() {
  const output = path.resolve(process.env.CARROT_RELEASE_DIR || 'release');
  const [existing, latest] = await Promise.all([
    releaseAt(repo, 'tags/' + tag, process.env.GH_TOKEN),
    releaseAt(repo, 'latest', process.env.GH_TOKEN)
  ]);
  if (existing && !existing.draft) throw new Error(`${repo} ${tag} already exists. Published assets are immutable to this workflow.`);
  if (latest && (!stableVersion(latest.tag_name) || compareVersions(tag, latest.tag_name) < 0)) {
    throw new Error('This build would move the public update channel backwards.');
  }
  if (!existing) {
    gh(['release', 'create', tag, '--repo', repo, '--target', process.env.GITHUB_SHA || 'main', '--title',
      `CarrotClientLauncher ${version}`, '--notes-file', 'RELEASE-NOTES.md', '--draft']);
  }
  const paths = [...files, 'SHA256SUMS.txt'].map(file => path.join(output, file));
  gh(['release', 'upload', tag, '--repo', repo, ...paths, '--clobber']);
  gh(['release', 'edit', tag, '--repo', repo, '--draft=false', '--latest']);
  console.log(`Published https://github.com/${repo}/releases/tag/${tag}`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
