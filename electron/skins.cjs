'use strict';
// Loads the Minecraft skin shown on the play page.
// Signed-in Microsoft accounts get their own skin from Mojang's session server.
// Everyone else gets the default Steve skin, read from a downloaded Minecraft client jar
// (or, if no version is installed yet, from Mojang's MHF_Steve profile). Nothing from Mojang is bundled.
const fs = require('node:fs/promises');
const path = require('node:path');
const AdmZip = require('adm-zip');

const SESSION = 'https://sessionserver.mojang.com/session/minecraft/profile/';
const LOOKUP = 'https://api.mojang.com/users/profiles/minecraft/';
const STEVE_ENTRIES = ['assets/minecraft/textures/entity/player/wide/steve.png', 'assets/minecraft/textures/entity/steve.png'];
const MAX_BYTES = 256 * 1024;
const FRESH_MS = 30 * 60 * 1000;

/** Returns { width, height } for a valid PNG skin (64x64 or legacy 64x32), otherwise null. */
function skinSize(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24 || buffer.length > MAX_BYTES) return null;
  if (buffer.readUInt32BE(0) !== 0x89504e47 || buffer.toString('ascii', 12, 16) !== 'IHDR') return null;
  const width = buffer.readUInt32BE(16), height = buffer.readUInt32BE(20);
  return width === 64 && (height === 64 || height === 32) ? { width, height } : null;
}

const dataUrl = buffer => 'data:image/png;base64,' + buffer.toString('base64');

class Skins {
  constructor({ root, fetch, now } = {}) {
    this.root = root;
    this.dir = path.join(root, 'skins');
    this.fetch = fetch || ((...args) => global.fetch(...args));
    this.now = now || Date.now;
    this.steve = null;
  }

  async json(url) {
    const response = await this.fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }

  async png(url) {
    const response = await this.fetch(url.replace(/^http:/, 'https:'), { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!skinSize(buffer)) throw new Error('Ungültiger Skin.');
    return buffer;
  }

  /** Reads the skin texture URL and model of a profile from the session server. */
  async textures(id) {
    const profile = await this.json(SESSION + id);
    const property = (profile.properties || []).find(item => item.name === 'textures');
    if (!property) throw new Error('Kein Skin gefunden.');
    const skin = JSON.parse(Buffer.from(property.value, 'base64').toString('utf8')).textures?.SKIN;
    if (!skin?.url || !/^https?:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]+$/i.test(skin.url)) throw new Error('Kein Skin gefunden.');
    return { url: skin.url, slim: skin.metadata?.model === 'slim' };
  }

  async readCache(name) {
    try {
      const [buffer, meta] = await Promise.all([fs.readFile(path.join(this.dir, name + '.png')), fs.readFile(path.join(this.dir, name + '.json'), 'utf8').then(JSON.parse)]);
      return skinSize(buffer) ? { buffer, ...meta } : null;
    } catch { return null; }
  }

  async writeCache(name, buffer, meta) {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(path.join(this.dir, name + '.png'), buffer);
    await fs.writeFile(path.join(this.dir, name + '.json'), JSON.stringify({ ...meta, saved: this.now() }));
  }

  /** The skin of a signed-in Microsoft account, refreshed every 30 minutes, cached for offline use. */
  async account(id) {
    if (!/^[a-f0-9]{32}$/i.test(id || '')) return null;
    const cached = await this.readCache(id);
    if (cached && this.now() - (cached.saved || 0) < FRESH_MS) return cached;
    try {
      const { url, slim } = await this.textures(id);
      const buffer = await this.png(url);
      await this.writeCache(id, buffer, { slim });
      return { buffer, slim };
    } catch { return cached; }
  }

  async fromClientJar() {
    let versions = [];
    try { versions = await fs.readdir(path.join(this.root, 'versions')); } catch { return null; }
    for (const version of versions.sort().reverse()) {
      try {
        const zip = new AdmZip(path.join(this.root, 'versions', version, version + '.jar'));
        for (const entry of STEVE_ENTRIES) {
          const buffer = zip.getEntry(entry)?.getData();
          if (skinSize(buffer)) return buffer;
        }
      } catch {}
    }
    return null;
  }

  /** Minecraft's default Steve skin. */
  async defaultSkin() {
    if (this.steve) return this.steve;
    const cached = await this.readCache('steve');
    if (cached) return (this.steve = cached);
    let buffer = await this.fromClientJar();
    if (!buffer) {
      try {
        const { id } = await this.json(LOOKUP + 'MHF_Steve');
        buffer = await this.png((await this.textures(id)).url);
      } catch { return null; }
    }
    await this.writeCache('steve', buffer, { slim: false }).catch(() => {});
    return (this.steve = { buffer, slim: false });
  }

  /** Skin for the play page: { image, slim, own } or { image: null } when nothing can be loaded. */
  async forAccount(account) {
    const own = account && account.type !== 'offline' ? await this.account(account.id) : null;
    const skin = own || await this.defaultSkin();
    return skin ? { image: dataUrl(skin.buffer), slim: !!skin.slim, own: !!own } : { image: null, slim: false, own: false };
  }
}

module.exports = { Skins, skinSize };
