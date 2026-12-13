import React from 'react';
import { Play, Server } from 'lucide-react';
import { t } from './i18n.js';
import { loaders, loaderName } from './loaders.js';
import { InstanceImage } from './LauncherPages.jsx';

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

const news = [
  { id: 'release', label: 'Neu in 0.1.2', title: 'Dein Skin', text: 'Deine Spielfigur steht jetzt auf der Startseite.', image: './home-landscape.png', target: null },
  { id: 'mods', label: 'CarrotClient-Mods', title: 'Rechtsshift', text: 'Fullbright, Zoom, AppleSkin und mehr.', image: './instance-landscape.png', target: 'mods' }
];

function QuickJoin({ instances, status, account, pending, activeJob, onPlay, onOpen }) {
  const played = instances.filter(item => item.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 4);
  return <section className="side-block quick-join">
    <h3 className="pixel-label"><Server size={13} />{t('Schnellstart')}</h3>
    {played.length ? <div className="quick-list">
      {played.map(item => <div key={item.id} className="quick-row">
        <button className="quick-open" onClick={() => onOpen(item)} title={item.name}>
          <InstanceImage instance={item} className="instance-thumbnail" />
          <span><strong>{item.name}</strong><small>{item.version} · {loaderName(item.loader)}</small></span>
        </button>
        <button className="quick-play" disabled={!!pending || !!activeJob || status.running.includes(item.id)} onClick={() => onPlay(item)}
          aria-label={t('{0} spielen', { 0: item.name })} title={account ? t('Spielen') : t('Anmelden')}><Play size={14} fill="currentColor" /></button>
      </div>)}
    </div> : <div className="side-empty"><Server size={26} /><p>{t('Noch kein Profil gespielt')}</p></div>}
  </section>;
}

function Groups({ instances, criteria, setCriteria }) {
  const groups = [
    { group: 'all', loader: 'all', label: 'Alle', count: instances.length },
    { group: 'favorites', loader: 'all', label: 'Favoriten', count: instances.filter(i => i.favorite).length },
    { group: 'modpacks', loader: 'all', label: 'Modpacks', count: instances.filter(i => i.modpack).length },
    ...loaders.map(l => ({ group: 'all', loader: l.id, label: l.name, count: instances.filter(i => i.loader === l.id).length })).filter(g => g.count)
  ];
  return <section className="side-block groups">
    <h3 className="pixel-label">{t('Gruppen')}</h3>
    {groups.map(g => {
      const active = criteria.group === g.group && criteria.loader === g.loader;
      return <button key={g.group + g.loader} className={active ? 'active' : ''} aria-pressed={active}
        onClick={() => setCriteria(current => ({ ...current, group: g.group, loader: g.loader }))}>
        <span>{t(g.label)}</span><small>{g.count}</small>
      </button>;
    })}
  </section>;
}

export function SideColumn({ page, instances, libraryCriteria, setLibraryCriteria, onClientMods, ...quick }) {
  return <aside className="side-column">
    {page === 'library'
      ? <Groups instances={instances} criteria={libraryCriteria} setCriteria={setLibraryCriteria} />
      : <section className="side-block news">
        {news.map(item => <button key={item.id} className="news-card" onClick={() => item.target === 'mods' && onClientMods()} disabled={!item.target}>
          <span className="pixel-label">{t(item.label)}</span>
          <span className="news-art"><img src={item.image} alt="" /><b>{t(item.title)}</b></span>
          <small>{t(item.text)}</small>
        </button>)}
      </section>}
    <QuickJoin instances={instances} {...quick} />
  </aside>;
}

// ---- Minecraft skin on the play page -------------------------------------------------------
// The launcher asks the main process for the account's skin (or Minecraft's default Steve) and
// draws a flat front view from the 64×64 texture, pixel for pixel.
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

function loadImage(src) {
  return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; });
}

// [source x, source y, width, height, target x, target y] in skin pixels. Front faces only.
function frontParts(slim, legacy) {
  const arm = slim ? 3 : 4;
  const parts = [
    [8, 8, 8, 8, 4, 0],                // head
    [20, 20, 8, 12, 4, 8],             // body
    [44, 20, arm, 12, 4 - arm, 8],     // right arm (viewer's left)
    [4, 20, 4, 12, 4, 20]              // right leg
  ];
  const left = legacy
    ? [[44, 20, arm, 12, 12, 8, true], [4, 20, 4, 12, 8, 20, true]]
    : [[36, 52, arm, 12, 12, 8], [20, 52, 4, 12, 8, 20]];
  const overlay = legacy ? [[40, 8, 8, 8, 4, 0]] : [
    [40, 8, 8, 8, 4, 0], [20, 36, 8, 12, 4, 8], [44, 36, arm, 12, 4 - arm, 8], [4, 36, 4, 12, 4, 20], [52, 52, arm, 12, 12, 8], [4, 52, 4, 12, 8, 20]
  ];
  return [...parts, ...left, ...overlay];
}

export function SkinFigure({ skin, scale = 8, className = '', label }) {
  const canvas = React.useRef(null);
  React.useEffect(() => {
    if (!skin?.image) return;
    let live = true;
    loadImage(skin.image).then(image => {
      const target = canvas.current;
      if (!live || !target) return;
      const context = target.getContext('2d');
      context.imageSmoothingEnabled = false;
      context.clearRect(0, 0, target.width, target.height);
      for (const [sx, sy, w, h, tx, ty, mirror] of frontParts(skin.slim, image.height === 32)) {
        if (mirror) {
          context.save(); context.translate((tx + w) * scale, ty * scale); context.scale(-1, 1);
          context.drawImage(image, sx, sy, w, h, 0, 0, w * scale, h * scale); context.restore();
        } else context.drawImage(image, sx, sy, w, h, tx * scale, ty * scale, w * scale, h * scale);
      }
    }).catch(() => {});
    return () => { live = false; };
  }, [skin, scale]);
  if (!skin?.image) return <span className={`skin-figure placeholder ${className}`} style={{ width: 16 * scale, height: 32 * scale }} aria-hidden="true" />;
  return <canvas ref={canvas} className={`skin-figure ${className}`} width={16 * scale} height={32 * scale} role="img" aria-label={label} />;
}

export function SkinHead({ skin, size = 18 }) {
  const canvas = React.useRef(null);
  React.useEffect(() => {
    if (!skin?.image) return;
    let live = true;
    loadImage(skin.image).then(image => {
      const target = canvas.current;
      if (!live || !target) return;
      const context = target.getContext('2d');
      context.imageSmoothingEnabled = false;
      context.clearRect(0, 0, 8, 8);
      context.drawImage(image, 8, 8, 8, 8, 0, 0, 8, 8);
      context.drawImage(image, 40, 8, 8, 8, 0, 0, 8, 8);
    }).catch(() => {});
    return () => { live = false; };
  }, [skin]);
  return <canvas ref={canvas} className="skin-head" width={8} height={8} style={{ width: size, height: size }} aria-hidden="true" />;
}
