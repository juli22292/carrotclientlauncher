// Minimal reader and writer for uncompressed Java-edition NBT (used by servers.dat).
// Values keep their tag type, so files written back stay byte-compatible with Minecraft.
const TAG = { end: 0, byte: 1, short: 2, int: 3, long: 4, float: 5, double: 6, byteArray: 7, string: 8, list: 9, compound: 10, intArray: 11, longArray: 12 };

class Reader {
  constructor(buffer) { this.buffer = buffer; this.offset = 0; }
  need(bytes) { if (this.offset + bytes > this.buffer.length) throw new Error('Die NBT-Datei ist beschädigt.'); }
  u8() { this.need(1); return this.buffer.readUInt8(this.offset++); }
  i8() { this.need(1); return this.buffer.readInt8(this.offset++); }
  i16() { this.need(2); const v = this.buffer.readInt16BE(this.offset); this.offset += 2; return v; }
  u16() { this.need(2); const v = this.buffer.readUInt16BE(this.offset); this.offset += 2; return v; }
  i32() { this.need(4); const v = this.buffer.readInt32BE(this.offset); this.offset += 4; return v; }
  i64() { this.need(8); const v = this.buffer.readBigInt64BE(this.offset); this.offset += 8; return v; }
  f32() { this.need(4); const v = this.buffer.readFloatBE(this.offset); this.offset += 4; return v; }
  f64() { this.need(8); const v = this.buffer.readDoubleBE(this.offset); this.offset += 8; return v; }
  str() { const length = this.u16(); this.need(length); const v = this.buffer.toString('utf8', this.offset, this.offset + length); this.offset += length; return v; }
  count() { const n = this.i32(); if (n < 0 || n > 1e7) throw new Error('Die NBT-Datei ist beschädigt.'); return n; }
  payload(type, depth = 0) {
    if (depth > 64) throw new Error('Die NBT-Datei ist zu tief verschachtelt.');
    switch (type) {
      case TAG.byte: return this.i8();
      case TAG.short: return this.i16();
      case TAG.int: return this.i32();
      case TAG.long: return this.i64();
      case TAG.float: return this.f32();
      case TAG.double: return this.f64();
      case TAG.byteArray: { const n = this.count(); this.need(n); const v = Buffer.from(this.buffer.subarray(this.offset, this.offset + n)); this.offset += n; return v; }
      case TAG.string: return this.str();
      case TAG.list: {
        const itemType = this.u8(), n = this.count(), items = [];
        for (let i = 0; i < n; i++) items.push(this.payload(itemType, depth + 1));
        return { itemType, items };
      }
      case TAG.compound: {
        const entries = {};
        for (;;) {
          const child = this.u8();
          if (child === TAG.end) return entries;
          const name = this.str();
          entries[name] = { type: child, value: this.payload(child, depth + 1) };
        }
      }
      case TAG.intArray: { const n = this.count(), v = []; for (let i = 0; i < n; i++) v.push(this.i32()); return v; }
      case TAG.longArray: { const n = this.count(), v = []; for (let i = 0; i < n; i++) v.push(this.i64()); return v; }
      default: throw new Error('Unbekannter NBT-Typ ' + type + '.');
    }
  }
}

function parse(buffer) {
  if (buffer[0] === 0x1f && buffer[1] === 0x8b) buffer = require('node:zlib').gunzipSync(buffer);
  const reader = new Reader(buffer), type = reader.u8();
  if (type !== TAG.compound) throw new Error('Die NBT-Datei hat kein Wurzelobjekt.');
  const name = reader.str();
  return { name, value: reader.payload(TAG.compound) };
}

class Writer {
  constructor() { this.parts = []; }
  raw(buffer) { this.parts.push(buffer); }
  u8(v) { const b = Buffer.alloc(1); b.writeUInt8(v); this.raw(b); }
  i8(v) { const b = Buffer.alloc(1); b.writeInt8(v); this.raw(b); }
  i16(v) { const b = Buffer.alloc(2); b.writeInt16BE(v); this.raw(b); }
  i32(v) { const b = Buffer.alloc(4); b.writeInt32BE(v); this.raw(b); }
  i64(v) { const b = Buffer.alloc(8); b.writeBigInt64BE(BigInt(v)); this.raw(b); }
  f32(v) { const b = Buffer.alloc(4); b.writeFloatBE(v); this.raw(b); }
  f64(v) { const b = Buffer.alloc(8); b.writeDoubleBE(v); this.raw(b); }
  str(v) { const b = Buffer.from(String(v), 'utf8'); if (b.length > 65535) throw new Error('NBT-Text ist zu lang.'); const l = Buffer.alloc(2); l.writeUInt16BE(b.length); this.raw(l); this.raw(b); }
  payload(type, value) {
    switch (type) {
      case TAG.byte: return this.i8(value);
      case TAG.short: return this.i16(value);
      case TAG.int: return this.i32(value);
      case TAG.long: return this.i64(value);
      case TAG.float: return this.f32(value);
      case TAG.double: return this.f64(value);
      case TAG.byteArray: this.i32(value.length); return this.raw(Buffer.from(value));
      case TAG.string: return this.str(value);
      case TAG.list: this.u8(value.items.length ? value.itemType : TAG.end); this.i32(value.items.length); return value.items.forEach(item => this.payload(value.itemType, item));
      case TAG.compound:
        for (const [name, entry] of Object.entries(value)) { this.u8(entry.type); this.str(name); this.payload(entry.type, entry.value); }
        return this.u8(TAG.end);
      case TAG.intArray: this.i32(value.length); return value.forEach(v => this.i32(v));
      case TAG.longArray: this.i32(value.length); return value.forEach(v => this.i64(v));
      default: throw new Error('Unbekannter NBT-Typ ' + type + '.');
    }
  }
}

function serialize(root) {
  const writer = new Writer();
  writer.u8(TAG.compound); writer.str(root.name || ''); writer.payload(TAG.compound, root.value);
  return Buffer.concat(writer.parts);
}

module.exports = { TAG, parse, serialize };
