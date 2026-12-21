#!/usr/bin/env node
// Packs the local source of this repository into an archive and pushes it as a
// single commit to a temporary branch upload/<time>. The "Unpack" workflow then
// validates and unpacks it on top of main, commits the result as
// github-actions[bot] (author and committer), pushes it to main and deletes the
// temporary branch. Only the bot commit stays in the history of main.
//
//   node scripts/upload-source.cjs [--message "<text>"] [--dry-run [--keep]]
//   node scripts/upload-source.cjs --sync      after the workflow ran: adopt the new main locally
//   --allow-unchanged                          upload even without changes (tests the workflow)
//
// It never changes git config, never force-pushes, never pushes to main itself and
// refuses to run when main on GitHub has commits that are missing locally.
'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const flag = name => args.includes(name);

function fail(message) { console.error('Abgebrochen: ' + message); process.exit(1); }

function run(cmd, cmdArgs, { env, input, allowFail } = {}) {
  const result = spawnSync(cmd, cmdArgs, {
    cwd: root, env: { ...process.env, ...env }, input: input === undefined ? undefined : Buffer.from(input, 'utf8'),
    maxBuffer: 1 << 30, windowsHide: true
  });
  if (result.error) fail(`${cmd} konnte nicht gestartet werden (${result.error.message}).`);
  if (result.status !== 0 && !allowFail) {
    fail(`${cmd} ${cmdArgs.join(' ')}\n${result.stderr.toString().trim()}`);
  }
  return { ok: result.status === 0, out: result.stdout.toString('utf8') };
}
const git = (gitArgs, opts) => run('git', gitArgs, opts).out;

const root = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim();
if (!root) fail('kein Git-Repository.');
const rulesFile = path.join(root, '.github', 'unpack-rules.json');
if (!fs.existsSync(rulesFile)) fail('.github/unpack-rules.json fehlt.');
const rules = JSON.parse(fs.readFileSync(rulesFile, 'utf8'));

// Only ever talk to the repository this script belongs to.
const remoteUrl = git(['remote', 'get-url', 'origin']).trim();
const remoteRepo = remoteUrl.replace(/^(https:\/\/github\.com\/|git@github\.com:)/i, '').replace(/\.git$/i, '').replace(/\/$/, '');
if (remoteRepo.toLowerCase() !== rules.repository.toLowerCase()) {
  fail(`origin zeigt auf ${remoteUrl}, erwartet wird ${rules.repository}.`);
}

