// Flat front view of a skin (base layer plus overlay), for small previews without WebGL.
export function skinFront(texture, slim = false) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const scale = 6, canvas = document.createElement('canvas');
      canvas.width = 16 * scale; canvas.height = 32 * scale;
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      const modern = image.height >= 64, arm = slim ? 3 : 4;
      const part = (sx, sy, w, h, dx, dy) => g.drawImage(image, sx, sy, w, h, dx * scale, dy * scale, w * scale, h * scale);
      const parts = [
        [8, 8, 8, 8, 4, 0], [20, 20, 8, 12, 4, 8], [44, 20, arm, 12, 4 - arm, 8], [4, 20, 4, 12, 4, 20],
        modern ? [36, 52, arm, 12, 12, 8] : [44, 20, arm, 12, 12, 8], modern ? [20, 52, 4, 12, 8, 20] : [4, 20, 4, 12, 8, 20]
      ];
      parts.forEach(p => part(...p));
      part(40, 8, 8, 8, 4, 0);
      if (modern) [[20, 36, 8, 12, 4, 8], [44, 36, arm, 12, 4 - arm, 8], [52, 52, arm, 12, 12, 8], [4, 36, 4, 12, 4, 20], [4, 52, 4, 12, 8, 20]].forEach(p => part(...p));
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => resolve(null);
    image.src = texture;
  });
}
