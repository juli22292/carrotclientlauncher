const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const AdmZip = require('adm-zip');
const { json, download, pool, safeChild } = require('./network.cjs');
const { requireSession } = require('./auth.cjs');
const { MICROSOFT_CLIENT_ID } = require('./config.cjs');
const { Loaders } = require('./loaders.cjs');
const { parseJvmArgs } = require('./store.cjs');
const exec = promisify(execFile);
const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

function allowed(rules, features = {}) {
  if (!rules?.length) return true;
  let result = false;
  for (const r of rules) {
    const platform = r.os;
    if (platform?.name && platform.name !== 'windows') continue;
    if (platform?.arch && !['x86_64', 'amd64', 'x64'].includes(platform.arch)) continue;
    if (platform?.version && !new RegExp(platform.version).test(os.release())) continue;
    if (r.features && !Object.entries(r.features).every(([k, v]) => (features[k] || false) === v)) continue;
    result = r.action === 'allow';
  }
  return result;
}
function argsFrom(items, variables, features) {
  return (items || []).flatMap(a => typeof a === 'string' ? [a] : allowed(a.rules, features) ? (Array.isArray(a.value) ? a.value : [a.value]) : [])
    .map(a => a.replace(/\$\{([^}]+)\}/g, (_, key) => { if (!(key in variables)) throw new Error('Unbekanntes Startargument: ' + key); return String(variables[key]); }));
}
function maven(lib) {
  if (lib.downloads?.artifact) return lib.downloads.artifact;
  // Old native-only libraries (e.g. lwjgl-platform) have no main jar.
  if (lib.downloads && !lib.downloads.artifact) return null;
  const [coordinate,extension='jar'] = lib.name.split('@');
  const [group, name, version, classifier] = coordinate.split(':');
  const relative = `${group.replaceAll('.', '/')}/${name}/${version}/${name}-${version}${classifier ? '-' + classifier : ''}.${extension}`;
  return { path: relative, url: (lib.url || 'https://libraries.minecraft.net/') + relative };
}
async function javaVersion(file) {
  try { const r = await exec(file, ['-version'], { windowsHide: true, timeout: 10000 }); const match = (r.stderr + r.stdout).match(/version\s+"(?:1\.)?(\d+)/); return match ? Number(match[1]) : 0; } catch { return 0; }
}
// Java 16 (Minecraft 1.17) was only published as a full JDK, every other generation as a smaller JRE.
async function javaPackage(major, signal, getJson = json) {
  for (const type of ['jre', 'jdk']) {
    const assets = await getJson(`https://api.adoptium.net/v3/assets/latest/${major}/hotspot?architecture=x64&image_type=${type}&os=windows&vendor=eclipse`, signal);
    if (assets[0]?.binary?.package) return assets[0].binary.package;
  }
  return null;
}
function extractZip(file, root, excludes = []) {
  const archive = new AdmZip(file);
  for (const entry of archive.getEntries()) {
    if (entry.isDirectory || excludes.some(e => entry.entryName.startsWith(e))) continue;
    safeChild(root, entry.entryName.replaceAll('\\', '/'));
    archive.extractEntryTo(entry, root, true, true);
  }
}
// Minecraft before 1.13 describes its arguments as one string. Turn it into the modern layout.
const LEGACY_JVM = ['-XX:HeapDumpPath=MojangTricksIntelDriversForPerformance_javaw.exe_minecraft.exe.heapdump', '-Djava.library.path=${natives_directory}', '-Dminecraft.launcher.brand=${launcher_name}', '-Dminecraft.launcher.version=${launcher_version}', '-cp', '${classpath}'];
function modernize(profile) {
  if (profile.arguments) return profile;
  if (typeof profile.minecraftArguments !== 'string') throw new Error('Diese Minecraft-Version wird nicht unterstützt.');
  return { ...profile, legacy: true, arguments: { game: profile.minecraftArguments.split(/\s+/).filter(Boolean), jvm: LEGACY_JVM } };
}
// Releases from 1.8 on (minecraftArguments) and everything from 1.16 on.
function listed(v) {
  const date = new Date(v.releaseTime);
  if (date >= new Date('2020-06-23')) return ['release', 'snapshot'].includes(v.type);
  return v.type === 'release' && date >= new Date('2014-09-02');
}
const MAX_LOG_LINES = 3000, KEEP_LOGS = 10;
class Engine {
  constructor(store, emit, { spawnProcess = spawn } = {}) { this.store = store; this.emit = emit; this.spawnProcess = spawnProcess; this.jobs = []; this.running = new Map(); this.starting=new Set();this.busy = null; this.manifest = null;this.loaders=new Loaders(store.root); this.queue = []; this.installs = new Map(); this.logs = new Map(); this.afterExit = null; }
  async versions() {
    if (!this.manifest) {
      try { this.manifest = await json(manifestUrl); await fs.writeFile(path.join(this.store.root, 'versions-cache.json'), JSON.stringify(this.manifest)); }
      catch (e) { try { this.manifest = JSON.parse(await fs.readFile(path.join(this.store.root, 'versions-cache.json'), 'utf8')); } catch { throw e; } }
    }
    return { latest: this.manifest.latest, versions: this.manifest.versions.filter(listed).map(({ id, type }) => ({ id, type })) };
  }
  status() { return { jobs: this.jobs, running: [...this.running.keys()], busy: this.busy?.instanceId, queued: this.queue.map(item => item.job.instanceId) }; }
  change(job, data) { Object.assign(job, data); this.emit('status', this.status()); }
  // Without a job id everything stops: the running download and all waiting ones.
  cancel(jobId) {
    for (const item of [...this.queue]) {
      if (jobId && item.job.id !== jobId) continue;
      this.queue.splice(this.queue.indexOf(item), 1);
      Object.assign(item.job, { state: 'cancelled', stage: 'Abgebrochen', finished: Date.now() });
      item.reject(new Error('Download abgebrochen.'));
    }
    if (!jobId || this.busy?.jobId === jobId) this.busy?.controller.abort(new Error('Download abgebrochen.'));
    this.emit('status', this.status());
  }
  // Hands the engine to the next waiting download once the current task is finished.
  next() {
    if (this.busy) return;
    const item = this.queue.shift();
    if (!item) return;
    this.busy = item.busy; item.job.state = 'running'; item.job.stage = 'Vorbereitung';
    this.emit('status', this.status()); item.resolve();
  }
  install(id) {
    const instance = this.store.instance(id);
    if (this.running.has(id)) return Promise.reject(new Error('Diese Instanz läuft bereits.'));
    // A second request for the same instance waits for the download that is already planned.
    if (this.installs.has(id)) return this.installs.get(id);
    const promise = this.runInstall(id, instance).finally(() => this.installs.delete(id));
    this.installs.set(id, promise);
    return promise;
  }
  async runInstall(id, instance) {
    const controller = new AbortController(), signal = controller.signal;
    const job = { id: crypto.randomUUID(), instanceId: id, name: instance.name, state: 'running', stage: 'Vorbereitung', progress: 0, bytes: 0, started: Date.now() };
    const busy = { controller, instanceId: id, jobId: job.id };
    this.jobs.unshift(job); this.jobs = this.jobs.slice(0, 30);
    if (this.busy || this.queue.length) {
      Object.assign(job, { state: 'queued', stage: 'Wartet auf den vorherigen Download' });
      const turn = new Promise((resolve, reject) => this.queue.push({ job, busy, resolve, reject }));
      this.emit('status', this.status());
      await turn;
    } else this.busy = busy;
    this.emit('status', this.status());
    const javaPath = this.settings(id).javaPath;
    let lastUpdate = 0;
    const onBytes = n => { job.bytes += n; if (Date.now() - lastUpdate > 200) { this.emit('status', this.status()); lastUpdate = Date.now(); } };
    try {
      await this.versions();
      const entry = this.manifest.versions.find(v => v.id === instance.version);
      if (!entry) throw new Error('Diese Minecraft-Version ist nicht verfügbar.');
      const base = modernize(await json(entry.url, signal));
      if (base.legacy && instance.loader !== 'vanilla') throw new Error('Für Minecraft-Versionen vor 1.13 gibt es im Launcher nur Vanilla.');
      const root = this.store.root, game = this.store.directory(id), versionDir = path.join(root, 'versions', instance.version);
      await fs.mkdir(versionDir, { recursive: true });
      await download(base.downloads.client, path.join(versionDir, instance.version + '.jar'), signal, onBytes);
      this.change(job, { progress: 8, stage: 'Bibliotheken werden geladen' });
      const prepared=await this.loaders.prepare(instance,base,{signal,onBytes,ensureJava:(major,s,o)=>this.ensureJava(major,s,o,javaPath),stage:stage=>this.change(job,{stage,progress:8})});
      const profile=prepared.profile;
      const libraries = profile.libraries.filter(l => allowed(l.rules));
      const tasks = [];
      for (const lib of libraries) {
        const artifact = maven(lib);
        if (artifact?.url) tasks.push({ ...artifact, destination: safeChild(path.join(root, 'libraries'), artifact.path) });
        else if(artifact?.path)await fs.access(safeChild(path.join(root,'libraries'),artifact.path)).catch(()=>{throw new Error('Eine vom Loader erzeugte Bibliothek fehlt. Bitte die Installation erneut versuchen.');});
        const classifier = lib.natives?.windows?.replace('${arch}', '64');
        const native = lib.downloads?.classifiers?.[classifier];
        if (native) tasks.push({ ...native, destination: safeChild(path.join(root, 'libraries'), native.path), native: true, excludes: lib.extract?.exclude || [] });
      }
      let completed = 0;
      await pool(tasks, async task => { signal.throwIfAborted(); await download(task, task.destination, signal, onBytes); completed++; this.change(job, { progress: 8 + Math.round(completed / tasks.length * 22) }); });
      const natives = path.join(game, 'natives'); await fs.mkdir(natives, { recursive: true });
      for (const task of tasks.filter(t => t.native)) extractZip(task.destination, natives, task.excludes);
      this.change(job, { progress: 30, stage: 'Spielinhalte werden geladen' });
      const assetsRoot = path.join(root, 'assets');
      const indexFile = safeChild(path.join(assetsRoot, 'indexes'), base.assetIndex.id + '.json');
      await download(base.assetIndex, indexFile, signal, onBytes);
      const index = JSON.parse(await fs.readFile(indexFile, 'utf8'));
      const assets = [...new Map(Object.entries(index.objects).map(([name, value]) => [value.hash, { ...value, name }])).values()];
      // Once every object of an index was checked, later installs only compare file sizes instead of hashing thousands of files.
      const verifiedFile = indexFile + '.verified';
      const verified = await fs.readFile(verifiedFile, 'utf8').then(value => value.trim() === base.assetIndex.sha1).catch(() => false);
      completed = 0;
      await pool(assets, async asset => {
        const relative = `${asset.hash.slice(0, 2)}/${asset.hash}`;
        await download({ url: `https://resources.download.minecraft.net/${relative}`, sha1: asset.hash, size: asset.size, trustSize: verified }, safeChild(path.join(assetsRoot, 'objects'), relative), signal, onBytes);
        completed++;
        if (completed % 30 === 0 || completed === assets.length) this.change(job, { progress: 30 + Math.round(completed / assets.length * 55) });
      }, 12);
      if (!verified && base.assetIndex.sha1) await fs.writeFile(verifiedFile, base.assetIndex.sha1).catch(() => {});
      // Old versions need the Log4Shell-safe logging configuration from Mojang.
      const logging = base.logging?.client;
      if (logging?.file?.url && logging.file.id && /^[\w.-]{1,80}$/.test(logging.file.id)) await download(logging.file, safeChild(path.join(assetsRoot, 'log_configs'), logging.file.id), signal, onBytes);
      this.change(job, { progress: 85, stage: `Java ${base.javaVersion?.majorVersion || 8} wird vorbereitet` });
      const javaMajor = base.javaVersion?.majorVersion || 8;
      const java = await this.ensureJava(javaMajor, signal, onBytes, javaPath);
      for (const folder of ['mods', 'resourcepacks', 'shaderpacks', 'saves']) await fs.mkdir(path.join(game, folder), { recursive: true });
      await fs.writeFile(path.join(game, 'profile.json'), JSON.stringify({ profile, java, javaMajor, baseVersion: instance.version }));
      instance.loaderVersion=prepared.loaderVersion;instance.installed = true; await this.store.save();
      this.change(job, { state: 'complete', progress: 100, stage: 'Bereit zum Spielen', finished: Date.now() });
      return true;
    } catch (e) { this.change(job, { state: signal.aborted ? 'cancelled' : 'error', stage: signal.aborted ? 'Abgebrochen' : e.message, finished: Date.now() }); throw e; }
    finally { if (this.busy === busy) this.busy = null; this.emit('status', this.status()); this.emit('data'); this.next(); }
  }
  async ensureJava(major, signal, onBytes, custom = this.store.data.settings.javaPath) {
    if (custom) { const found = await javaVersion(custom); if (found !== major) throw new Error(`Diese Version benötigt Java ${major}; ausgewählt ist ${found || 'kein gültiges Java'}. Nutze „Automatisch“.`); return custom; }
    // Use the exact Java generation requested by the version to avoid incompatible JVM flags.
    const runtimeRoot = path.join(this.store.root, 'runtime', String(major));
    try { const cached = (await fs.readdir(runtimeRoot)).find(n => n.startsWith('jdk-') || n.startsWith('jre-')); if (cached) { const java = path.join(runtimeRoot, cached, 'bin', 'java.exe'); if (await javaVersion(java) === major) return java; } } catch {}
    const candidates = ['java'];
    if (process.env.JAVA_HOME) candidates.unshift(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
    for (const candidate of candidates) if (await javaVersion(candidate) === major) return candidate;
    const binary = await javaPackage(major, signal);
    if (!binary) throw new Error(`Java ${major} konnte nicht automatisch gefunden werden. Bitte wähle Java in den Einstellungen.`);
    const zip = path.join(this.store.root, 'runtime', `java-${major}.zip`);
    await download({ url: binary.link, sha256: binary.checksum, size: binary.size }, zip, signal, onBytes);
    await fs.mkdir(runtimeRoot, { recursive: true }); extractZip(zip, runtimeRoot);
    await fs.rm(zip, { force: true });
    const folder = (await fs.readdir(runtimeRoot)).find(n => n.startsWith('jdk-') || n.startsWith('jre-'));
    if (!folder) throw new Error('Java konnte nicht entpackt werden.');
    const java = path.join(runtimeRoot, folder, 'bin', 'java.exe');
    if (await javaVersion(java) !== major) throw new Error('Die heruntergeladene Java-Laufzeit funktioniert nicht.');
    return java;
  }
  async launch(id, account, options = {}) {
    account = requireSession(account);
    const server = options.server ? require('./serverping.cjs').parseAddress(options.server) : null;
    if(this.busy?.instanceId===id||this.busy?.instanceId==='import')throw new Error('Bitte warte, bis der aktuelle Vorgang abgeschlossen ist.');
    if (this.running.has(id)||this.starting.has(id)) throw new Error('Diese Instanz läuft bereits oder wird gestartet.');
    this.starting.add(id);
    try {
    const instance = this.store.instance(id);
    if (!instance.installed) await this.install(id);
    const game = this.store.directory(id), settings = this.settings(id);
    const saved = JSON.parse(await fs.readFile(path.join(game, 'profile.json'), 'utf8'));
    const { baseVersion } = saved, profile = modernize(saved.profile);
    // A Java chosen in the settings applies right away, also to instances installed earlier.
    let java = saved.java;
    if (settings.javaPath) java = await this.ensureJava(saved.javaMajor || await javaVersion(saved.java) || 8, undefined, undefined, settings.javaPath);
    const extraJvm = parseJvmArgs(settings.jvmArgs);
    const libraries = profile.libraries.filter(l => allowed(l.rules)).map(l => maven(l)).filter(a => a?.path).map(a => safeChild(path.join(this.store.root, 'libraries'), a.path));
    const variables = {
      auth_player_name: account.name, auth_uuid: account.id, auth_access_token: account.accessToken, auth_session: account.type === 'offline' ? '-' : `token:${account.accessToken}:${account.id}`, game_assets: path.join(this.store.root, 'assets'),
      clientid: MICROSOFT_CLIENT_ID, auth_xuid: account.xuid || '', user_type: account.type === 'offline' ? 'legacy' : 'msa', user_properties: '{}', version_name: profile.id,
      game_directory: game, assets_root: path.join(this.store.root, 'assets'), assets_index_name: profile.assetIndex.id, version_type: profile.type,
      resolution_width: settings.width, resolution_height: settings.height, natives_directory: path.join(game, 'natives'), launcher_name: 'CarrotClientLauncher', launcher_version: require('../../package.json').version,
      classpath: [...libraries, path.join(this.store.root, 'versions', baseVersion, baseVersion + '.jar')].join(path.delimiter), library_directory: path.join(this.store.root, 'libraries'), classpath_separator: path.delimiter
    };
    const features = { has_custom_resolution: true };
    const gameArguments = profile.arguments.game || [];
    const quickPlay = server && JSON.stringify(gameArguments).includes('is_quick_play_multiplayer');
    // Minecraft 1.17 itself crashes when --server joins before its shaders are loaded, so it starts in the main menu.
    const legacyJoin = server && !quickPlay && instance.version !== '1.17';
    if (quickPlay) { features.is_quick_play_multiplayer = true; variables.quickPlayMultiplayer = server.host + ':' + (server.port || 25565); }
    if (this.beforeLaunch) await this.beforeLaunch(id, game).catch(() => {});
    // Forge-family launchers exclude the original game jar from their module scan.
    // Our inherited jar retains the base version's filename, rather than the loader profile's name.
    const jvm=argsFrom(profile.arguments.jvm,variables,features).map(arg=>arg.startsWith('-DignoreList=')?arg+','+baseVersion+'.jar':arg);
    const logging = profile.logging?.client;
    const loggingFile = logging?.file?.id && /^[\w.-]{1,80}$/.test(logging.file.id) ? path.join(this.store.root, 'assets', 'log_configs', logging.file.id) : null;
    const loggingArgs = loggingFile && typeof logging.argument === 'string' && await fs.access(loggingFile).then(() => true, () => false) ? [logging.argument.replace('${path}', loggingFile)] : [];
    const legacySize = profile.legacy ? ['--width', String(settings.width), '--height', String(settings.height)] : [];
    const args = [`-Xmx${settings.memory}M`, `-Xms${Math.min(512, settings.memory)}M`, '-Dlog4j2.formatMsgNoLookups=true', ...loggingArgs, ...jvm, ...extraJvm, profile.mainClass, ...argsFrom(gameArguments, variables, features), ...legacySize, ...(legacyJoin ? ['--server', server.host, '--port', String(server.port || 25565)] : [])];
    const launchJob={id:crypto.randomUUID(),instanceId:id,name:instance.name,state:'running',stage:'Minecraft startet',progress:95,bytes:0,started:Date.now()};this.jobs.unshift(launchJob);this.jobs=this.jobs.slice(0,30);this.change(launchJob,{});
    await this.rotateLog(game);
    const log = require('node:fs').createWriteStream(path.join(game, 'launcher-game.log'));
    const live = { lines: [], pending: [], partial: '', timer: null, started: Date.now(), running: true };
    this.logs.set(id, live);
    const flush = () => { live.timer = null; if (!live.pending.length) return; this.emit('log', { id, lines: live.pending }); live.pending = []; };
    const addLines = text => {
      const parts = (live.partial + text).split(/\r?\n/); live.partial = parts.pop();
      if (live.partial.length > 4000) { parts.push(live.partial); live.partial = ''; }
      if (!parts.length) return;
      live.lines.push(...parts); if (live.lines.length > MAX_LOG_LINES) live.lines.splice(0, live.lines.length - MAX_LOG_LINES);
      live.pending.push(...parts); if (live.pending.length > MAX_LOG_LINES) live.pending.splice(0, live.pending.length - MAX_LOG_LINES);
      live.timer ??= setTimeout(flush, 250);
    };
    const child = this.spawnProcess(java, args, { cwd: game, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); }).catch(e => { log.end();this.change(launchJob,{state:'error',stage:'Minecraft konnte nicht gestartet werden',finished:Date.now()});throw new Error('Minecraft konnte nicht gestartet werden: ' + e.message); });
    const redact = chunk => { let text = chunk.toString(); if (account.type !== 'offline' && account.accessToken) text = text.replaceAll(account.accessToken, '[redacted]'); log.write(text); addLines(text); };
    child.stdout.on('data', redact); child.stderr.on('data', redact);
    const start = Date.now(); this.running.set(id, child); instance.lastPlayed = start; instance.launches = (Number(instance.launches) || 0) + 1;
    let outputTail='';child.stdout.on('data',chunk=>{outputTail=(outputTail+chunk.toString()).slice(-32000);});child.stderr.on('data',chunk=>{outputTail=(outputTail+chunk.toString()).slice(-32000);});
    child.once('exit', async code => { log.end(); if (live.partial) { live.lines.push(live.partial); live.pending.push(live.partial); live.partial = ''; } clearTimeout(live.timer); flush(); live.running = false; this.emit('log', { id, lines: [], ended: true, code }); this.running.delete(id); this.afterExit?.(id, code); instance.lastExitCode=code;instance.playtime += Math.round((Date.now() - start) / 1000); await this.store.save(); this.emit('status', this.status()); this.emit('data'); if (code) {const diagnosis=require('./diagnostics.cjs').explain(outputTail,code);this.emit('game-error', { id, message:diagnosis.title+'. '+diagnosis.help });} });
    this.change(launchJob,{state:'complete',progress:100,stage:'Minecraft läuft',finished:Date.now()});
    this.emit('status', this.status()); await this.store.save(); this.emit('data');
    return { launched: true };
    }finally{this.starting.delete(id);}
  }
}
Object.assign(Engine.prototype, {
  // Keeps the logs of the last starts: launcher-game.log moves to launcher-logs/ before a new start.
  async rotateLog(game) {
    const current = path.join(game, 'launcher-game.log');
    let stat; try { stat = await fs.stat(current); } catch { return; }
    const folder = path.join(game, 'launcher-logs'); await fs.mkdir(folder, { recursive: true });
    const stamp = new Date(stat.mtimeMs).toISOString().replace(/[:.]/g, '-');
    await fs.rename(current, path.join(folder, `game-${stamp}.log`)).catch(() => {});
    const old = (await fs.readdir(folder)).filter(n => /^game-[\w-]+\.log$/.test(n)).sort().reverse().slice(KEEP_LOGS);
    for (const name of old) await fs.rm(path.join(folder, name), { force: true });
  },
  settings(id) { return this.store.effective ? this.store.effective(id) : this.store.data.settings; },
  liveLog(id) { const live = this.logs.get(id); return live ? { lines: live.lines.slice(), running: live.running, started: live.started } : { lines: [], running: false }; }
});
module.exports = { Engine, allowed, argsFrom, maven, javaVersion, javaPackage, modernize, listed };
