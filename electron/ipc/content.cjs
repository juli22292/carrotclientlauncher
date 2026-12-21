// Mods, resource packs, shaders, Modrinth search, profile imports and modpacks.
const fs = require('node:fs/promises');
const path = require('node:path');
const { dialog } = require('electron');
const { json, download } = require('../core/network.cjs');
const { searchParameters } = require('../core/search.cjs');

const projectId = value => typeof value === 'string' && /^[-\w]{1,100}$/.test(value);

module.exports = function registerContent({ bind }, ctx) {
  const { store, content } = ctx;
  bind('getMods', id => content.mods(id));
  bind('getContent', id => content.inventory(id));
  bind('toggleContent', (id, folder, file) => content.changeContent(id, folder, file));
  bind('removeContent', (id, folder, file) => content.changeContent(id, folder, file, true));
  bind('chooseContentFiles', async (id, type) => {
    if (!['mod', 'resourcepack', 'shader'].includes(type)) throw new Error('Unbekannter Inhaltstyp.');
    content.guard(id, { allowRunning: type !== 'mod' });
    const result = await dialog.showOpenDialog(ctx.window(), {
      title: ctx.tr('Dateien zur Instanz hinzufügen'),
      filters: [{ name: ctx.tr(type === 'mod' ? 'Minecraft-Mods' : 'Minecraft-Pakete'), extensions: [type === 'mod' ? 'jar' : 'zip'] }],
      properties: ['openFile', 'multiSelections']
    });
    return result.canceled ? 0 : content.importFiles(id, type, result.filePaths);
  });
  bind('toggleMod', (id, file) => content.toggleMod(id, file));
  bind('getModUpdates', id => content.task(id, 'Mod-Updates werden gesucht', () => content.updates(id)));
  bind('planProject', (id, project, version) => content.plan(id, project, version));
  bind('installProject', key => content.installPlan(key));
  bind('projectVersions', async project => {
    if (!projectId(project)) throw new Error('Ungültiges Projekt.');
    return json('https://api.modrinth.com/v2/project/' + project + '/version?include_changelog=false');
  });
  bind('searchProjects', async ({ instanceId = '', ...options } = {}) => {
    const params = searchParameters(options, instanceId ? store.instance(instanceId) : null);
    return json('https://api.modrinth.com/v2/search?' + params);
  });

  bind('scanImports', source => content.importer.scan(source));
  bind('chooseImportFolder', async source => {
    const result = await dialog.showOpenDialog(ctx.window(), { title: ctx.tr('Spiel- oder Profilordner auswählen'), properties: ['openDirectory'] });
    return result.canceled ? null : content.importer.scan(source, result.filePaths[0]);
  });
  bind('importProfile', value => content.importProfile(value));

  bind('chooseModpack', async () => {
    const result = await dialog.showOpenDialog(ctx.window(), { title: ctx.tr('Modrinth-Modpack importieren'), filters: [{ name: 'Modrinth-Modpack', extensions: ['mrpack'] }], properties: ['openFile'] });
    return result.canceled ? null : content.inspectPack(result.filePaths[0]);
  });
  bind('inspectDroppedModpack', file => {
    if (typeof file !== 'string' || !file.toLowerCase().endsWith('.mrpack')) throw new Error('Bitte eine .mrpack-Datei auswählen.');
    return content.inspectPack(file);
  });
  bind('importModpack', value => content.importPack(value));
  bind('importProjectPack', (project, version, options) => content.importProjectPack(project, version, options));
  bind('prepareProjectPack', async (project, version) => {
    if (!projectId(project) || !projectId(version)) throw new Error('Ungültiges Modpack.');
    return content.task(null, 'Modpack wird geladen', async signal => {
      const v = await json('https://api.modrinth.com/v2/version/' + version, signal);
      if (v.project_id !== project) throw new Error('Dieses Modpack gehört nicht zum ausgewählten Projekt.');
      const f = v.files.find(f => f.primary) || v.files[0];
      if (!f || !f.filename.endsWith('.mrpack') || !/^[a-f0-9]{40}$/i.test(f.hashes?.sha1 || '')) throw new Error('Kein gültiges Modpack vorhanden.');
      const root = path.join(store.root, 'pack-cache');
      await fs.mkdir(root, { recursive: true });
      const target = path.join(root, version + '.mrpack');
      await download({ url: f.url, sha1: f.hashes.sha1, size: f.size, maxSize: 1024 * 1024 * 1024 }, target, signal);
      return content.inspectPack(target);
    });
  });

  // CarrotClient companion mod.
  bind('getClientMod', () => ctx.clientMod.status());
  bind('installClientMod', async (id, config) => {
    const result = await ctx.clientMod.install(id, config);
    ctx.emit('data');
    return result;
  });
  bind('removeClientMod', async id => {
    const result = await ctx.clientMod.remove(id);
    ctx.emit('data');
    return result;
  });
  bind('saveClientModConfig', async (id, config) => {
    store.instance(id);
    const saved = await ctx.clientMod.writeConfig(id, config);
    if ('appleSkin' in (config || {}) && (await ctx.clientMod.installedFiles(id)).some(name => !name.endsWith('.disabled'))) {
      await ctx.clientMod.dependencies(id, saved);
      ctx.emit('data');
    }
    return ctx.clientMod.status();
  });
};
