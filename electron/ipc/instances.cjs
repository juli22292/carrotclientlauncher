// Instances: versions, creation, editing, installation, starting, backups and diagnostics.
const fs = require('node:fs/promises');
const { dialog, nativeImage } = require('electron');
const { report } = require('../core/diagnostics.cjs');

module.exports = function registerInstances({ bind }, ctx) {
  const { store, engine, content } = ctx;
  bind('getVersions', () => engine.versions());
  bind('getLoaderVersions', async (loader, version) => (await engine.loaders.versions(loader, version)).map(({ version, stable }) => ({ version, stable })));
  bind('createInstance', async value => {
    await engine.versions();
    if (!engine.manifest.versions.some(v => v.id === value.version)) throw new Error('Unbekannte Minecraft-Version.');
    if (value.loader !== 'vanilla') {
      const available = await engine.loaders.versions(value.loader, value.version);
      const selected = value.loaderVersion ? available.find(v => v.version === value.loaderVersion) : available[0];
      if (!selected) throw new Error('Für diese Kombination ist keine passende Loader-Version verfügbar.');
      value = { ...value, loaderVersion: selected.version };
    }
    const result = await store.create(value);
    ctx.emit('data');
    return result;
  });
  bind('updateInstance', async (id, value) => {
    const result = await store.update(id, value);
    ctx.emit('data');
    return result;
  });
  bind('changeInstanceVersion', (id, value) => content.changeVersion(id, value));
  bind('chooseInstanceImage', async (id, kind) => {
    if (!['cover', 'icon'].includes(kind)) throw new Error('Unbekannter Bildtyp.');
    store.instance(id);
    const result = await dialog.showOpenDialog(ctx.window(), {
      title: ctx.tr(kind === 'icon' ? 'Instanzsymbol auswählen' : 'Instanzbild auswählen'),
      filters: [{ name: ctx.tr('Bilder'), extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
      properties: ['openFile']
    });
    if (result.canceled) return null;
    const file = result.filePaths[0];
    if ((await fs.stat(file)).size > 10 * 1024 * 1024) throw new Error('Bitte ein Bild unter 10 MB verwenden.');
    const image = nativeImage.createFromPath(file);
    if (image.isEmpty()) throw new Error('Das Bild konnte nicht gelesen werden.');
    const resized = image.resize({ width: kind === 'icon' ? 128 : 1024 });
    const value = kind === 'icon' ? resized.toDataURL() : 'data:image/jpeg;base64,' + resized.toJPEG(85).toString('base64');
    await store.update(id, { [kind]: value });
    ctx.emit('data');
    return value;
  });
  bind('removeInstance', async id => {
    if (engine.running.has(id) || engine.starting.has(id) || engine.busy?.instanceId === id) throw new Error('Beende zuerst das Spiel bzw. den Download.');
    await store.remove(id);
    ctx.emit('data');
  });
  bind('install', id => engine.install(id));
  bind('launch', async (id, options = {}) => {
    const server = typeof options?.server === 'string' ? options.server : undefined;
    await ctx.clientMod.sync(id).catch(() => {});
    const result = await engine.launch(id, await ctx.auth.session(), { server });
    if (store.data.settings.minimizeOnLaunch) ctx.window().minimize();
    return result;
  });
  bind('cancelDownload', () => engine.cancel());

  bind('listBackups', id => content.backups.list(id));
  bind('createBackup', id => content.task(id, 'Spieldaten werden gesichert', signal => content.backups.create(id, 'Manuelle Sicherung', signal)));
  bind('restoreBackup', (id, key) => content.task(id, 'Sicherung wird wiederhergestellt', signal => content.backups.restore(id, key, signal)));

  const secrets = () => [ctx.auth.account?.accessToken, ctx.auth.account?.refreshToken, ctx.auth.account?.id, ctx.auth.account?.name, ctx.auth.account?.xuid, ctx.auth.offline?.name, store.root];
  bind('getDiagnostics', id => report(store, id, secrets()));
  bind('exportDiagnostics', async id => {
    const result = await dialog.showSaveDialog(ctx.window(), {
      title: ctx.tr('Bereinigtes Spielprotokoll speichern'),
      defaultPath: 'carrotclient-diagnose.txt',
      filters: [{ name: ctx.tr('Textdatei'), extensions: ['txt'] }]
    });
    if (result.canceled) return false;
    await fs.writeFile(result.filePath, (await report(store, id, secrets())).text, 'utf8');
    return true;
  });
};
