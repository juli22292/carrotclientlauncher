const fs = require('node:fs/promises');
const path = require('node:path');

// CarrotClient's own Fabric mod. The release build places the jar and mod-info.json in resources/client-mods.
// appleSkin is handled by the launcher: it installs the original AppleSkin mod (public domain) from Modrinth.
const FEATURES = {
  fullbright: true, appleSkin: true, fpsDisplay: true, coordinates: false,
  armorHud: true, keystrokes: false, toggleSprint: false, zoom: true
};
const FALLBACK_MINECRAFT = '1.21.1';
const FABRIC_API = 'P7dR8mSH';
const APPLESKIN = 'EsAfCjCV';
// AppleSkin was never published for these versions; everything else works without it.
const NO_APPLESKIN = new Set(['1.16', '1.16.1', '1.16.2', '1.16.3', '1.17']);
// Fabric API was called "fabric" until 2022.
const FABRIC_API_IDS = ['fabric-api', 'fabric'];
const JAR = /^carrotclient-mod-[\w.+-]+\.jar(?:\.disabled)?$/i;

function validConfig(value) {
  const out = {};
  if (value && typeof value === 'object') for (const key of Object.keys(FEATURES)) if (typeof value[key] === 'boolean') out[key] = value[key];
  return out;
}

/** "1.20.1, 1.21.1" for a few versions, "1.16 – 26.4.1" for many (oldest first). */
function versionLabel(versions) {
  return versions.length > 4 ? `${versions[0]} – ${versions.at(-1)}` : versions.join(', ');
}

class ClientMod {
  constructor({ store, content, bundleDirs }) {
    this.store = store;
    this.content = content;
    this.bundleDirs = bundleDirs;
  }

  // mod-info.json lists one jar per Minecraft version (builds); older bundles had a single file.
  async bundle() {
    for (const dir of this.bundleDirs) {
      try {
        const info = JSON.parse(await fs.readFile(path.join(dir, 'mod-info.json'), 'utf8'));
        if (!/^[\w.+-]{1,40}$/.test(info.version || '')) continue;
        const listed = Array.isArray(info.builds) ? info.builds : [{ minecraft: info.minecraft, file: info.file }];
        const builds = [];
        for (const build of listed) {
          if (typeof build?.file !== 'string' || path.basename(build.file) !== build.file || !JAR.test(build.file)) continue;
          if (!/^[\w.+-]{1,40}$/.test(build.minecraft || '') || builds.some(b => b.minecraft === build.minecraft)) continue;
          const jar = path.join(dir, build.file);
          try { await fs.access(jar); } catch { continue; }
          builds.push({ minecraft: build.minecraft, file: build.file, jar });
        }
        if (!builds.length) continue;
        const main = builds.find(b => b.minecraft === info.minecraft) || builds.at(-1);
        return { available: true, version: info.version, minecraft: main.minecraft, versions: builds.map(b => b.minecraft), loader: 'fabric', file: main.file, jar: main.jar, builds };
      } catch {}
    }
    return { available: false, version: '', minecraft: FALLBACK_MINECRAFT, versions: [FALLBACK_MINECRAFT], loader: 'fabric', file: '', jar: '', builds: [] };
  }

  /** The jar for one Minecraft version, or null when the mod is not built for it. */
  static buildFor(bundle, version) { return bundle.builds.find(b => b.minecraft === version) || null; }

  async installedFiles(id) {
    const dir = path.join(this.store.directory(id), 'mods');
    try { return (await fs.readdir(dir)).filter(name => JAR.test(name)); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  }

  async config(id) {
    try {
      const saved = JSON.parse(await fs.readFile(path.join(this.store.directory(id), 'config', 'carrotclient.json'), 'utf8'));
      return { ...FEATURES, ...validConfig(saved) };
    } catch { return { ...FEATURES }; }
  }

  async writeConfig(id, value) {
    const dir = path.join(this.store.directory(id), 'config');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'carrotclient.json');
    let saved = {};
    try { saved = JSON.parse(await fs.readFile(file, 'utf8')) || {}; } catch {}
    const next = { ...FEATURES, ...validConfig(saved), ...validConfig(value) };
    await fs.writeFile(file + '.tmp', JSON.stringify(next, null, 2));
    await fs.rename(file + '.tmp', file);
    return next;
  }

