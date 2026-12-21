// Exposes a fixed set of launcher requests to the page as window.carrot.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const groups = {
  launcher: ['getData', 'saveSettings', 'chooseJava', 'openFolder', 'openExternal', 'windowAction', 'checkForUpdates', 'downloadUpdate', 'installUpdate', 'setUpdateInteractionBusy'],
  accounts: ['beginLogin', 'cancelLogin', 'logout', 'useOffline', 'useMicrosoft', 'switchAccount', 'removeAccount'],
  instances: ['getVersions', 'getLoaderVersions', 'createInstance', 'updateInstance', 'changeInstanceVersion', 'chooseInstanceImage', 'removeInstance', 'install', 'launch', 'cancelDownload', 'listBackups', 'createBackup', 'restoreBackup', 'getDiagnostics', 'exportDiagnostics', 'getLiveLog', 'listGameLogs', 'readGameLog'],
  content: ['getMods', 'getContent', 'toggleContent', 'removeContent', 'chooseContentFiles', 'toggleMod', 'getModUpdates', 'planProject', 'installProject', 'projectVersions', 'searchProjects', 'scanImports', 'chooseImportFolder', 'importProfile', 'chooseModpack', 'importModpack', 'importProjectPack', 'prepareProjectPack', 'getClientMod', 'installClientMod', 'removeClientMod', 'saveClientModConfig'],
  servers: ['listServers', 'addServer', 'updateServer', 'removeServer', 'moveServer', 'pingServer'],
  skins: ['getSkin', 'getSkinProfile', 'getSkinLibrary', 'addSkinFile', 'updateSkinEntry', 'removeSkinEntry', 'applySkin', 'resetSkin', 'changeSkinVariant', 'selectCape'],
  screenshots: ['listScreenshots', 'screenshotPreview', 'openScreenshot', 'showScreenshot', 'copyScreenshot', 'deleteScreenshot', 'openScreenshotFolder']
};
const events = ['data', 'status', 'auth', 'game-error', 'update', 'log'];

const api = {};
for (const name of Object.values(groups).flat()) api[name] = (...args) => ipcRenderer.invoke('carrot:' + name, ...args);
api.inspectDroppedModpack = file => ipcRenderer.invoke('carrot:inspectDroppedModpack', webUtils.getPathForFile(file));
api.on = (event, callback) => {
  if (!events.includes(event)) return () => {};
  const listener = (_, value) => callback(value);
  ipcRenderer.on('carrot:' + event, listener);
  return () => ipcRenderer.removeListener('carrot:' + event, listener);
};
contextBridge.exposeInMainWorld('carrot', api);
