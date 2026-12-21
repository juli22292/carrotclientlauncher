// Opens the built launcher with sample data and visits every page of the navigation.
// Usage: npm run build && node scripts/shell-smoke.cjs [screenshot-folder]
const { _electron: electron } = require('@playwright/test');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os'), net = require('node:net'), assert = require('node:assert/strict');
const { Store } = require('../electron/core/store.cjs');
const { varInt, readVarInt } = require('../electron/core/serverping.cjs');

function statusServer() {
  return net.createServer(socket => {
    let buffer = Buffer.alloc(0);
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        const length = readVarInt(buffer, 0);
        if (!length || buffer.length < length.size + length.value) return;
        const body = buffer.subarray(length.size, length.size + length.value); buffer = buffer.subarray(length.size + length.value);
        const id = readVarInt(body, 0).value;
        if (id === 0 && body.length === 1) {
          const json = Buffer.from(JSON.stringify({ version: { name: 'Paper 1.21.1', protocol: 767 }, players: { online: 7, max: 50 }, description: 'Carrot Testserver' }));
          const payload = Buffer.concat([varInt(0), varInt(json.length), json]);
          socket.write(Buffer.concat([varInt(payload.length), payload]));
        } else if (id === 1) socket.write(Buffer.concat([varInt(body.length), body]));
      }
    });
  });
}

async function main() {
  const shots = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'carrot-shell-smoke'));
  await fs.mkdir(shots, { recursive: true });
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'carrot-shell-ui-'));
  const server = statusServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const store = await new Store(root).init();
  const survival = await store.create({ name: 'Survival mit Freunden', version: '1.21.1', loader: 'fabric', loaderVersion: '0.16.10' });
  await store.create({ name: 'Vanilla', version: '1.21.1', loader: 'vanilla' });
  survival.playtime = 5 * 3600 + 1200; survival.launches = 12; survival.lastPlayed = Date.now() - 3600000;
  store.data.servers = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Lokaler Testserver', address: '127.0.0.1:' + server.address().port, addedAt: Date.now() },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Nicht erreichbar', address: '127.0.0.1:1', addedAt: Date.now() }];
  await store.save();
  const shotDir = path.join(store.directory(survival.id), 'screenshots');
  await fs.mkdir(shotDir, { recursive: true });
  await fs.copyFile(path.join(__dirname, '../public/home-landscape.png'), path.join(shotDir, '2026-12-20_18.00.00.png'));
  await fs.copyFile(path.join(__dirname, '../public/instance-landscape.png'), path.join(shotDir, '2026-12-19_12.30.00.png'));

  const errors = [];
  const app = await electron.launch({ args: ['.'], env: { ...process.env, CARROT_DATA_DIR: root, CARROT_DISABLE_DISCORD: '1', CARROT_DISABLE_UPDATES: '1' } });
  try {
    const page = await app.firstWindow();
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
    await page.waitForSelector('.side');
    await page.evaluate(() => window.carrot.useOffline('CarrotTester'));
    await page.waitForFunction(() => document.querySelector('.side-account strong')?.textContent === 'CarrotTester');
    await page.waitForSelector('.quick-server small svg', { timeout: 10000 });
    await page.screenshot({ path: path.join(shots, '01-home.png') });
    const visit = async (label, file, ready) => {
      await page.click(`.side-item[title="${label}"]`);
      if (ready) await page.waitForSelector(ready, { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(shots, file) });
    };
    await visit('Instanzen', '02-instances.png', '.instance-card');
    await visit('Mods', '03-mods.png');
    await visit('Skins', '04-skins.png', '.skin-stage canvas');
    await visit('Server', '05-servers.png', '.server-online');
    assert.match(await page.textContent('.server-list'), /Carrot Testserver/);
    await visit('Screenshots', '06-screenshots.png', '.shot img');
    await page.click('.shot');
    await page.waitForSelector('.lightbox img');
    await page.screenshot({ path: path.join(shots, '07-lightbox.png') });
    await page.keyboard.press('Escape');
    await visit('Downloads', '08-downloads.png');
    await visit('Einstellungen', '09-settings.png');
    await page.click('.side-item[title="Spielen"]');
    await page.click('.picker-button');
    await page.waitForSelector('.picker-menu');
    await page.screenshot({ path: path.join(shots, '10-picker.png') });
    await page.selectOption('.topbar-language', 'en');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('.launch-button span')?.textContent === 'PLAY');
    await page.screenshot({ path: path.join(shots, '11-home-en.png') });
    await page.setViewportSize({ width: 1000, height: 680 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shots, '12-compact.png') });
    const relevant = errors.filter(text => !/Autofill|DevTools/.test(text));
    assert.deepEqual(relevant, [], 'Console errors: ' + relevant.join('\n'));
    console.log('Shell smoke passed. Screenshots in ' + shots);
  } finally {
    await app.close();
    server.close();
    await fs.rm(root, { recursive: true, force: true, maxRetries: 5 });
  }
}
main().catch(error => { console.error(error); process.exit(1); });
