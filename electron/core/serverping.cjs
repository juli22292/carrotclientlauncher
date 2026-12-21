// Java-edition "Server List Ping": asks a server for its status (MOTD, players, version)
// and measures the round trip, the same way the multiplayer screen does.
const net = require('node:net');
const dns = require('node:dns').promises;

const DEFAULT_PORT = 25565;

function parseAddress(value) {
  const text = String(value || '').trim();
  if (!text || text.length > 255) throw new Error('Bitte gib eine Serveradresse ein.');
  let host = text, port = null;
  const bracket = text.match(/^\[([^\]]+)\](?::(\d+))?$/);
  if (bracket) { host = bracket[1]; port = bracket[2] ? Number(bracket[2]) : null; }
  else if ((text.match(/:/g) || []).length === 1) { const [h, p] = text.split(':'); host = h; port = Number(p); }
  if (port !== null && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new Error('Der Port der Serveradresse ist ungültig.');
  if (!/^[a-z0-9.\-_:]+$/i.test(host)) throw new Error('Die Serveradresse enthält ungültige Zeichen.');
  return { host: host.toLowerCase(), port };
}

async function resolveTarget(address, lookup = dns) {
  const { host, port } = parseAddress(address);
  if (port !== null || net.isIP(host)) return { host, port: port ?? DEFAULT_PORT };
  try {
    const [record] = await lookup.resolveSrv('_minecraft._tcp.' + host);
    if (record?.name) return { host: record.name, port: record.port || DEFAULT_PORT };
  } catch {}
  return { host, port: DEFAULT_PORT };
}

function varInt(value) {
  const bytes = [];
  let v = value >>> 0;
  do { let b = v & 0x7f; v >>>= 7; if (v) b |= 0x80; bytes.push(b); } while (v);
  return Buffer.from(bytes);
}
function readVarInt(buffer, offset) {
  let value = 0, shift = 0, position = offset;
  for (;;) {
    if (position >= buffer.length) return null;
    const b = buffer[position++];
    value |= (b & 0x7f) << shift;
    if (!(b & 0x80)) return { value, size: position - offset };
    shift += 7;
    if (shift > 35) throw new Error('Ungültige Serverantwort.');
  }
}
const packet = (id, ...fields) => { const body = Buffer.concat([varInt(id), ...fields]); return Buffer.concat([varInt(body.length), body]); };
const string = text => { const b = Buffer.from(text, 'utf8'); return Buffer.concat([varInt(b.length), b]); };
const u16 = value => { const b = Buffer.alloc(2); b.writeUInt16BE(value); return b; };

// Chat components may be strings, objects with "text"/"extra", or arrays.
function plainText(component) {
  if (component == null) return '';
  if (typeof component === 'string') return component.replace(/§./g, '');
  if (Array.isArray(component)) return component.map(plainText).join('');
  return plainText(component.text || component.translate || '') + (component.extra || []).map(plainText).join('');
}

function ping(address, { timeout = 5000, lookup = dns, connect = net.createConnection } = {}) {
  return resolveTarget(address, lookup).then(target => new Promise((resolve, reject) => {
    const socket = connect({ host: target.host, port: target.port });
    let buffer = Buffer.alloc(0), status = null, sentAt = 0, done = false;
    const finish = (error, value) => { if (done) return; done = true; clearTimeout(timer); socket.destroy(); error ? reject(error) : resolve(value); };
    const timer = setTimeout(() => finish(new Error('Der Server antwortet nicht.')), timeout);
    socket.on('error', () => finish(new Error('Der Server ist nicht erreichbar.')));
    socket.on('close', () => { if (status) finish(null, { ...status, latency: null }); else finish(new Error('Der Server hat die Verbindung getrennt.')); });
    socket.on('connect', () => {
      socket.write(packet(0x00, varInt(767), string(target.host), u16(target.port), varInt(1)));
      socket.write(packet(0x00));
    });
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length > 4 * 1024 * 1024) return finish(new Error('Die Serverantwort ist zu groß.'));
      try {
        for (;;) {
          const length = readVarInt(buffer, 0);
          if (!length || buffer.length < length.size + length.value) return;
          const body = buffer.subarray(length.size, length.size + length.value);
          buffer = buffer.subarray(length.size + length.value);
          const id = readVarInt(body, 0);
          if (!status && id.value === 0x00) {
            const size = readVarInt(body, id.size);
            const json = JSON.parse(body.toString('utf8', id.size + size.size, id.size + size.size + size.value));
            status = {
              online: true,
              motd: plainText(json.description).trim().slice(0, 300),
              version: plainText(json.version?.name || '').slice(0, 80),
              protocol: Number(json.version?.protocol) || null,
              players: { online: Number(json.players?.online) || 0, max: Number(json.players?.max) || 0 },
              favicon: typeof json.favicon === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(json.favicon) && json.favicon.length < 200000 ? json.favicon : null
            };
            sentAt = Date.now();
            const payload = Buffer.alloc(8); payload.writeBigInt64BE(BigInt(sentAt));
            socket.write(packet(0x01, payload));
          } else if (status && id.value === 0x01) {
            return finish(null, { ...status, latency: Date.now() - sentAt });
          }
        }
      } catch { finish(new Error('Ungültige Serverantwort.')); }
    });
  }));
}

module.exports = { ping, parseAddress, resolveTarget, plainText, varInt, readVarInt };
