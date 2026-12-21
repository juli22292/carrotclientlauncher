// Entry point: creates the window, starts the core services and hands requests to ipc/.
const { app, BrowserWindow, dialog, nativeImage, protocol, net, session, screen } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Store } = require('./core/store.cjs');
const { Engine } = require('./core/engine.cjs');
const { Auth } = require('./core/auth.cjs');
const { DiscordPresence, syncPresence } = require('./core/discord.cjs');
const { Updates } = require('./core/updates.cjs');
const { Content } = require('./core/content.cjs');
const { Servers } = require('./core/servers.cjs');
const { Skins } = require('./core/skins.cjs');
const { Screenshots } = require('./core/screenshots.cjs');
const { Skins: PlayerSkin } = require('./core/player-skin.cjs');
const { ClientMod } = require('./core/client-mod.cjs');
const { translateMessage } = require('./core/localization.cjs');
const { createBridge } = require('./ipc/bridge.cjs');
const registerAll = require('./ipc/index.cjs');

protocol.registerSchemesAsPrivileged([{ scheme: 'carrot', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setName('CarrotClientLauncher');
app.setAppUserModelId('de.carrotclient.launcher');
if (process.env.CARROT_DATA_DIR) {
  const directory = path.resolve(process.env.CARROT_DATA_DIR);
  require('node:fs').mkdirSync(directory, { recursive: true });
  app.setPath('userData', directory);
}

let window;
const services = {};
const updateInteractions = new Set();
const tr = value => translateMessage(value, services.store?.data.settings.language);
const updatePresence = () => syncPresence(services.presence, services.engine, services.store, process.env.CARROT_DISABLE_DISCORD === '1');
const emit = (event, value) => {
  if (event === 'status') updatePresence();
  if (window && !window.isDestroyed()) window.webContents.send('carrot:' + event, value);
};

function createWindow() {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workAreaSize;
  const width = Math.min(1440, area.width), height = Math.min(940, area.height);
  window = new BrowserWindow({
    width, height,
    minWidth: Math.min(960, width), minHeight: Math.min(640, height),
    center: true, frame: false, backgroundColor: '#101511',
    title: 'CarrotClientLauncher',
    icon: nativeImage.createFromPath(path.join(__dirname, '../assets/icon.ico')),
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  const resetInteractions = () => { updateInteractions.clear(); services.updates?.markActivity(); };
  window.webContents.on('did-start-loading', resetInteractions);
  window.webContents.on('render-process-gone', resetInteractions);
  window.once('ready-to-show', () => {
    window.show();
    if (process.env.CARROT_SMOKE_TEST) setTimeout(() => app.quit(), 3000);
  });
  if (process.env.CARROT_DEV_URL) window.loadURL(process.env.CARROT_DEV_URL);
  else window.loadURL('carrot://app/index.html');
}

function serveApp() {
  const dist = path.resolve(__dirname, '../dist');
  protocol.handle('carrot', request => {
    const url = new URL(request.url);
    const file = path.resolve(dist, '.' + decodeURIComponent(url.pathname));
    if (url.hostname !== 'app' || !file.startsWith(dist + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).href);
  });
}

async function startServices() {
  const store = services.store = await new Store(process.env.CARROT_DATA_DIR || path.join(app.getPath('appData'), 'CarrotClientLauncher')).init();
  services.presence = new DiscordPresence();
  const engine = services.engine = new Engine(store, emit);
  services.content = new Content(store, engine, emit);
  services.servers = new Servers(store);
  services.skins = new Skins(store);
  services.screenshots = new Screenshots(store, { image: nativeImage });
  services.playerSkin = new PlayerSkin({ root: store.root });
  services.clientMod = new ClientMod({
    store, content: services.content,
    bundleDirs: [path.join(process.resourcesPath || '', 'client-mods'), path.join(__dirname, '..', 'client-mod', 'dist')]
  });
  engine.beforeLaunch = (_id, directory) => services.servers.syncInstance(directory);
  // Bring the launcher back when the game ends, so a crash message is not hidden in a minimized window.
  engine.afterExit = (_id, code) => {
    if (!window || window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    if (code) { window.show(); window.focus(); window.flashFrame(true); }
  };
  const auth = services.auth = new Auth(store, emit);
  await auth.init();

  const bridge = createBridge({ window: () => window, updates: () => services.updates, tr });
  const portable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
  const updateEnabled = app.isPackaged && process.platform === 'win32' && !portable && process.env.CARROT_DISABLE_UPDATES !== '1';
  services.updates = new Updates({
    client: updateEnabled ? require('electron-updater').autoUpdater : null,
    version: app.getVersion(),
    emit,
    enabled: updateEnabled,
    disabledReason: portable ? 'portable' : null,
    canInstall: () => !bridge.busy() && !updateInteractions.size && !auth.pending && !auth.refreshing
      && !engine.running.size && !engine.starting.size && !engine.busy && !engine.queue.length,
    beforeApply: () => Promise.allSettled([store.pending, auth.writes])
  });
  updatePresence();
  registerAll(bridge, {
    app, emit, tr, updatePresence, updateInteractions,
    window: () => window,
    updates: () => services.updates,
    store, engine, auth,
    content: services.content,
    servers: services.servers,
    skins: services.skins,
    screenshots: services.screenshots,
    playerSkin: services.playerSkin,
    clientMod: services.clientMod
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.whenReady().then(async () => {
    serveApp();
    session.defaultSession.setPermissionRequestHandler((_, __, callback) => callback(false));
    await startServices();
    createWindow();
    services.updates.start();
  }).catch(error => {
    dialog.showErrorBox('CarrotClientLauncher', tr(error.message));
    app.quit();
  });
  app.on('before-quit', () => {
    services.presence?.stop();
    services.updates?.stop();
  });
  app.on('window-all-closed', () => {
    services.auth?.cancel();
    services.engine?.cancel();
    app.quit();
  });
}
