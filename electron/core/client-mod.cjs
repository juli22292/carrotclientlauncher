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
const JAR = /^carrotclient-mod-[\w.+-]+\.jar(?:\.disabled)?$/i;

function validConfig(value) {
  const out = {};
  if (value && typeof value === 'object') for (const key of Object.keys(FEATURES)) if (typeof value[key] === 'boolean') out[key] = value[key];
  return out;
}

class ClientMod {
  constructor({ store, content, bundleDirs }) {
    this.store = store;
    this.content = content;
    this.bundleDirs = bundleDirs;
  }

  async bundle() {
    for (const dir of this.bundleDirs) {
      try {
        const info = JSON.parse(await fs.readFile(path.join(dir, 'mod-info.json'), 'utf8'));
        if (typeof info.file !== 'string' || path.basename(info.file) !== info.file || !JAR.test(info.file)) continue;
        if (!/^[\w.+-]{1,40}$/.test(info.version || '') || !/^[\w.+-]{1,40}$/.test(info.minecraft || '')) continue;
        const jar = path.join(dir, info.file);
        await fs.access(jar);
        return { available: true, version: info.version, minecraft: info.minecraft, loader: 'fabric', file: info.file, jar };
      } catch {}
    }
    return { available: false, version: '', minecraft: FALLBACK_MINECRAFT, loader: 'fabric', file: '', jar: '' };
  }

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
        fabricApi = mods.some(mod => mod.modId === 'fabric-api' && mod.enabled);
        appleSkin = mods.some(mod => mod.modId === 'appleskin' && mod.enabled);
      } catch {}
      instances.push({
        id: instance.id,
        compatible: instance.loader === 'fabric' && instance.version === bundle.minecraft,
        installed: !!installed,
        outdated: !!installed && bundle.available && installed !== bundle.file,
        fabricApi,
        appleSkin,
        config: await this.config(instance.id)
      });
    }
    const { jar, ...publicBundle } = bundle;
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
    if (instance.loader !== 'fabric' || instance.version !== bundle.minecraft) throw new Error(`Die CarrotClient-Mod benötigt Fabric mit Minecraft ${bundle.minecraft}.`);
    this.content.guard(id);
    await this.copyJar(id, bundle);
    const saved = await this.writeConfig(id, config);
    await this.dependencies(id, saved);
    return this.status();
  }

  /** Makes sure Fabric API is present and AppleSkin matches the switch. */
  async dependencies(id, config) {
    let mods = await this.content.mods(id);
    const wanted = [FABRIC_API];
    if (config.appleSkin) wanted.push(APPLESKIN);
    for (const project of wanted) {
      const modId = project === FABRIC_API ? 'fabric-api' : 'appleskin';
      const present = mods.find(mod => mod.modId === modId);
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
    const updated = active !== bundle.file;
    if (updated) await this.copyJar(id, bundle);
    await this.dependencies(id, await this.config(id)).catch(() => {});
    return updated;
  }
}

module.exports = { ClientMod, FEATURES, validConfig };
