const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os'), net = require('node:net');
const nbt = require('../electron/core/nbt.cjs');
const { Store } = require('../electron/core/store.cjs');
const { Servers } = require('../electron/core/servers.cjs');
const { ping, parseAddress, varInt, readVarInt, plainText } = require('../electron/core/serverping.cjs');
const { checkSkin, variantOf } = require('../electron/core/skins.cjs');
const { Screenshots } = require('../electron/core/screenshots.cjs');

async function tempRoot(context, prefix) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  context.after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 5 }));
  return root;
}

test('NBT values survive a round trip with their original tag types', () => {
  const root = { name: '', value: {
    servers: { type: nbt.TAG.list, value: { itemType: nbt.TAG.compound, items: [{ name: { type: nbt.TAG.string, value: 'Lobby ✓' }, ip: { type: nbt.TAG.string, value: 'play.example.net' }, hidden: { type: nbt.TAG.byte, value: 0 } }] } },
    big: { type: nbt.TAG.long, value: 9007199254740993n }, ints: { type: nbt.TAG.intArray, value: [1, -2, 3] }, empty: { type: nbt.TAG.list, value: { itemType: nbt.TAG.end, items: [] } }
  } };
  const parsed = nbt.parse(nbt.serialize(root));
  assert.deepEqual(parsed, root);
  assert.throws(() => nbt.parse(Buffer.from([10, 0, 0, 8])), /beschädigt/);
});

test('saved servers are validated, persisted and merged into servers.dat without touching existing entries', async context => {
  const root = await tempRoot(context, 'carrot-servers-');
  const store = await new Store(root).init(), servers = new Servers(store);
  const lobby = await servers.add({ name: 'Lobby', address: 'play.example.net' });
  await servers.add({ name: '', address: 'mc.example.org:25570' });
  await assert.rejects(servers.add({ name: 'Dup', address: 'PLAY.example.net' }), /bereits/);
  await assert.rejects(servers.add({ name: 'Bad', address: 'bad host!' }), /ungültige/);
  await assert.rejects(servers.add({ name: 'Port', address: 'x.net:70000' }), /Port/);
  assert.equal((await new Store(root).init()).data.servers.length, 2);
  await servers.move(lobby.id, 1);
  assert.equal(servers.list()[1].id, lobby.id);

  const instance = await store.create({ name: 'Survival', version: '1.21.1', loader: 'vanilla' }), dir = store.directory(instance.id);
  const own = { name: '', value: { servers: { type: nbt.TAG.list, value: { itemType: nbt.TAG.compound, items: [{ name: { type: nbt.TAG.string, value: 'Mine' }, ip: { type: nbt.TAG.string, value: 'play.example.net' }, icon: { type: nbt.TAG.string, value: 'abc' } }] } } } };
  await fs.writeFile(path.join(dir, 'servers.dat'), nbt.serialize(own));
  assert.equal(await servers.syncInstance(dir), true);
  const items = nbt.parse(await fs.readFile(path.join(dir, 'servers.dat'))).value.servers.value.items;
  assert.deepEqual(items.map(i => i.ip.value), ['play.example.net', 'mc.example.org:25570']);
  assert.equal(items[0].name.value, 'Mine'); assert.equal(items[0].icon.value, 'abc');
  assert.equal(await servers.syncInstance(dir), false);
  await fs.writeFile(path.join(dir, 'servers.dat'), 'not nbt');
  assert.equal(await servers.syncInstance(dir), false);
  assert.equal(await fs.readFile(path.join(dir, 'servers.dat'), 'utf8'), 'not nbt');
});