  async status() {
    const bundle = await this.bundle();
    const instances = [];
    for (const instance of this.store.data.instances) {
      const files = await this.installedFiles(instance.id);
      const installed = files.find(name => !name.endsWith('.disabled')) || '';
      let fabricApi = false, appleSkin = false;
      if (installed) try {
        const mods = await this.content.mods(instance.id);
        fabricApi = mods.some(mod => FABRIC_API_IDS.includes(mod.modId) && mod.enabled);
        appleSkin = mods.some(mod => mod.modId === 'appleskin' && mod.enabled);
      } catch {}
      const build = ClientMod.buildFor(bundle, instance.version);
      instances.push({
        id: instance.id,
        compatible: instance.loader === 'fabric' && (!bundle.available ? instance.version === bundle.minecraft : !!build),
        installed: !!installed,
        outdated: !!installed && !!build && installed !== build.file,
        fabricApi,
        appleSkin,
        appleSkinAvailable: !NO_APPLESKIN.has(instance.version),
        config: await this.config(instance.id)
      });
    }
    const { jar, builds, ...publicBundle } = bundle;
    return { bundle: publicBundle, features: Object.keys(FEATURES), instances };
  }

  async copyJar(id, bundle) {
    const dir = path.join(this.store.directory(id), 'mods');
    await fs.mkdir(dir, { recursive: true });
    for (const name of await this.installedFiles(id)) if (name !== bundle.file) await fs.rm(path.join(dir, name), { force: true });
    await fs.copyFile(bundle.jar, path.join(dir, bundle.file + '.tmp'));
    await fs.rename(path.join(dir, bundle.file + '.tmp'), path.join(dir, bundle.file));
  }

  async install(id, config) {
    const instance = this.store.instance(id), bundle = await this.bundle();
    if (!bundle.available) throw new Error('Die CarrotClient-Mod ist in dieser Ausgabe noch nicht enthalten.');
    const build = ClientMod.buildFor(bundle, instance.version);
    if (instance.loader !== 'fabric' || !build) throw new Error(`Die CarrotClient-Mod benötigt Fabric mit Minecraft ${versionLabel(bundle.versions)}.`);
    this.content.guard(id);
    await this.copyJar(id, build);
    const saved = await this.writeConfig(id, config);
    await this.dependencies(id, saved);
    return this.status();
  }

  /** Makes sure Fabric API is present and AppleSkin matches the switch. */
  async dependencies(id, config) {
    let mods = await this.content.mods(id);
    const wanted = [FABRIC_API];
    if (config.appleSkin && !NO_APPLESKIN.has(this.store.instance(id).version)) wanted.push(APPLESKIN);
    for (const project of wanted) {
      const ids = project === FABRIC_API ? FABRIC_API_IDS : ['appleskin'];
      const present = mods.find(mod => ids.includes(mod.modId));
      if (present && !present.enabled) await this.content.toggleMod(id, present.file);
      if (present) continue;
      const plan = await this.content.plan(id, project);
      await this.content.installPlan(plan.key);
      mods = await this.content.mods(id);
    }
    if (!config.appleSkin) for (const mod of mods.filter(mod => mod.modId === 'appleskin' && mod.enabled)) await this.content.toggleMod(id, mod.file);
  }

  async remove(id) {
    this.content.guard(id);
    const dir = path.join(this.store.directory(id), 'mods');
    for (const name of await this.installedFiles(id)) await fs.rm(path.join(dir, name), { force: true });
    return this.status();
  }

  /** Before a launch: replaces an older bundled jar with the one shipped in this launcher version. */
  async sync(id) {
    const bundle = await this.bundle();
    if (!bundle.available) return;
    const files = await this.installedFiles(id);
    const active = files.find(name => !name.endsWith('.disabled'));
    if (!active) return false;
    const build = ClientMod.buildFor(bundle, this.store.instance(id).version);
    // A jar for another Minecraft version would stop the game from starting, so it is switched off.
    if (!build) { const dir = path.join(this.store.directory(id), 'mods'); await fs.rename(path.join(dir, active), path.join(dir, active + '.disabled')).catch(() => {}); return false; }
    const updated = active !== build.file;
    if (updated) await this.copyJar(id, build);
    await this.dependencies(id, await this.config(id)).catch(() => {});
    return updated;
  }
}

module.exports = { ClientMod, FEATURES, validConfig, versionLabel };
