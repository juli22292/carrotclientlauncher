import React from 'react';

// CarrotClient's own 16×16 pixel mascot. Every pixel is a rect so it stays crisp at any size.
const CARROT = [
  '..............G.',
  '...........G.GG.',
  '...........GGGg.',
  '..........gGGG..',
  '.........OOgG...',
  '........OOOO....',
  '.......oOOOd....',
  '......oOOOOd....',
  '.....OOOdOd.....',
  '....oOOOOd......',
  '...OOOdOd.......',
  '...OOOOd........',
  '..OOOd..........',
  '..OOd...........',
  '.Od.............',
  '................'
];
const COLORS = { O: '#ff8a3d', o: '#ffc08a', d: '#c9561b', G: '#6cc24a', g: '#3e8a35' };

export function PixelCarrot({ size = 32, className = '' }) {
  const cells = [];
  CARROT.forEach((row, y) => [...row].forEach((cell, x) => {
    if (COLORS[cell]) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1.02" height="1.02" fill={COLORS[cell]} />);
  }));
  return <svg className={`pixel-carrot ${className}`} width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">{cells}</svg>;
}

// ---- Minecraft skin on the play page -------------------------------------------------------
// The launcher asks the main process for the account's public skin, or Minecraft's default Steve.
const skinCache = new Map();
export function useSkin(account) {
  const key = account ? (account.type || 'microsoft') + ':' + (account.id || account.name) : 'none';
  const [skin, setSkin] = React.useState(() => skinCache.get(key) || null);
  React.useEffect(() => {
    let live = true;
    const cached = skinCache.get(key);
    if (cached) { setSkin(cached); return; }
    setSkin(null);
    window.carrot?.getSkin?.().then(value => {
      if (!value?.image) return;
      skinCache.set(key, value);
      if (live) setSkin(value);
    }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  return skin;
}