test('server status ping reads MOTD, players and latency from a local server', async context => {
  assert.deepEqual(parseAddress('Example.net:25566'), { host: 'example.net', port: 25566 });
  assert.deepEqual(parseAddress('[::1]:25565'), { host: '::1', port: 25565 });
  assert.equal(readVarInt(varInt(300), 0).value, 300);
  assert.equal(plainText({ text: '§aHello ', extra: [{ text: 'World' }] }), 'Hello World');
  const server = net.createServer(socket => {
    let buffer = Buffer.alloc(0), answered = false;
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        const length = readVarInt(buffer, 0);
        if (!length || buffer.length < length.size + length.value) return;
        const body = buffer.subarray(length.size, length.size + length.value); buffer = buffer.subarray(length.size + length.value);
        const id = readVarInt(body, 0).value;
        if (id === 0 && body.length === 1 && !answered) {
          answered = true;
          const json = Buffer.from(JSON.stringify({ version: { name: '1.21.1', protocol: 767 }, players: { online: 3, max: 20 }, description: { text: 'Carrot ', extra: ['Test'] } }));
          const payload = Buffer.concat([varInt(0), varInt(json.length), json]);
          socket.write(Buffer.concat([varInt(payload.length), payload]));
        } else if (id === 1) socket.write(Buffer.concat([varInt(body.length), body]));
      }
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  context.after(() => server.close());
  const status = await ping('127.0.0.1:' + server.address().port, { timeout: 3000 });
  assert.equal(status.online, true); assert.equal(status.motd, 'Carrot Test'); assert.deepEqual(status.players, { online: 3, max: 20 }); assert.equal(status.version, '1.21.1');
  assert(Number.isInteger(status.latency));
  await assert.rejects(ping('127.0.0.1:1', { timeout: 1500 }), /nicht erreichbar|antwortet nicht/);
});

test('skins must be small 64x64 or 64x32 PNGs and screenshot names cannot leave their folder', async context => {
  const png = (w, h) => { const b = Buffer.alloc(33); Buffer.from('89504e470d0a1a0a', 'hex').copy(b); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
  assert.equal(checkSkin(png(64, 64)).length, 33); checkSkin(png(64, 32));
  assert.throws(() => checkSkin(png(128, 128)), /64×64/); assert.throws(() => checkSkin(Buffer.from('nope')), /PNG/);
  assert.equal(variantOf('slim'), 'slim'); assert.equal(variantOf('wide'), 'classic');
  const root = await tempRoot(context, 'carrot-shots-');
  const store = await new Store(root).init(), instance = await store.create({ name: 'Bilder', version: '1.21.1', loader: 'vanilla' });
  const shots = new Screenshots(store);
  await fs.mkdir(shots.folder(instance.id), { recursive: true });
  await fs.writeFile(path.join(shots.folder(instance.id), '2026-12-20_18.00.00.png'), png(64, 64));
  await fs.writeFile(path.join(shots.folder(instance.id), 'notes.txt'), 'x');
  const list = await shots.list();
  assert.deepEqual(list.map(s => [s.name, s.instanceName]), [['2026-12-20_18.00.00.png', 'Bilder']]);
  assert.throws(() => shots.file(instance.id, '../launcher.png'), /Ungültiger/);
  assert.throws(() => shots.file(instance.id, 'a.exe'), /Ungültiger/);
});

test('joining a server uses quick play on modern versions, --server on older ones, and counts launches', async context => {
  const { Engine } = require('../electron/core/engine.cjs'), { offlineSession } = require('../electron/core/auth.cjs'), { EventEmitter } = require('node:events'), { PassThrough } = require('node:stream');
  const root = await tempRoot(context, 'carrot-quickplay-'), store = await new Store(root).init();
  const run = async (version, game) => {
    const i = await store.create({ name: 'Join ' + version, version, loader: 'vanilla' }); i.installed = true;
    const profile = { id: version, type: 'release', mainClass: 'net.minecraft.client.main.Main', assetIndex: { id: 'test' }, libraries: [], arguments: { game, jvm: [] } };
    await fs.writeFile(path.join(store.directory(i.id), 'profile.json'), JSON.stringify({ profile, java: 'unused', baseVersion: version }));
    let captured, child, synced = 0;
    const engine = new Engine(store, () => {}, { spawnProcess: (_java, args) => { captured = args; child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); setImmediate(() => child.emit('spawn')); return child; } });
    engine.beforeLaunch = async () => { synced++; };
    await engine.launch(i.id, offlineSession('CarrotTest'), { server: 'play.example.net' });
    child.emit('exit', 0); await new Promise(resolve => setImmediate(resolve)); await store.pending;
    return { captured, synced, launches: i.launches };
  };
  const modern = await run('1.21.1', ['--username', '${auth_player_name}', { rules: [{ action: 'allow', features: { is_quick_play_multiplayer: true } }], value: ['--quickPlayMultiplayer', '${quickPlayMultiplayer}'] }, { rules: [{ action: 'allow', features: { is_quick_play_singleplayer: true } }], value: ['--quickPlaySingleplayer', '${quickPlaySingleplayer}'] }]);
  assert.deepEqual(modern.captured.slice(modern.captured.indexOf('--quickPlayMultiplayer'), modern.captured.indexOf('--quickPlayMultiplayer') + 2), ['--quickPlayMultiplayer', 'play.example.net:25565']);
  assert(!modern.captured.includes('--quickPlaySingleplayer')); assert(!modern.captured.includes('--server'));
  assert.equal(modern.synced, 1); assert.equal(modern.launches, 1);
  const legacy = await run('1.16.5', ['--username', '${auth_player_name}']);
  assert.deepEqual(legacy.captured.slice(-4), ['--server', 'play.example.net', '--port', '25565']);
});