const globRe = g => new RegExp('^' + g.split('').map(c => c === '*' ? '[^/]*' : c === '?' ? '[^/]' : c.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('') + '$');
function isProtected(file) {
  if (rules.allow.includes(file)) return false;
  const segs = file.split('/');
  return rules.protect.some(pat => {
    if (pat.startsWith('**/')) { const re = globRe(pat.slice(3)); return segs.some(s => re.test(s)); }
    if (pat.endsWith('/')) return file.startsWith(pat);
    return globRe(pat).test(file);
  });
}

const branch = rules.targetBranch;
if (option('--branch') && option('--branch') !== branch) fail(`Veröffentlicht wird nur auf ${branch}.`);
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const uploadBranch = `${rules.uploadBranchPrefix}${stamp}-${Math.random().toString(16).slice(2, 8)}`;

console.log(`Repository: ${rules.repository}\nZiel:       ${branch} (über temporären Branch ${uploadBranch})`);
run('git', ['fetch', '--quiet', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], { allowFail: true });
const base = run('git', ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}^{commit}`], { allowFail: true }).out.trim();
if (!base) fail(`origin/${branch} existiert nicht. Den Branch zuerst auf GitHub anlegen.`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carrot-upload-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

function parseEntries(text) {
  // "<mode> <type> <sha>\t<path>" (ls-tree) or "<mode> <sha> <stage>\t<path>" (ls-files -s), NUL separated
  const map = new Map();
  for (const rec of text.split('\0')) {
    if (!rec) continue;
    const tab = rec.indexOf('\t');
    const meta = rec.slice(0, tab).split(' ');
    const file = rec.slice(tab + 1);
    map.set(file, meta.length === 3 && /^[0-9a-f]{40,64}$/.test(meta[2]) ? { mode: meta[0], sha: meta[2] } : { mode: meta[0], sha: meta[1] });
  }
  return map;
}

function writeTree(entries, indexName) {
  const env = { GIT_INDEX_FILE: path.join(tmp, indexName) };
  const lines = [...entries].map(([file, e]) => `${e.mode} ${e.sha}\t${file}`).join('\0');
  git(['update-index', '-z', '--index-info'], { env, input: lines ? lines + '\0' : '' });
  return git(['write-tree'], { env }).trim();
}

// The tree the branch would have after the upload: the local working tree as
// "git add -A" sees it (.gitignore, line endings), protected paths kept as on GitHub.
function buildTree() {
  const env = { GIT_INDEX_FILE: path.join(tmp, 'work.index') };
  git(['read-tree', base], { env });
  git(['add', '-A', '--', '.'], { env });
  git(['add', '--renormalize', '--', '.'], { env });
  const local = parseEntries(git(['ls-files', '-s', '-z'], { env }));
  const remote = parseEntries(git(['ls-tree', '-r', '-z', '--full-tree', base]));
  const result = new Map(), upload = new Map();
  for (const [file, e] of local) {
    if (e.mode === '160000') continue;
    if (!isProtected(file)) { result.set(file, e); upload.set(file, e); }
  }
  for (const [file, e] of remote) if (isProtected(file)) result.set(file, e);
  for (const [file, e] of upload) if (e.mode === '120000') fail(`symbolische Links werden nicht hochgeladen: ${file}`);
  const deletions = [...remote.keys()].filter(f => !result.has(f));
  return { local, tree: writeTree(result, 'result.index'), uploadTree: writeTree(upload, 'upload.index'), deletions };
}

const remoteTree = git(['rev-parse', `${base}^{tree}`]).trim();

if (flag('--sync')) {
  // Adopt the commit made by the workflow without touching any file: allowed only
  // when every file it changed already has exactly that content locally.
  const previous = git(['rev-parse', 'HEAD']).trim();
  if (previous === base) { console.log('Lokaler Branch ist schon auf dem Stand von GitHub.'); process.exit(0); }
  const { local } = buildTree();
  const remote = parseEntries(git(['ls-tree', '-r', '-z', '--full-tree', base]));
  const changed = git(['diff', '--name-only', '-z', '--no-renames', previous, base]).split('\0').filter(Boolean);
  const differ = changed.filter(f => (local.get(f) || {}).sha !== (remote.get(f) || {}).sha);
  if (differ.length) {
    fail(`GitHub (${base.slice(0, 7)}) hat Änderungen, die lokal anders aussehen:\n  ` + differ.slice(0, 20).join('\n  ') +
      '\nLäuft der Unpack-Workflow noch? Sonst diese Dateien prüfen und mit "git pull" zusammenführen.');
  }
  git(['reset', '--quiet', '--mixed', base]);
  console.log(`Lokaler Branch steht jetzt auf ${base.slice(0, 7)} (vorher ${previous.slice(0, 7)}). Dateien wurden nicht verändert.`);
  process.exit(0);
}

// Never overwrite work that exists only on GitHub.
if (!run('git', ['merge-base', '--is-ancestor', base, 'HEAD'], { allowFail: true }).ok) {
  fail(`origin/${branch} enthält Commits, die lokal fehlen. Erst "node scripts/upload-source.cjs --sync" ` +
    '(nach einem Upload) oder "git pull" ausführen, dann erneut hochladen.');
}

const { tree, uploadTree, deletions } = buildTree();
const changes = git(['diff', '--name-status', '--no-renames', remoteTree, tree]).trim();
if (!changes && !flag('--allow-unchanged')) { console.log('Keine Änderungen gegenüber GitHub, nichts hochzuladen.'); process.exit(0); }
const changeLines = changes ? changes.split('\n') : [];
console.log(`Änderungen: ${changeLines.length} Datei(en), davon ${deletions.length} gelöscht`);
for (const line of changeLines.slice(0, 40)) console.log('  ' + line.replace('\t', ' '));
if (changeLines.length > 40) console.log(`  … und ${changeLines.length - 40} weitere`);

const message = (option('--message') || rules.defaultMessage).split(/\r?\n/)
  .filter(l => !/^\s*(co-authored-by|claude-session)\s*:/i.test(l)).join('\n').trim() || rules.defaultMessage;
const manifest = { repository: rules.repository, branch, upload: uploadBranch, base, message, created: new Date().toISOString() };
const manifestFile = path.join(tmp, '.unpack-manifest.json');
const deleteFile = path.join(tmp, '.unpack-delete');
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync(deleteFile, deletions.length ? deletions.join('\n') + '\n' : '');
for (const f of deletions) if (/[\n\r]/.test(f)) fail(`Dateiname mit Zeilenumbruch kann nicht gelöscht werden: ${JSON.stringify(f)}`);

const archivePath = path.join(tmp, rules.archive);
// Blobs exactly as stored (LF), without Windows checkout conversion.
git(['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'archive', '--format=tar.gz', '-o', archivePath, '--add-file', manifestFile, '--add-file', deleteFile, uploadTree]);
const size = fs.statSync(archivePath).size;
console.log(`Archiv: ${rules.archive}, ${(size / 1048576).toFixed(1)} MB`);
if (size > rules.maxArchiveBytes) fail(`Archiv ist größer als ${rules.maxArchiveBytes} Bytes.`);

if (flag('--dry-run')) {
  const keep = path.join(root, rules.archive);
  if (flag('--keep')) { fs.copyFileSync(archivePath, keep); console.log(`Archiv gespeichert unter ${keep}`); }
  console.log('Probelauf, nichts hochgeladen.');
  process.exit(0);
}

// One commit on top of origin/main that only adds the archive, pushed to a new
// temporary branch. The working tree, the local index and the local branch stay
// untouched. It uses the bot identity as well, so no personal name is recorded.
const blob = git(['hash-object', '-w', '--', archivePath]).trim();
const uploadIndex = { GIT_INDEX_FILE: path.join(tmp, 'commit.index') };
git(['read-tree', base], { env: uploadIndex });
git(['update-index', '--add', '--cacheinfo', `100644,${blob},${rules.archive}`], { env: uploadIndex });
const commitTree = git(['write-tree'], { env: uploadIndex }).trim();
const identity = {
  GIT_AUTHOR_NAME: rules.author.name, GIT_AUTHOR_EMAIL: rules.author.email,
  GIT_COMMITTER_NAME: rules.committer.name, GIT_COMMITTER_EMAIL: rules.committer.email
};
const commit = git(['commit-tree', commitTree, '-p', base, '-m', `Upload ${rules.archive}`], { env: identity }).trim();
const push = run('git', ['push', '--porcelain', 'origin', `${commit}:refs/heads/${uploadBranch}`], { allowFail: true });
if (!push.ok) fail('Push des temporären Branches abgelehnt. Auf main wurde nichts verändert.');
console.log(`Hochgeladen als ${commit.slice(0, 7)} auf ${uploadBranch}. Der Workflow "Unpack" veröffentlicht es jetzt auf ${branch}:`);
console.log(`  https://github.com/${rules.repository}/actions/workflows/unpack.yml`);
console.log('Danach lokal: node scripts/upload-source.cjs --sync');
