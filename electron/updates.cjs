const { unlink } = require('node:fs/promises');
const { SETUP_NAME, SignedUpdateProvider, verifyInstaller } = require('./update-feed.cjs');

const UPDATE_INTERVAL_MS = 60_000;
const UPDATE_SOURCE = { provider: 'custom', updateProvider: SignedUpdateProvider };
const CHECK_FAILED = 'Die Update-Prüfung ist fehlgeschlagen. Der Launcher versucht es automatisch erneut.';
const DOWNLOAD_FAILED = 'Das Update konnte nicht sicher heruntergeladen werden. Der Launcher versucht es automatisch erneut.';
const VERIFICATION_FAILED = 'Das heruntergeladene Update konnte nicht geprüft werden. Der Launcher lädt es erneut.';
const START_FAILED = 'Der Installer konnte nicht gestartet werden. Der Launcher versucht es automatisch erneut.';

class Updates {
  constructor({
    client, version, emit, enabled = true, disabledReason = null,
    canInstall = () => true, intervalMs = UPDATE_INTERVAL_MS, idleDelayMs = 1800,
    validateInstaller = verifyInstaller, beforeApply = async () => {}
  }) {
    this.client = client;
    this.emit = emit;
    this.canInstall = canInstall;
    this.intervalMs = intervalMs;
    this.idleDelayMs = idleDelayMs;
    this.validateInstaller = validateInstaller;
    this.beforeApply = beforeApply;
    this.timer = null;
    this.installTimer = null;
    this.checking = null;
    this.downloading = null;
    this.applying = null;
    this.ready = null;
    this.releaseFile = null;
    this.idleSince = null;
    this.activityRevision = 0;
    this.nextInstallAttempt = 0;
    this.stopped = false;
    this.value = {
      enabled, disabledReason, status: enabled ? 'idle' : 'disabled',
      currentVersion: version, version: null, progress: 0, transferred: 0, total: 0,
      lastChecked: null, error: ''
    };
    if (!enabled) return;

    // The launcher decides when a verified download can be applied safely.
    client.autoDownload = false;
    client.autoInstallOnAppQuit = false;
    client.autoRunAppAfterInstall = true;
    client.allowDowngrade = false;
    client.allowPrerelease = false;
    client.disableWebInstaller = true;
    client.disableDifferentialDownload = true;
    client.setFeedURL(UPDATE_SOURCE);
    client.on('download-progress', progress => {
      if (this.value.status !== 'downloading') return;
      this.change({
        progress: Math.max(0, Math.min(100, progress.percent || 0)),
        transferred: Math.min(this.value.total, progress.transferred || 0)
      });
    });
    client.on('error', () => {
      // Check and download failures are handled by their promises. Installer
      // launch failures can additionally arrive via an asynchronous event.
      if (this.value.status === 'installing') this.installerFailed();
    });
  }

  state() { return { ...this.value }; }

  change(value) {
    Object.assign(this.value, value);
    this.emit('update', this.state());
  }

