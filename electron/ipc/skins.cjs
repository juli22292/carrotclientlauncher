// Account skin and cape, plus the local skin library.
const { dialog } = require('electron');

module.exports = function registerSkins({ bind }, ctx) {
  const { skins, auth } = ctx;
  const session = async () => {
    const account = await auth.session();
    if (account.type === 'offline') throw new Error('Skins lassen sich nur mit einem Microsoft-Konto ändern.');
    return account;
  };
  bind('getSkin', () => ctx.playerSkin.forAccount(auth.public()));
  bind('getSkinProfile', async () => {
    if (!auth.public() || auth.public().type === 'offline') return null;
    return skins.profile(await session());
  });
  bind('getSkinLibrary', () => skins.library());
  bind('addSkinFile', async () => {
    const result = await dialog.showOpenDialog(ctx.window(), { title: ctx.tr('Skin auswählen'), filters: [{ name: ctx.tr('Skin-Dateien'), extensions: ['png'] }], properties: ['openFile'] });
    return result.canceled ? null : skins.addFile(result.filePaths[0]);
  });
  bind('updateSkinEntry', (id, value) => skins.updateEntry(id, value || {}));
  bind('removeSkinEntry', id => skins.removeEntry(id));
  bind('applySkin', async id => skins.apply(await session(), id));
  bind('resetSkin', async () => skins.reset(await session()));
  bind('changeSkinVariant', async variant => {
    const profile = await skins.profile(await session());
    if (!profile.skin?.texture) throw new Error('Es ist kein eigener Skin aktiv.');
    const buffer = Buffer.from(profile.skin.texture.split(',')[1], 'base64');
    return skins.upload(await session(), buffer, variant);
  });
  bind('selectCape', async capeId => skins.cape(await session(), capeId || null));
};
