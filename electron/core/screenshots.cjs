// Collects the screenshots of every instance into one gallery.
const fs = require('node:fs/promises');
const path = require('node:path');

const NAME = /^[\w .,()+-]{1,120}\.png$/i;
const LIMIT = 300;

class Screenshots {
  constructor(store, { image } = {}) { this.store = store; this.image = image; }
  folder(instanceId) { return path.join(this.store.directory(instanceId), 'screenshots'); }
  file(instanceId, name) {
    if (typeof name !== 'string' || !NAME.test(name)) throw new Error('Ungültiger Screenshot.');
    const folder = this.folder(instanceId), file = path.resolve(folder, name);
    if (path.dirname(file) !== path.resolve(folder)) throw new Error('Ungültiger Screenshot.');
    return file;
  }
  async list() {
    const items = [];
    for (const instance of this.store.data.instances) {
      let names = [];
      try { names = await fs.readdir(this.folder(instance.id)); } catch { continue; }
      for (const name of names) {
        if (!NAME.test(name)) continue;
        try {
          const stat = await fs.stat(path.join(this.folder(instance.id), name));
          if (stat.isFile()) items.push({ instanceId: instance.id, instanceName: instance.name, name, size: stat.size, created: stat.mtimeMs });
        } catch {}
      }
    }
    return items.sort((a, b) => b.created - a.created).slice(0, LIMIT);
  }
  // Images are returned as data URLs so the page keeps its strict content policy.
  async preview(instanceId, name, width = 420) {
    const file = this.file(instanceId, name);
    const image = this.image.createFromPath(file);
    if (image.isEmpty()) throw new Error('Der Screenshot konnte nicht gelesen werden.');
    const size = image.getSize(), target = Math.min(Math.max(120, Math.round(width)), 2560, size.width);
    const resized = target < size.width ? image.resize({ width: target, quality: 'good' }) : image;
    return 'data:image/jpeg;base64,' + resized.toJPEG(width > 1000 ? 90 : 78).toString('base64');
  }
  nativeImage(instanceId, name) {
    const image = this.image.createFromPath(this.file(instanceId, name));
    if (image.isEmpty()) throw new Error('Der Screenshot konnte nicht gelesen werden.');
    return image;
  }
}

module.exports = { Screenshots, NAME };
