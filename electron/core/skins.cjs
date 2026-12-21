// Skins and capes of the Microsoft account, plus a small local skin library.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const PROFILE = 'https://api.minecraftservices.com/minecraft/profile';
const MAX_SKIN = 256 * 1024;
const VARIANTS = ['classic', 'slim'];

// Reads width and height from a PNG header; Minecraft accepts 64x64 and legacy 64x32 skins.
function skinSize(buffer) {
  const signature = '89504e470d0a1a0a';
  if (buffer.length < 24 || buffer.subarray(0, 8).toString('hex') !== signature || buffer.toString('ascii', 12, 16) !== 'IHDR') throw new Error('Bitte eine PNG-Datei auswählen.');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}
function checkSkin(buffer) {
  if (buffer.length > MAX_SKIN) throw new Error('Die Skin-Datei ist zu groß.');
  const { width, height } = skinSize(buffer);
  if (width !== 64 || (height !== 64 && height !== 32)) throw new Error('Ein Skin muss 64×64 oder 64×32 Pixel groß sein.');
  return buffer;
}
const variantOf = value => VARIANTS.includes(value) ? value : 'classic';
const dataUrl = buffer => 'data:image/png;base64,' + buffer.toString('base64');

class Skins {
  constructor(store, { fetch: fetcher = globalThis.fetch } = {}) {
    this.store = store; this.fetch = fetcher;
    this.root = path.join(store.root, 'skins', 'library');
    this.index = path.join(this.root, 'library.json');
  }
  async request(session, method, url, body, headers = {}) {
    if (!session || session.type === 'offline' || !session.accessToken) throw new Error('Skins lassen sich nur mit einem Microsoft-Konto ändern.');
    const response = await this.fetch(url, { method, body, headers: { Authorization: 'Bearer ' + session.accessToken, ...headers }, signal: AbortSignal.timeout(30000) });
    const text = await response.text();
    if (response.status === 401) throw new Error('Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.');
    if (response.status === 429) throw new Error('Zu viele Skin-Änderungen. Bitte warte kurz und versuche es erneut.');
    if (!response.ok) throw new Error(`Minecraft hat die Skin-Änderung abgelehnt (HTTP ${response.status}).`);
    return text ? JSON.parse(text) : null;
  }
  async texture(url) {
    const parsed = new URL(url);
    if (parsed.hostname !== 'textures.minecraft.net' || !/^\/texture\/[a-f0-9]{16,128}$/i.test(parsed.pathname)) throw new Error('Diese Texturadresse ist nicht zugelassen.');
    const response = await this.fetch('https://textures.minecraft.net' + parsed.pathname, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error('Die Textur konnte nicht geladen werden.');
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_SKIN) throw new Error('Die Textur ist zu groß.');
    skinSize(buffer);
    return dataUrl(buffer);
  }
  publicProfile(profile, textures = {}) {
    const skin = (profile.skins || []).find(s => s.state === 'ACTIVE') || null;
    return {
      name: profile.name,
      skin: skin ? { variant: variantOf(String(skin.variant || '').toLowerCase()), texture: textures[skin.url] || null } : null,
      capes: (profile.capes || []).map(c => ({ id: c.id, alias: String(c.alias || 'Cape'), active: c.state === 'ACTIVE', texture: textures[c.url] || null }))
    };
  }
  async profile(session) {
    const profile = await this.request(session, 'GET', PROFILE);
    const urls = [...(profile.skins || []).filter(s => s.state === 'ACTIVE'), ...(profile.capes || [])].map(item => item.url);
    const textures = {};
    await Promise.all(urls.map(async url => { try { textures[url] = await this.texture(url); } catch {} }));
    return this.publicProfile(profile, textures);
  }
  async upload(session, buffer, variant) {
    checkSkin(buffer);
    const form = new FormData();
    form.append('variant', variantOf(variant));
    form.append('file', new Blob([buffer], { type: 'image/png' }), 'skin.png');
    await this.request(session, 'POST', PROFILE + '/skins', form);
    return this.profile(session);
  }
  async reset(session) { await this.request(session, 'DELETE', PROFILE + '/skins/active'); return this.profile(session); }
  async cape(session, capeId) {
    if (capeId) {
      if (typeof capeId !== 'string' || !/^[a-f0-9-]{32,36}$/i.test(capeId)) throw new Error('Unbekanntes Cape.');
      await this.request(session, 'PUT', PROFILE + '/capes/active', JSON.stringify({ capeId }), { 'Content-Type': 'application/json' });
    } else await this.request(session, 'DELETE', PROFILE + '/capes/active');
    return this.profile(session);
  }

  // Local library ---------------------------------------------------------
  async entries() {
    try {
      const list = JSON.parse(await fs.readFile(this.index, 'utf8'));
      return Array.isArray(list) ? list.filter(e => /^[a-f0-9-]{36}$/.test(e.id)) : [];
    } catch { return []; }
  }
  async writeEntries(list) {
    await fs.mkdir(this.root, { recursive: true });
    await fs.writeFile(this.index + '.tmp', JSON.stringify(list, null, 2));
    await fs.rename(this.index + '.tmp', this.index);
  }
  async library() {
    const list = await this.entries(), result = [];
    for (const entry of list) {
      try { result.push({ ...entry, texture: dataUrl(await fs.readFile(path.join(this.root, entry.id + '.png'))) }); } catch {}
    }
    return result;
  }
  async addFile(file, name) {
    const buffer = checkSkin(await fs.readFile(file));
    const entry = { id: crypto.randomUUID(), name: String(name || path.basename(file, path.extname(file))).trim().slice(0, 32) || 'Skin', variant: 'classic', addedAt: Date.now() };
    await fs.mkdir(this.root, { recursive: true });
    await fs.writeFile(path.join(this.root, entry.id + '.png'), buffer);
    await this.writeEntries([entry, ...await this.entries()].slice(0, 60));
    return { ...entry, texture: dataUrl(buffer) };
  }
  async updateEntry(id, value) {
    const list = await this.entries(), entry = list.find(e => e.id === id);
    if (!entry) throw new Error('Dieser Skin wurde nicht gefunden.');
    if (typeof value.name === 'string' && value.name.trim()) entry.name = value.name.trim().slice(0, 32);
    if (value.variant) entry.variant = variantOf(value.variant);
    await this.writeEntries(list);
    return entry;
  }
  async removeEntry(id) {
    const list = await this.entries();
    if (!list.some(e => e.id === id)) throw new Error('Dieser Skin wurde nicht gefunden.');
    await this.writeEntries(list.filter(e => e.id !== id));
    await fs.rm(path.join(this.root, id + '.png'), { force: true });
  }
  async entryBuffer(id) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('Dieser Skin wurde nicht gefunden.');
    const entry = (await this.entries()).find(e => e.id === id);
    if (!entry) throw new Error('Dieser Skin wurde nicht gefunden.');
    return { entry, buffer: checkSkin(await fs.readFile(path.join(this.root, id + '.png'))) };
  }
  async apply(session, id) {
    const { entry, buffer } = await this.entryBuffer(id);
    return this.upload(session, buffer, entry.variant);
  }
}

module.exports = { Skins, checkSkin, skinSize, variantOf };
