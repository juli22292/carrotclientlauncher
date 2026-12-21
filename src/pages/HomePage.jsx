import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronUp, Clock3, Compass, Download, Layers3, LoaderCircle, Package, Play, Plus, Rocket, Server, Settings2, Signal, Users } from 'lucide-react';
import SkinViewer from '../components/SkinViewer.jsx';
import { InstanceImage } from '../components/InstanceCards.jsx';
import { loaderName } from '../lib/loaders.js';
import { t } from '../lib/i18n.js';
import { formatNumber, formatPlaytime } from '../lib/format.js';
import { useServerStatus } from '../lib/use-server-status.js';
import '../styles/home.css';

function InstancePicker({ instances, selected, running, onSelect, onCreate }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = event => { if (!box.current?.contains(event.target)) setOpen(false); };
    const key = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return <div className="picker" ref={box}>
    <button className="picker-button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-haspopup="listbox" disabled={!instances.length}>
      {selected ? <InstanceImage instance={selected} className="picker-thumbnail thumbnail" /> : <span className="picker-thumbnail empty"><Plus size={16} /></span>}
      <span className="picker-text">
        <strong>{selected?.name || t('Keine Instanz')}</strong>
        <small>{selected ? `${loaderName(selected.loader)} ${selected.version}` : t('Erstelle zuerst eine Instanz')}</small>
      </span>
      <ChevronUp size={16} className={open ? '' : 'flip'} />
    </button>
    {open && <div className="picker-menu" role="listbox" aria-label={t('Instanz auswählen')}>
      {instances.map(item => <button key={item.id} role="option" aria-selected={item.id === selected?.id}
        className={item.id === selected?.id ? 'selected' : ''} onClick={() => { onSelect(item.id); setOpen(false); }}>
        <InstanceImage instance={item} className="picker-thumbnail thumbnail" />
        <span className="picker-text"><strong>{item.name}</strong><small>{loaderName(item.loader)} {item.version}</small></span>
        {running.includes(item.id) ? <i className="online-dot" /> : item.id === selected?.id && <Check size={15} />}
      </button>)}
      <button className="picker-create" onClick={() => { setOpen(false); onCreate(); }}><Plus size={16} />{t('Neue Instanz')}</button>
    </div>}
  </div>;
}

function Launchbar({ instances, selected, onSelect, account, status, pending, instanceBusy, onPlay, onCreate, onOpen }) {
  const running = selected && status.running.includes(selected.id);
  const job = selected && status.jobs.find(item => ['running', 'queued'].includes(item.state) && item.instanceId === selected.id);
  const starting = !!selected && pending.includes(selected.id);
  const busy = instanceBusy(selected?.id);
  const label = !instances.length ? t('ERSTELLEN') : running ? t('LÄUFT') : !account ? t('ANMELDEN') : t('SPIELEN');
  const text = job ? `${t(job.stage)} · ${job.progress}%`
    : running ? t('Minecraft läuft')
    : starting ? t('Minecraft startet')
    : selected && !selected.installed ? t('Wird beim ersten Start installiert')
    : t('Bereit');
  return <footer className="launchbar">
    <InstancePicker instances={instances} selected={selected} running={status.running} onSelect={onSelect} onCreate={onCreate} />
    {selected && <button className="launchbar-settings" onClick={() => onOpen(selected)} title={t('Instanz öffnen')} aria-label={t('Instanz öffnen')}><Settings2 size={18} /></button>}
    <div className="launchbar-progress">
      <div className="launchbar-track"><i className={job ? '' : running ? 'full' : 'idle'} style={job ? { width: `${job.progress}%` } : undefined} /></div>
      <span role="status">{text}</span>
    </div>
    <button className="launch-button" disabled={(busy && instances.length > 0) || running}
      onClick={() => instances.length ? onPlay(selected) : onCreate()}>
      {starting ? <LoaderCircle size={20} className="spin" /> : instances.length ? <Play size={20} fill="currentColor" /> : <Plus size={20} />}
      <span>{label}</span>
    </button>
  </footer>;
}

