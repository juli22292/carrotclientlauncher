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
  { id: 'release', label: 'Neu in 0.1.1', title: 'Pixel-Look', text: 'Neues Design im Minecraft-Stil.', image: './home-landscape.png', target: null },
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
