// Screenshot gallery across all instances.
const { clipboard, shell } = require('electron');

module.exports = function registerScreenshots({ bind }, ctx) {
  const shots = ctx.screenshots;
  bind('listScreenshots', () => shots.list());
  bind('screenshotPreview', (instanceId, name, width) => shots.preview(instanceId, name, Number(width) || 420));
  bind('openScreenshot', async (instanceId, name) => {
    const result = await shell.openPath(shots.file(instanceId, name));
    if (result) throw new Error(result);
  });
  bind('showScreenshot', (instanceId, name) => shell.showItemInFolder(shots.file(instanceId, name)));
  bind('copyScreenshot', (instanceId, name) => { clipboard.writeImage(shots.nativeImage(instanceId, name)); return true; });
  bind('deleteScreenshot', async (instanceId, name) => { await shell.trashItem(shots.file(instanceId, name)); return true; });
  bind('openScreenshotFolder', async instanceId => {
    const folder = shots.folder(instanceId);
    await require('node:fs/promises').mkdir(folder, { recursive: true });
    const result = await shell.openPath(folder);
    if (result) throw new Error(result);
  });
};