function QuickJoin({ servers, selected, disabled, onJoin, onManage }) {
  const status = useServerStatus(servers.slice(0, 4));
  return <section className="home-panel">
    <header><h2><Server size={15} />{t('Schnell beitreten')}</h2><button className="text-button" onClick={onManage}>{t('Verwalten')}</button></header>
    {!servers.length ? <button className="home-empty" onClick={onManage}><Plus size={16} />{t('Server hinzufügen')}</button>
      : <div className="quick-servers">{servers.slice(0, 4).map(server => {
        const info = status[server.id];
        return <div className="quick-server" key={server.id}>
          {info?.favicon ? <img src={info.favicon} alt="" /> : <span className="quick-server-icon"><Server size={16} /></span>}
          <span className="quick-server-text">
            <strong title={server.name}>{server.name}</strong>
            <small>{info?.loading && !info.online ? t('Wird geprüft …') : info?.online ? <><Users size={11} />{info.players.online}/{info.players.max}<Signal size={11} />{info.latency ?? '–'} ms</> : t('Offline')}</small>
          </span>
          <button className="quick-join" disabled={disabled || !selected} title={t('Mit {0} beitreten', { 0: selected?.name || '' })} onClick={() => onJoin(server)}>{t('Beitreten')}</button>
        </div>;
      })}</div>}
  </section>;
}

export default function HomePage({ instances, selected, onSelect, account, skin, status, pending, instanceBusy, servers, onPlay, onOpen, onCreate, onImport, onDiscover, onNavigate }) {
  const playtime = instances.reduce((sum, item) => sum + (item.playtime || 0), 0);
  const launches = instances.reduce((sum, item) => sum + (item.launches || 0), 0);
  const recent = [...instances].filter(item => item.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 3);
  const shortcuts = [
    { type: 'mod', label: 'Mods', icon: Compass },
    { type: 'modpack', label: 'Modpacks', icon: Layers3 },
    { type: 'resourcepack', label: 'Ressourcenpakete', icon: Package }
  ];
  return <section className="home">
    <img className="home-backdrop" src="./home-landscape.webp" alt="" />
    <div className="home-shade" />
    <h1 className="sr-only">{t('Schön, dass du da bist')}.</h1>
    <div className="home-player">
      <div className="home-nametag"><img src="./carrot.svg" alt="" /><span>{account?.name || 'Player001'}</span></div>
      <SkinViewer skin={skin?.texture} slim={skin?.slim} cape={skin?.cape} width={280} height={390} className="home-skin" />
      {!account && <p className="home-player-hint">{t('Melde dich an, um zu spielen.')}</p>}
    </div>
    <aside className="home-side">
      <section className="home-panel home-stats">
        <div><Clock3 size={15} /><b>{formatPlaytime(playtime)}</b><small>{t('Spielzeit')}</small></div>
        <div><Rocket size={15} /><b>{formatNumber(launches)}</b><small>{t('Starts')}</small></div>
        <div><Layers3 size={15} /><b>{formatNumber(instances.length)}</b><small>{t('Instanzen')}</small></div>
      </section>
      {recent.length > 0 ? <section className="home-panel">
        <header><h2><Clock3 size={15} />{t('Zuletzt gespielt')}</h2><button className="text-button" onClick={() => onNavigate('library')}>{t('Alle')}<ArrowRight size={14} /></button></header>
        <div className="recent-list">{recent.map(item => <button key={item.id} className={item.id === selected?.id ? 'selected' : ''} onClick={() => onSelect(item.id)} onDoubleClick={() => onOpen(item)}>
          <InstanceImage instance={item} className="recent-thumbnail thumbnail" />
          <span><strong>{item.name}</strong><small>{loaderName(item.loader)} {item.version} · {formatPlaytime(item.playtime)}</small></span>
        </button>)}</div>
      </section> : <section className="home-panel home-welcome">
        <h2>{t('Willkommen bei Carrot Client')}</h2>
        <p>{t('Erstelle eine Instanz oder übernimm deine Profile aus einem anderen Launcher.')}</p>
        <div><button className="button primary compact" onClick={onCreate}><Plus size={16} />{t('Neue Instanz')}</button>
          <button className="button secondary compact" onClick={onImport}><Download size={16} />{t('Profile importieren')}</button></div>
      </section>}
      <QuickJoin servers={servers} selected={selected} disabled={instanceBusy(selected?.id)} onJoin={server => onPlay(selected, server)} onManage={() => onNavigate('servers')} />
      <section className="home-panel">
        <header><h2><Compass size={15} />{t('Entdecken')}</h2></header>
        <div className="home-shortcuts">{shortcuts.map(({ type, label, icon: Icon }) => <button key={type} onClick={() => onDiscover(type)}><Icon size={17} /><span>{t(label)}</span></button>)}</div>
      </section>
    </aside>
    <Launchbar instances={instances} selected={selected} onSelect={onSelect} account={account} status={status} pending={pending} instanceBusy={instanceBusy} onPlay={onPlay} onCreate={onCreate} onOpen={onOpen} />
  </section>;
}
