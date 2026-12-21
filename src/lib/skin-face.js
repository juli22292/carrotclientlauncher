import { defaultSkin } from './default-skin.js';

// Cuts the face (with hat layer) out of a skin texture for small avatars.
export function skinFace(texture) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(image, 8, 8, 8, 8, 0, 0, 32, 32);
      g.drawImage(image, 40, 8, 8, 8, 0, 0, 32, 32);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => resolve(null);
    image.src = texture || defaultSkin();
  });
}
