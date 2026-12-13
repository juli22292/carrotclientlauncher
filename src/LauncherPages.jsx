import React from 'react';
import {
  ArrowRight, Check, CheckCircle2, ChevronDown, ChevronUp, Sparkles, WandSparkles, CircleAlert, Clock3, Compass, Download,
  Grid2X2, Layers3, Library, List, LoaderCircle, LogIn, Package,
  Play, Plus, Search, Settings2, Star, X
} from 'lucide-react';
import { getLocale, t } from './i18n.js';
import { loaders, loaderName } from './loaders.js';
import { SkinFigure, useSkin } from './Pixel.jsx';
import './launcher-layout.css';

export function InstanceImage({ className = '', instance }) {
  const image = className.includes('thumbnail')
    ? instance?.icon || instance?.cover
    : instance?.cover;
  return <img className={`instance-image ${className}`} src={image || './instance-landscape.png'} alt="" />;
}

function PageHeader({ title, children }) {
  return <header className="page-header launcher-page-header">
    <h1>{t(title)}<span className="heading-dot">.</span></h1>
    {children && <div className="header-actions">{children}</div>}
  </header>;
}

function InstanceActions({ onCreate, onImport }) {
  return <>
    <button className="button secondary compact" onClick={onImport}><Download size={16} />{t('Profile importieren')}</button>
    <button className="button primary compact" onClick={onCreate}><Plus size={17} />{t('Neue Instanz')}</button>
  </>;
}

