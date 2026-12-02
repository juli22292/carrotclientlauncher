import React from 'react';
import {
  ArrowRight, CheckCircle2, CircleAlert, Clock3, Compass, Download,
  Grid2X2, Layers3, Library, List, LoaderCircle, LogIn, Package,
  Play, Plus, Search, Settings2, Star, X
} from 'lucide-react';
import { getLocale, t } from './i18n.js';
import { loaders, loaderName } from './loaders.js';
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

export function HomePage({ instances, recent, onCreate, onImport, onLibrary, onDiscover, ...cards }) {
  const featured = recent || instances[0];
  const running = featured && cards.status.running.includes(featured.id);
  const busy = cards.pending || cards.activeJob;
  const shortcuts = [
    { type: 'mod', label: 'Mods entdecken', icon: Compass },
    { type: 'modpack', label: 'Modpacks entdecken', icon: Layers3 },
    { type: 'resourcepack', label: 'Ressourcenpakete', icon: Package }
  ];
  return <section className="launcher-page home-page">
    <PageHeader title="Schön, dass du da bist"><InstanceActions onCreate={onCreate} onImport={onImport} /></PageHeader>
    <section className="home-feature hero">
      <img className="hero-landscape" src="./home-landscape.png" alt="" />
      <div className="hero-copy">
        {featured ? <>
          <span className="home-feature-meta">{recent ? t('ZULETZT GESPIELT') : 'Minecraft: Java Edition'}</span>
          <h2 title={featured.name}>{featured.name}</h2>
          <p>Minecraft {featured.version} · {loaderName(featured.loader)}{running && ` · ${t('Minecraft läuft')}`}</p>
          <div className="home-feature-actions">
            {!running && <button className="button primary" disabled={!!busy} onClick={() => cards.onPlay(featured)}>
              {cards.pending === featured.id ? <LoaderCircle size={17} className="spin" /> : <Play size={17} />}
              {cards.account ? t('Spielen') : t('Profil wählen')}
            </button>}
            <button className={`button ${running ? 'primary' : 'secondary'}`} onClick={() => cards.onOpen(featured)}><Settings2 size={17} />{t('Instanz öffnen')}</button>
          </div>
        </> : <>
          <h2>{t('Dein erstes Spielprofil')}</h2>
          <p>{t('Wähle einen Namen, eine Minecraft-Version und bei Bedarf einen Modloader.')}</p>
          <button className="button primary" onClick={onCreate}><Plus size={18} />{t('Erste Instanz erstellen')}</button>
        </>}
      </div>
    </section>
    <div className={`home-after-hero ${instances.length ? 'with-library' : ''}`}>
      {instances.length > 0 && <section className="home-library">
        <div className="section-heading">
          <h2>{t('Deine Instanzen')}</h2>
          <button className="text-button" onClick={onLibrary}>{t('Zur Bibliothek')}<ArrowRight size={16} /></button>
        </div>
        <InstanceCards entries={instances.slice(0, 3)} {...cards} />
      </section>}
      <section className="home-discovery">
        <div className="section-heading"><h2>{t('Inhalte entdecken')}</h2></div>
        <div className="home-shortcuts">
          {shortcuts.map(({ type, label, icon: Icon }) => <button key={type} onClick={() => onDiscover(type)}>
            <Icon size={20} /><span>{t(label)}</span><ArrowRight size={15} />
          </button>)}
        </div>
      </section>
    </div>
  </section>;
}

export function LibraryPage({
  instances, criteria, setCriteria, onCreate, onImport, ...cards
}) {
  const { query, group, loader, sort, view } = criteria;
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
  const groups = [
    ['all', 'Alle Instanzen'],
    ['favorites', 'Favoriten'],
    ['modpacks', 'Modpacks']
  ];
  return <section className="launcher-page library-page">
    <PageHeader title="Deine Bibliothek"><InstanceActions onCreate={onCreate} onImport={onImport} /></PageHeader>
    {!!instances.length && <div className="library-controls">
      <div className="library-groups" role="group" aria-label={t('Instanzen filtern')}>
        {groups.map(([id, label]) => <button key={id} onClick={() => change({ group: id })} aria-pressed={group === id}>
          {t(label)}{group === id && <span>{entries.length}</span>}
        </button>)}
      </div>
      <div className="library-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input aria-label={t('Instanzen suchen')} placeholder={t('Name, Minecraft-Version oder Loader …')} value={query} onChange={event => change({ query: event.target.value })} />
          {query && <button className="icon-button tiny" onClick={() => change({ query: '' })} aria-label={t('Suche löschen')}><X size={15} /></button>}
        </div>
        <select aria-label={t('Modloader filtern')} value={loader} onChange={event => change({ loader: event.target.value })}>
          <option value="all">{t('Alle Modloader')}</option>
          {loaders.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select aria-label={t('Instanzen sortieren')} value={sort} onChange={event => change({ sort: event.target.value })}>
          <option value="recent">{t('Zuletzt verwendet')}</option>
          <option value="name">{t('Name A–Z')}</option>
          <option value="new">{t('Neu hinzugefügt')}</option>
        </select>
        <div className="view-toggle">
          <button className={view === 'grid' ? 'selected' : ''} aria-label={t('Kachelansicht')} aria-pressed={view === 'grid'} onClick={() => change({ view: 'grid' })}><Grid2X2 size={18} /></button>
          <button className={view === 'list' ? 'selected' : ''} aria-label={t('Listenansicht')} aria-pressed={view === 'list'} onClick={() => change({ view: 'list' })}><List size={19} /></button>
        </div>
      </div>
    </div>}
    {entries.length ? <InstanceCards entries={entries} list={view === 'list'} {...cards} /> : <Empty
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
