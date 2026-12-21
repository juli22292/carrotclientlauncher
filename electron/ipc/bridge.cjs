// Registers renderer requests under the "carrot:" prefix. Every request must come from the
// launcher's own page, and counts as activity so updates wait until the work is done.
const { ipcMain } = require('electron');

// Requests that may run while an update installs, and that do not delay one.
const UPDATE_CONTROL = new Set(['getData', 'checkForUpdates', 'downloadUpdate', 'installUpdate', 'setUpdateInteractionBusy', 'windowAction']);

function createBridge(context) {
  let activeOperations = 0;
  const trusted = event => {
    const url = event.senderFrame?.url || '';
    if (event.sender !== context.window()?.webContents) return false;
    if (url.startsWith('carrot://app/')) return true;
    return Boolean(process.env.CARROT_DEV_URL) && new URL(url).origin === process.env.CARROT_DEV_URL;
  };
  function bind(name, handler) {
    ipcMain.handle('carrot:' + name, async (event, ...args) => {
      if (!trusted(event)) throw new Error('Unbekannte Anfrage.');
      const updates = context.updates(), operation = !UPDATE_CONTROL.has(name);
      if (operation && updates?.state().status === 'installing') throw new Error(context.tr('Der Launcher wird gerade aktualisiert. Bitte warte auf den Neustart.'));
      if (operation) { activeOperations++; updates?.markActivity(); }
      try { return await handler(...args); }
      catch (error) { throw new Error(context.tr(error.message.replace(/Bearer\s+\S+/g, '[redacted]'))); }
      finally { if (operation) activeOperations--; }
    });
  }
  return { bind, busy: () => activeOperations > 0 };
}

module.exports = { createBridge, UPDATE_CONTROL };
