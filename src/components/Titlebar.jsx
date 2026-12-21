import React from 'react';
import { ArrowUpCircle, Minus, Square, X } from 'lucide-react';
import { t } from '../lib/i18n.js';
import { PixelCarrot } from './Pixel.jsx';

const api = window.carrot;

export default function Titlebar({ title, version, locale, savingLanguage, onLanguage, update, onUpdate }) {
  const updateReady = update && ['available', 'downloading', 'downloaded', 'ready'].includes(update.status);
  return <header className="topbar">
    <div className="topbar-brand"><PixelCarrot size={24} /><strong>carrot<span>client</span></strong></div>
    <div className="topbar-title" title={title}>{title}</div>
    <div className="topbar-right">
      {updateReady && <button className="topbar-update" onClick={onUpdate}><ArrowUpCircle size={15} />{t('Update')}</button>}
      <span className="topbar-version">v{version}</span>
      <select className="topbar-language" aria-label={t('Sprache auswählen')} value={locale} disabled={savingLanguage} onChange={event => onLanguage(event.target.value)}>
        <option value="de">DE</option><option value="en">EN</option>
      </select>
      <div className="topbar-window">
        <button onClick={() => api.windowAction('minimize')} aria-label={t('Minimieren')}><Minus size={15} /></button>
        <button onClick={() => api.windowAction('maximize')} aria-label={t('Maximieren')}><Square size={12} /></button>
        <button className="close" onClick={() => api.windowAction('close')} aria-label={t('Fenster schließen')}><X size={16} /></button>
      </div>
    </div>
  </header>;
}
