import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, ExternalLink, FolderOpen, Images, LoaderCircle, RefreshCw, Trash2, X } from 'lucide-react';
import { Empty, PageHeader } from '../components/InstanceCards.jsx';
import { useUpdateInteraction } from '../lib/update-interaction.js';
import { formatDate } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import '../styles/pages.css';

const api = window.carrot;
const keyOf = shot => shot.instanceId + '/' + shot.name;

// Loads thumbnails a few at a time so large galleries stay responsive.
function useThumbnails(shots) {
  const [thumbs, setThumbs] = useState({});
  const loaded = useRef(new Set());
  useEffect(() => {
    let alive = true;
    const queue = shots.filter(shot => !loaded.current.has(keyOf(shot)));
    const worker = async () => {
      while (alive && queue.length) {
        const shot = queue.shift(), key = keyOf(shot);
        loaded.current.add(key);
        try { const url = await api.screenshotPreview(shot.instanceId, shot.name, 420); if (alive) setThumbs(all => ({ ...all, [key]: url })); }
        catch { if (alive) setThumbs(all => ({ ...all, [key]: null })); }
      }
    };
    Promise.all([worker(), worker(), worker()]);
    return () => { alive = false; queue.forEach(shot => loaded.current.delete(keyOf(shot))); };
  }, [shots]);
  return thumbs;
}

function Lightbox({ shots, index, onIndex, close, onDelete, run, notify }) {
  const shot = shots[index], [image, setImage] = useState(null);
  useUpdateInteraction(true);
  useEffect(() => {
    let alive = true; setImage(null);
    api.screenshotPreview(shot.instanceId, shot.name, 1800).then(url => alive && setImage(url)).catch(() => alive && setImage(''));
    return () => { alive = false; };
  }, [shot.instanceId, shot.name]);
  useEffect(() => {
    const key = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      if (event.key === 'ArrowRight' && index < shots.length - 1) onIndex(index + 1);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [index, shots.length]);
  return <div className="lightbox" role="dialog" aria-modal="true" aria-label={shot.name} onMouseDown={event => event.target === event.currentTarget && close()}>
    <button className="lightbox-nav prev" disabled={index === 0} onClick={() => onIndex(index - 1)} aria-label={t('Vorheriger Screenshot')}><ChevronLeft size={26} /></button>
    <figure>
      {image ? <img src={image} alt={shot.name} /> : <div className="lightbox-loading"><LoaderCircle className="spin" size={26} /></div>}
      <figcaption>
        <span><strong>{shot.instanceName}</strong><small>{formatDate(shot.created)} · {shot.name}</small></span>
        <div>
          <button className="icon-button" title={t('Kopieren')} aria-label={t('Kopieren')} onClick={() => run(async () => { await api.copyScreenshot(shot.instanceId, shot.name); notify(t('Screenshot in die Zwischenablage kopiert.')); })}><Copy size={17} /></button>
          <button className="icon-button" title={t('Öffnen')} aria-label={t('Öffnen')} onClick={() => run(() => api.openScreenshot(shot.instanceId, shot.name))}><ExternalLink size={17} /></button>
          <button className="icon-button" title={t('Im Ordner zeigen')} aria-label={t('Im Ordner zeigen')} onClick={() => run(() => api.showScreenshot(shot.instanceId, shot.name))}><FolderOpen size={17} /></button>
          <button className="icon-button danger" title={t('In den Papierkorb')} aria-label={t('In den Papierkorb')} onClick={() => onDelete(shot)}><Trash2 size={17} /></button>
          <button className="icon-button" title={t('Schließen')} aria-label={t('Schließen')} onClick={close}><X size={18} /></button>
        </div>
      </figcaption>
    </figure>
    <button className="lightbox-nav next" disabled={index === shots.length - 1} onClick={() => onIndex(index + 1)} aria-label={t('Nächster Screenshot')}><ChevronRight size={26} /></button>
  </div>;
}

export default function ScreenshotsPage({ instances, notify, run }) {
  const [shots, setShots] = useState(null), [filter, setFilter] = useState('all'), [open, setOpen] = useState(-1);
  const load = () => api.listScreenshots().then(setShots).catch(() => setShots([]));
  useEffect(() => { load(); }, []);
  const visible = useMemo(() => (shots || []).filter(shot => filter === 'all' || shot.instanceId === filter), [shots, filter]);
  const thumbs = useThumbnails(visible);
  const remove = shot => run(async () => {
    await api.deleteScreenshot(shot.instanceId, shot.name);
    const next = visible.filter(item => keyOf(item) !== keyOf(shot));
    setShots(list => list.filter(item => keyOf(item) !== keyOf(shot)));
    setOpen(index => next.length ? Math.min(index, next.length - 1) : -1);
    notify(t('Screenshot in den Papierkorb verschoben.'));
  });
  const withShots = instances.filter(item => (shots || []).some(shot => shot.instanceId === item.id));
  return <section className="launcher-page screenshots-page">
    <PageHeader title="Screenshots">
      <select aria-label={t('Instanz filtern')} value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">{t('Alle Instanzen')}</option>
        {withShots.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {filter !== 'all' && <button className="button secondary compact" onClick={() => run(() => api.openScreenshotFolder(filter))}><FolderOpen size={16} />{t('Ordner öffnen')}</button>}
      <button className="button secondary compact" onClick={load}><RefreshCw size={16} />{t('Aktualisieren')}</button>
    </PageHeader>
    {shots === null ? <div className="page-loading"><LoaderCircle className="spin" size={22} /></div>
      : !visible.length ? <Empty icon={Images} title="Noch keine Screenshots" text="Drücke im Spiel F2. Deine Screenshots aus allen Instanzen erscheinen dann hier." />
      : <div className="shot-grid">{visible.map((shot, index) => {
        const thumb = thumbs[keyOf(shot)];
        return <button key={keyOf(shot)} className="shot" onClick={() => setOpen(index)} title={shot.name}>
          {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span className="shot-placeholder">{thumb === null ? <Images size={20} /> : <LoaderCircle className="spin" size={18} />}</span>}
          <span className="shot-caption"><strong>{shot.instanceName}</strong><small>{formatDate(shot.created)}</small></span>
        </button>;
      })}</div>}
    {open >= 0 && visible[open] && <Lightbox shots={visible} index={open} onIndex={setOpen} close={() => setOpen(-1)} onDelete={remove} run={run} notify={notify} />}
  </section>;
}
