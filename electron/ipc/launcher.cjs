// Launcher-wide requests: start data, settings, updates, folders, links and the window.
const os = require('node:os');
const { dialog, shell } = require('electron');
const { MICROSOFT_CLIENT_ID } = require('../core/config.cjs');

const EXTERNAL_HOSTS = ['modrinth.com', 'www.minecraft.net', 'learn.microsoft.com', 'portal.azure.com', 'microsoft.com', 'www.microsoft.com', 'login.microsoftonline.com', 'namemc.com', 'www.minecraftskins.com'];

module.exports = function registerLauncher({ bind }, ctx) {
  bind('getData', () => ({
    ...ctx.store.data,
    account: ctx.auth.public(),
    microsoftAccount: ctx.auth.microsoftPublic(),
    microsoftAccounts: ctx.auth.accountsPublic(),
    offlineProfile: ctx.auth.offlinePublic(),
    authState: ctx.auth.state(),
    microsoftClientId: MICROSOFT_CLIENT_ID,
    root: ctx.store.root,
    totalMemory: Math.floor(os.totalmem() / 1024 / 1024),
    status: ctx.engine.status(),
    appVersion: ctx.app.getVersion(),
    update: ctx.updates().state()
  }));
  bind('saveSettings', async value => {
    const result = await ctx.store.settings(value);
    ctx.updatePresence();
    ctx.emit('data');
    return result;
  });
  bind('chooseJava', async () => {
    const result = await dialog.showOpenDialog(ctx.window(), { title: ctx.tr('Java auswählen'), filters: [{ name: 'Java', extensions: ['exe'] }], properties: ['openFile'] });
    return result.canceled ? null : result.filePaths[0];
  });
  bind('openFolder', async id => {
    const result = await shell.openPath(id ? ctx.store.directory(id) : ctx.store.root);
    if (result) throw new Error(result);
  });
  bind('openExternal', async value => {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !EXTERNAL_HOSTS.includes(url.hostname)) throw new Error('Dieser Link ist nicht freigegeben.');
    await shell.openExternal(url.href);
  });

  bind('checkForUpdates', () => ctx.updates().check());
  bind('downloadUpdate', () => ctx.updates().download());
  bind('installUpdate', () => ctx.updates().install());
  bind('setUpdateInteractionBusy', (token, busy) => {
    if (typeof token !== 'string' || !/^[a-z0-9:_-]{1,80}$/i.test(token) || typeof busy !== 'boolean') return;
    if (busy) {
      if (ctx.updateInteractions.size < 64) ctx.updateInteractions.add(token);
      ctx.updates().markActivity();
    } else ctx.updateInteractions.delete(token);
  });

  bind('windowAction', action => {
    const window = ctx.window();
    if (action === 'minimize') window.minimize();
    if (action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize();
    if (action === 'close') window.close();
  });
};