function InstanceCard({ instance, running, pending, disabled, account, list, onOpen, onPlay }) {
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

function InstanceCards({ entries, status, pending, activeJob, account, list, onOpen, onPlay }) {
  return <div className={`instance-grid launcher-card-grid ${list ? 'list-view' : ''}`}>
    {entries.map(instance => <InstanceCard
      key={instance.id}
      instance={instance}
      pending={pending === instance.id}
      running={status.running.includes(instance.id)}
      disabled={!!pending || !!activeJob}
      account={account}
      list={list}
      onOpen={() => onOpen(instance)}
      onPlay={() => onPlay(instance)}
    />)}
  </div>;
}

function duration(playtime = 0) {
  if (playtime < 60) return t('Nie gespielt');
  if (playtime < 3600) return t('{0} Min. gespielt', { 0: Math.floor(playtime / 60) });
  return t('{0} Std. gespielt', { 0: Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(playtime / 3600) });
}

export function HomePage({ instances, recent, onCreate, onImport, ...cards }) {
  const [selectedId, setSelectedId] = React.useState(() => (recent || instances[0])?.id);
  const [open, setOpen] = React.useState(false);
  const picker = React.useRef(null);
  const featured = instances.find(item => item.id === selectedId) || recent || instances[0];
  const running = featured && cards.status.running.includes(featured.id);
  const busy = cards.pending || cards.activeJob;
  const skin = useSkin(cards.account);
  const playerName = cards.account?.name || 'Player001';
  React.useEffect(() => {
    if (!open) return;
    const close = event => { if (!picker.current?.contains(event.target)) setOpen(false); };
    const key = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return <section className="launcher-page play-page">
    <div className="play-floor" aria-hidden="true" />
    <h1 className="play-greeting">{t('Schön, dass du da bist')}<span className="heading-dot">.</span></h1>
    <div className="play-stage">
      <span className="nametag">{playerName}</span>
      <SkinFigure skin={skin} scale={9} className="play-mascot" label={t('Skin von {0}', { 0: playerName })} />
      <span className="play-shadow" aria-hidden="true" />
      {featured ? <div className="launch-split" ref={picker}>
        <button className="launch-main" disabled={!!busy || running} onClick={() => cards.onPlay(featured)} aria-label={t('{0} spielen', { 0: featured.name })}>
          {cards.pending === featured.id ? <LoaderCircle size={20} className="spin" /> : null}
          <span><strong>{running ? t('Läuft') : cards.account ? t('Spielen') : t('Anmelden')}</strong><small>{featured.name} · {featured.version}</small></span>
        </button>
        <button className="launch-more" aria-haspopup="listbox" aria-expanded={open} aria-label={t('Instanz auswählen')} onClick={() => setOpen(value => !value)}><ChevronDown size={20} /></button>
        {open && <div className="launch-list" role="listbox" aria-label={t('Instanz auswählen')}>
          {instances.map(item => <button key={item.id} role="option" aria-selected={item.id === featured.id} className={item.id === featured.id ? 'selected' : ''}
            onClick={() => { setSelectedId(item.id); setOpen(false); }}>
            <InstanceImage instance={item} className="instance-thumbnail" />
            <span><strong>{item.name}</strong><small>{item.version} · {loaderName(item.loader)}</small></span>
            {item.id === featured.id && <Check size={15} />}
          </button>)}
        </div>}
      </div> : <div className="launch-split single">
        <button className="launch-main" onClick={onCreate}><span><strong>{t('Erste Instanz')}</strong><small>{t('Name, Version und Modloader wählen')}</small></span></button>
      </div>}
      {featured && <button className="text-button play-manage" onClick={() => cards.onOpen(featured)}><Settings2 size={14} />{t('Instanz verwalten')}</button>}
    </div>
  </section>;
}

function ProfileRow({ instance, running, pending, disabled, account, onOpen, onPlay }) {
  return <article className="profile-row">
    <button className="profile-icon" onClick={onOpen} aria-label={t('{0} verwalten', { 0: instance.name })}>
      <InstanceImage instance={instance} className="instance-thumbnail" />
      {instance.favorite && <Star size={13} fill="currentColor" className="profile-star" aria-label={t('Favorit')} />}
    </button>
    <div className="profile-info">
      <button onClick={onOpen} title={instance.name}><h3>{instance.name}</h3></button>
      <p><span className={`loader-dot ${instance.loader}`} />{instance.version}<i />{loaderName(instance.loader)}<i />{running ? t('Läuft') : duration(instance.playtime)}
        {instance.modpack && <><i />{t('Modpack')}</>}</p>
    </div>
    <div className="profile-actions">
      <button className="pixel-button primary" disabled={disabled || running} onClick={onPlay} aria-label={t('{0} starten', { 0: instance.name })}>
        {pending ? <LoaderCircle size={14} className="spin" /> : account ? <Play size={13} fill="currentColor" /> : <LogIn size={14} />}{running ? t('Läuft') : account ? t('Spielen') : t('Anmelden')}
      </button>
      <button className="pixel-button" onClick={onOpen}><Package size={14} />{t('Mods')}</button>
      <button className="pixel-button square" onClick={onOpen} aria-label={t('{0}: Optionen', { 0: instance.name })} title={t('Verwalten')}><Settings2 size={15} /></button>
    </div>
  </article>;
}

export function LibraryPage({
  instances, criteria, setCriteria, onCreate, onImport, ...cards
}) {
  const { query, group, loader, sort } = criteria;
  const change = patch => setCriteria(current => ({ ...current, ...patch }));
  const queryText = query.trim().toLocaleLowerCase(getLocale());
  const entries = instances.filter(instance => {
    if (group === 'favorites' && !instance.favorite) return false;
    if (group === 'modpacks' && !instance.modpack) return false;
    if (loader !== 'all' && loader !== instance.loader) return false;
    return !queryText || [instance.name, instance.version, loaderName(instance.loader)]
      .some(value => value.toLocaleLowerCase(getLocale()).includes(queryText));
  });
  if (sort === 'name') entries.sort((a, b) => a.name.localeCompare(b.name, getLocale()));
  else if (sort === 'new') entries.sort((a, b) => b.createdAt - a.createdAt);
  else entries.sort((a, b) => (b.lastPlayed || b.createdAt) - (a.lastPlayed || a.createdAt));
  return <section className="launcher-page library-page profiles-page">
    <h1 className="sr-only">{t('Deine Bibliothek')}</h1>
    <div className="profiles-toolbar">
      <div className="search-field pixel-search">
        <Search size={16} />
        <input aria-label={t('Instanzen suchen')} placeholder={t('Profile suchen …')} value={query} onChange={event => change({ query: event.target.value })} />
        {query && <button className="icon-button tiny" onClick={() => change({ query: '' })} aria-label={t('Suche löschen')}><X size={15} /></button>}
        <select aria-label={t('Instanzen sortieren')} value={sort} onChange={event => change({ sort: event.target.value })}>
          <option value="recent">{t('Zuletzt verwendet')}</option>
          <option value="name">{t('Name A–Z')}</option>
          <option value="new">{t('Neu hinzugefügt')}</option>
        </select>
      </div>
      <div className="profiles-create">
        <button className="pixel-button" onClick={onImport}><Download size={14} />{t('Importieren')}</button>
        <button className="pixel-button primary" onClick={onCreate}><Plus size={15} />{t('Erstellen')}</button>
      </div>
    </div>
    {entries.length ? <div className="profile-list">
      {entries.map(instance => <ProfileRow key={instance.id} instance={instance}
        pending={cards.pending === instance.id} running={cards.status.running.includes(instance.id)}
        disabled={!!cards.pending || !!cards.activeJob} account={cards.account}
        onOpen={() => cards.onOpen(instance)} onPlay={() => cards.onPlay(instance)} />)}
    </div> : <Empty
      icon={Library}
      title={instances.length ? 'Keine Instanz gefunden' : 'Noch keine Instanz vorhanden'}
      text={instances.length ? 'Versuche einen anderen Namen oder Modloader.' : 'Erstelle ein Spielprofil oder importiere ein vorhandenes Profil.'}
    >
      {instances.length
        ? <button className="button secondary" onClick={() => change({ query: '', group: 'all', loader: 'all' })}>{t('Filter zurücksetzen')}</button>
        : <button className="button primary" onClick={onCreate}><Plus size={17} />{t('Erste Instanz erstellen')}</button>}
    </Empty>}
  </section>;
}

function Empty({ icon: Icon, title, text, children }) {
  return <div className="empty-state">
    <div className="empty-icon"><Icon size={29} /></div>
    <h2>{t(title)}</h2><p>{t(text)}</p>{children}
  </div>;
}

const jobLabels = { complete: 'Abgeschlossen', cancelled: 'Abgebrochen', error: 'Fehlgeschlagen' };

function DownloadRow({ job, onCancel }) {
  const running = job.state === 'running';
  const Icon = running ? LoaderCircle : job.state === 'complete' ? CheckCircle2 : CircleAlert;
  const bytes = Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(job.bytes / 1048576);
  return <article className={`download-row ${job.state}`}>
    <div className="download-icon"><Icon className={running ? 'spin' : ''} /></div>
    <div className="download-info">
      <div><h3>{job.name}</h3><span>{running ? `${job.progress}%` : t(jobLabels[job.state] || 'Fehlgeschlagen')}</span></div>
      <p>{t(job.stage)}</p>
      {running && <progress max={100} value={job.progress} aria-label={job.name} />}
      {job.bytes > 0 && <small>{bytes}{t(' MB heruntergeladen')}</small>}
    </div>
    {running && <button className="button secondary compact" onClick={onCancel}>{t('Abbrechen')}</button>}
  </article>;
}

export function DownloadsPage({ jobs, onCancel, onLibrary }) {
  const active = jobs.filter(job => job.state === 'running');
  const history = jobs.filter(job => job.state !== 'running');
  return <section className="launcher-page downloads-page">
    <PageHeader title="Deine Downloads" />
    {!jobs.length && <Empty icon={Download} title="Keine Downloads vorhanden"
      text="Sobald du eine Instanz installierst oder zum ersten Mal startest, siehst du hier den Fortschritt.">
      <button className="button secondary" onClick={onLibrary}>{t('Zur Bibliothek')}<ArrowRight size={16} /></button>
    </Empty>}
    {active.length > 0 && <section className="download-group">
      <h2>{t('Laufende Vorgänge')}</h2>
      <div className="download-list">{active.map(job => <DownloadRow key={job.id} job={job} onCancel={onCancel} />)}</div>
    </section>}
    {history.length > 0 && <section className="download-group">
      <h2>{t('Verlauf')}</h2>
      <div className="download-list">{history.map(job => <DownloadRow key={job.id} job={job} />)}</div>
    </section>}
  </section>;
}