  start() {
    if (!this.value.enabled || this.timer) return;
    this.stopped = false;
    const check = () => this.check().catch(() => {});
    check();
    this.timer = setInterval(check, this.intervalMs);
    this.installTimer = setInterval(() => this.applyWhenIdle().catch(() => {}), Math.min(1000, this.intervalMs));
    this.timer.unref();
    this.installTimer.unref();
  }

  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    clearInterval(this.installTimer);
    this.timer = null;
    this.installTimer = null;
  }

  markActivity() {
    this.idleSince = null;
    this.activityRevision++;
  }

  async check() {
    if (!this.value.enabled || this.stopped || this.value.status === 'installing') return this.state();
    if (this.checking) return this.checking;
    if (this.downloading) return this.downloading;
    if (this.ready) return this.applyWhenIdle();

    const operation = this.findAndDownload();
    this.checking = operation;
    try {
      return await operation;
    } finally {
      if (this.checking === operation) this.checking = null;
    }
  }

  async findAndDownload() {
    this.releaseFile = null;
    this.change({ status: 'checking', version: null, progress: 0, transferred: 0, total: 0, error: '' });
    let result;
    try {
      result = await this.client.checkForUpdates();
      if (!result || this.stopped) return this.state();
      if (!result.isUpdateAvailable) {
        this.change({ status: 'current', lastChecked: Date.now() });
        return this.state();
      }
      const installer = result.updateInfo?.files?.[0];
      if (!installer || installer.url !== SETUP_NAME) throw new Error('Invalid signed update result');
      this.releaseFile = installer;
      this.change({
        status: 'available', version: result.updateInfo.version,
        total: installer.size, lastChecked: Date.now()
      });
    } catch {
      this.change({ status: 'error', lastChecked: Date.now(), error: CHECK_FAILED });
      return this.state();
    }

    await this.download();
    return this.applyWhenIdle();
  }

  async download() {
    if (!this.value.enabled) throw new Error('Updates sind in diesem Test- oder Entwicklungsmodus deaktiviert.');
    if (this.downloading) return this.downloading;
    if (this.ready || this.stopped) return this.state();
    if (!this.releaseFile) throw new Error('Prüfe zuerst, ob eine neue Version verfügbar ist.');

    const installer = this.releaseFile;
    const operation = this.downloadInstaller(installer);
    this.downloading = operation;
    try {
      return await operation;
    } finally {
      if (this.downloading === operation) this.downloading = null;
    }
  }

  async downloadInstaller(installer) {
    this.change({ status: 'downloading', progress: 0, transferred: 0, error: '' });
    try {
      const [file] = await this.client.downloadUpdate();
      if (!file) throw new Error('Missing downloaded installer');
      if (this.stopped) return this.state();
      this.ready = { file, installer };
      this.markActivity();
      this.change({ status: 'downloaded', progress: 100, transferred: installer.size, error: '' });
    } catch {
      this.change({ status: 'error', error: DOWNLOAD_FAILED });
    }
    return this.state();
  }

  async applyWhenIdle() {
    if (!this.ready || this.stopped || this.value.status !== 'downloaded') return this.state();
    if (!this.canInstall()) {
      this.markActivity();
      return this.state();
    }
    const now = Date.now();
    this.idleSince ??= now;
    if (now < this.nextInstallAttempt || now - this.idleSince < this.idleDelayMs) return this.state();
    return this.install(false);
  }

  async install(manual = true) {
    if (this.applying) return this.applying;
    if (!this.value.enabled || !this.ready || this.value.status !== 'downloaded' || this.stopped) {
      if (manual) throw new Error('Lade das Update zuerst vollständig herunter.');
      return this.state();
    }
    if (!this.canInstall()) {
      if (manual) throw new Error('Beende zuerst Minecraft und laufende Downloads, bevor du das Launcher-Update installierst.');
      return this.state();
    }

    const operation = this.applyVerifiedInstaller(this.ready);
    this.applying = operation;
    try {
      return await operation;
    } finally {
      if (this.applying === operation) this.applying = null;
    }
  }

  async applyVerifiedInstaller(ready) {
    const activityRevision = this.activityRevision;
    try {
      // The update library verifies the download. Recheck the exact size and
      // hash here too, because a staged update may have waited in the cache.
      await this.validateInstaller(ready.file, ready.installer);
    } catch {
      this.ready = null;
      this.releaseFile = null;
      await unlink(ready.file).catch(() => {});
      this.change({ status: 'error', error: VERIFICATION_FAILED });
      return this.state();
    }
    await this.beforeApply();
    if (this.stopped || !this.canInstall() || this.activityRevision !== activityRevision
        || this.value.status !== 'downloaded') {
      this.markActivity();
      return this.state();
    }

    this.change({ status: 'installing', error: '' });
    try {
      this.client.quitAndInstall(true, true);
    } catch {
      this.installerFailed();
    }
    return this.state();
  }

  installerFailed() {
    this.nextInstallAttempt = Date.now() + this.intervalMs;
    this.change({ status: 'downloaded', error: START_FAILED });
  }
}

module.exports = { Updates, UPDATE_INTERVAL_MS, UPDATE_SOURCE };
