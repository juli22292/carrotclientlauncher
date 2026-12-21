// Draws the launcher's own default skin (green leafy hair, carrot-orange shirt) on a 64×64 canvas,
// used for offline profiles and while an account skin is loading.
let cached = null;

export function defaultSkin() {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const skin = '#e3b38d', skinShade = '#cf9d77', hair = '#5f9a3c', hairDark = '#3f7128', shirt = '#ec8a3c', shirtDark = '#c96d26', pants = '#2f4a37', pantsDark = '#243a2b', shoes = '#3a2c22';
  // Head: all faces skin, hair on top and the upper rows of every side.
  box(skin, 0, 8, 32, 8); box(skinShade, 16, 0, 8, 8); box(hair, 8, 0, 8, 8);
  for (const x of [0, 8, 16, 24]) { box(hair, x, 8, 8, 2); box(hairDark, x, 10, 8, 1); }
  box(hair, 24, 10, 8, 3); // back of the head
  box(hair, 8, 0, 2, 2); box(hairDark, 12, 2, 2, 2); box(hairDark, 9, 5, 2, 1);
  // Face (front = 8,8).
  box('#ffffff', 9, 12, 2, 1); box('#ffffff', 13, 12, 2, 1); box('#2f5d8a', 10, 12, 1, 1); box('#2f5d8a', 13, 12, 1, 1);
  box(skinShade, 11, 13, 2, 1); box('#9c5b45', 11, 14, 2, 1);
  // Body.
  box(shirt, 16, 16, 24, 16); box(shirtDark, 20, 16, 8, 4); box(shirtDark, 16, 30, 24, 2);
  box('#f6b06c', 23, 20, 2, 5);
  // Arms: sleeves on top, skin below.
  for (const [x, y] of [[40, 16], [32, 48]]) { box(skin, x, y, 16, 16); box(shirt, x, y + 4, 16, 4); box(shirtDark, x + 4, y, 8, 4); box(skinShade, x + 4, y + 4 + 8, 4, 4); }
  // Legs.
  for (const [x, y] of [[0, 16], [16, 48]]) { box(pants, x, y, 16, 16); box(pantsDark, x + 4, y, 8, 4); box(shoes, x, y + 13, 16, 3); }
  cached = canvas.toDataURL('image/png');
  return cached;
}
