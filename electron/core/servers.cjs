// Saved multiplayer servers: kept in the launcher and copied into each instance's
// servers.dat before a start, so they also appear in Minecraft's multiplayer list.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const nbt = require('./nbt.cjs');
const { parseAddress } = require('./serverping.cjs');

const MAX_SERVERS = 50;

function sanitize(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(s => s && /^[a-f0-9-]{36}$/.test(s.id) && typeof s.name === 'string' && typeof s.address === 'string')
    .map(s => ({ id: s.id, name: s.name.slice(0, 40), address: s.address.slice(0, 255), addedAt: Number(s.addedAt) || Date.now() }))
    .slice(0, MAX_SERVERS);
}

function validate({ name, address }) {
  parseAddress(address);
  const cleanName = String(name || '').trim() || String(address).trim();
  if (cleanName.length > 40) throw new Error('Bitte gib einen Servernamen mit höchstens 40 Zeichen ein.');
  return { name: cleanName, address: String(address).trim() };
}

class Servers {
  constructor(store) { this.store = store; }
  list() { return this.store.data.servers || []; }
  async add(value) {
    const clean = validate(value), list = this.list();
    if (list.length >= MAX_SERVERS) throw new Error('Es können höchstens 50 Server gespeichert werden.');
    if (list.some(s => s.address.toLowerCase() === clean.address.toLowerCase())) throw new Error('Dieser Server ist bereits gespeichert.');
    const server = { id: crypto.randomUUID(), ...clean, addedAt: Date.now() };
    this.store.data.servers = [...list, server];
    await this.store.save();
    return server;
  }
  async update(id, value) {
    const server = this.get(id), clean = validate({ name: value.name ?? server.name, address: value.address ?? server.address });
    if (this.list().some(s => s.id !== id && s.address.toLowerCase() === clean.address.toLowerCase())) throw new Error('Dieser Server ist bereits gespeichert.');
    Object.assign(server, clean);
    await this.store.save();
    return server;
  }
  async remove(id) {
    this.get(id);
    this.store.data.servers = this.list().filter(s => s.id !== id);
    await this.store.save();
  }
  async move(id, offset) {
    const list = [...this.list()], index = list.findIndex(s => s.id === id), target = index + Math.sign(offset);
    if (index < 0) throw new Error('Dieser Server wurde nicht gefunden.');
    if (target < 0 || target >= list.length) return list;
    [list[index], list[target]] = [list[target], list[index]];
    this.store.data.servers = list;
    await this.store.save();
    return list;
  }
  get(id) {
    const server = this.list().find(s => s.id === id);
    if (!server) throw new Error('Dieser Server wurde nicht gefunden.');
    return server;
  }
  // Adds launcher servers that the instance does not know yet; never removes or reorders the player's own entries.
  async syncInstance(directory) {
    const servers = this.list();
    if (!servers.length) return false;
    const file = path.join(directory, 'servers.dat');
    let root;
    try { root = nbt.parse(await fs.readFile(file)); }
    catch (error) {
      if (error.code !== 'ENOENT') return false; // unreadable file: leave it alone
      root = { name: '', value: {} };
    }
    const entry = root.value.servers;
    if (entry && entry.type !== nbt.TAG.list) return false;
    const list = entry?.value || { itemType: nbt.TAG.compound, items: [] };
    if (list.items.length && list.itemType !== nbt.TAG.compound) return false;
    list.itemType = nbt.TAG.compound;
    const known = new Set(list.items.map(item => String(item.ip?.value || '').toLowerCase()));
    let changed = false;
    for (const server of servers) {
      if (known.has(server.address.toLowerCase())) continue;
      list.items.push({ name: { type: nbt.TAG.string, value: server.name }, ip: { type: nbt.TAG.string, value: server.address } });
      changed = true;
    }
    if (!changed) return false;
    root.value.servers = { type: nbt.TAG.list, value: list };
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(file + '.tmp', nbt.serialize(root));
    await fs.rename(file + '.tmp', file);
    return true;
  }
}

module.exports = { Servers, sanitize, validate };
