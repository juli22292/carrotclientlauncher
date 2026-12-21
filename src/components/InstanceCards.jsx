import React from 'react';
import { Clock3, Download, LoaderCircle, LogIn, Play, Plus, Settings2, Star } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';
import { loaderName } from '../lib/loaders.js';
import '../styles/launcher-layout.css';

export function InstanceImage({ className = '', instance }) {
  const image = className.includes('thumbnail')
    ? instance?.icon || instance?.cover
    : instance?.cover;
  return <img className={`instance-image ${className}`} src={image || './instance-landscape.webp'} alt="" />;
}

export function PageHeader({ title, children }) {
  return <header className="page-header launcher-page-header">
    <h1>{t(title)}<span className="heading-dot">.</span></h1>
    {children && <div className="header-actions">{children}</div>}
  </header>;
}

export function InstanceActions({ onCreate, onImport }) {
  return <>
    <button className="button secondary compact" onClick={onImport}><Download size={16} />{t('Profile importieren')}</button>
    <button className="button primary compact" onClick={onCreate}><Plus size={17} />{t('Neue Instanz')}</button>
  </>;
}

export function InstanceCard({ instance, running, pending, disabled, account, list, onOpen, onPlay }) {
  const { name, version, loader, color, favorite, playtime = 0 } = instance;
  const duration = playtime < 60 ? t('Noch nicht gespielt') : playtime < 3600
    ? t('{0} Min. gespielt', { 0: Math.floor(playtime / 60) })
    : t('{0} Std. gespielt', { 0: Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(playtime / 3600) });
  return <article className={`instance-card library-card ${list ? 'list-card' : ''}`}>
    <button className={`instance-cover ${color}`} onClick={onOpen} aria-label={t('{0} verwalten', { 0: name })}>
      <InstanceImage instance={instance} />
      {running && <span className="live-tag"><i />{t('Läuft')}</span>}
    </button>
    <div className="instance-info">
      <div className="instance-heading">
        <button onClick={onOpen} title={name}><h3>{name}</h3></button>
        {favorite && <Star size={15} className="library-favorite" aria-label={t('Favorit')} />}
      </div>
      <p><span className={`loader-dot ${loader}`} />{version}<span className="dot-separator">·</span>{loaderName(loader)}
        {instance.modpack && <span className="library-pack-label">{t('Modpack')}</span>}
      </p>
      <div className="instance-footer">
        <span><Clock3 size={14} />{duration}</span>
        <div className="library-card-actions">
          <button className="icon-button" aria-label={t('{0}: Optionen', { 0: name })} title={t('Verwalten')} onClick={onOpen}><Settings2 size={17} /></button>
          <button className="play-button" disabled={disabled || running} onClick={onPlay} aria-label={t('{0} starten', { 0: name })} title={t('Spielen')}>
            {pending ? <LoaderCircle size={17} className="spin" /> : account ? <Play size={16} fill="currentColor" /> : <LogIn size={17} />}
          </button>
        </div>
      </div>
    </div>
  </article>;
}

export function InstanceCards({ entries, status, pending, instanceBusy, account, list, onOpen, onPlay }) {
  return <div className={`instance-grid launcher-card-grid ${list ? 'list-view' : ''}`}>
    {entries.map(instance => <InstanceCard
      key={instance.id}
      instance={instance}
      pending={pending.includes(instance.id)}
      running={status.running.includes(instance.id)}
      disabled={instanceBusy(instance.id)}
      account={account}
      list={list}
      onOpen={() => onOpen(instance)}
      onPlay={() => onPlay(instance)}
    />)}
  </div>;
}

export function Empty({ icon: Icon, title, text, children }) {
  return <div className="empty-state">
    <div className="empty-icon"><Icon size={29} /></div>
    <h2>{t(title)}</h2><p>{t(text)}</p>{children}
  </div>;
}

