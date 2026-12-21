import React, { useLayoutEffect, useRef, useState } from 'react';
import { Carrot, ChevronDown, Download, Gamepad2, Images, Layers3, Library, Package, Puzzle, Server, Settings, Shirt, Sparkles, UserRound } from 'lucide-react';
import { t } from '../lib/i18n.js';

// Grouped navigation: playing first, then looks, then everything else.
export const navigation = [
  { items: [
    { id: 'home', label: 'Spielen', icon: Gamepad2 },
    { id: 'library', label: 'Instanzen', icon: Library, count: true },
    { id: 'discover:mod', label: 'Mods', icon: Puzzle },
    { id: 'discover:modpack', label: 'Modpacks', icon: Layers3 },
    { id: 'mods', label: 'Client', icon: Carrot }
  ] },
  { label: 'Aussehen', items: [
    { id: 'skins', label: 'Skins', icon: Shirt },
    { id: 'discover:resourcepack', label: 'Ressourcenpakete', icon: Package },
    { id: 'discover:shader', label: 'Shader', icon: Sparkles }
  ] },
  { label: 'Mehr', items: [
    { id: 'servers', label: 'Server', icon: Server },
    { id: 'screenshots', label: 'Screenshots', icon: Images },
    { id: 'downloads', label: 'Downloads', icon: Download, activity: true },
    { id: 'settings', label: 'Einstellungen', icon: Settings }
  ] }
];

export default function Sidebar({ active, onNavigate, instanceCount, downloading, account, skinFace, onAccount }) {
  const nav = useRef(null);
  const [indicator, setIndicator] = useState(null);
  useLayoutEffect(() => {
    const button = nav.current?.querySelector(`[data-nav="${active}"]`);
    setIndicator(button ? { top: button.offsetTop, height: button.offsetHeight } : null);
  }, [active, instanceCount]);
  return <aside className="side">
    <nav ref={nav} className="side-nav" aria-label={t('Hauptnavigation')}>
      {indicator && <span className="side-indicator" style={{ transform: `translateY(${indicator.top}px)`, height: indicator.height }} />}
      {navigation.map((group, index) => <div className="side-group" key={index}>
        {group.label && <div className="side-label">{t(group.label)}</div>}
        {group.items.map(({ id, label, icon: Icon, count, activity }) => <button key={id} data-nav={id}
          className={`side-item ${active === id ? 'active' : ''}`} aria-current={active === id ? 'page' : undefined}
          title={t(label)} onClick={() => onNavigate(id)}>
          <Icon size={18} /><span>{t(label)}</span>
          {count && <small className="side-count">{instanceCount}</small>}
          {activity && downloading && <i className="side-activity" />}
        </button>)}
      </div>)}
    </nav>
    <button className="side-account" onClick={onAccount} title={t('Dein Spielprofil')} aria-label={account?.name || t('Anmelden')}>
      {account ? <img className="side-face" src={skinFace} alt="" /> : <span className="side-face empty"><UserRound size={18} /></span>}
      <span className="side-account-text">
        <strong>{account?.name || t('Anmelden')}</strong>
        <small>{account?.type === 'offline' ? 'Cracked / Offline' : account ? t('Microsoft-Konto') : t('Microsoft oder Offline')}</small>
      </span>
      <ChevronDown size={15} />
    </button>
  </aside>;
}
