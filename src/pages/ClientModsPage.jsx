import React, { useEffect, useState } from 'react';
import {
  CheckCircle2, CircleAlert, Drumstick, Footprints, Gauge, Keyboard, LoaderCircle,
  MapPin, Plus, RefreshCw, Shield, Sun, Trash2, Download, ZoomIn
} from 'lucide-react';
import { t } from '../lib/i18n.js';
import { InstanceImage } from '../components/InstanceCards.jsx';
import '../styles/client-mods.css';

const api = window.carrot;
const cleanError = error => error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
export const clientFeatures = [
  { id: 'fullbright', icon: Sun, name: 'Fullbright', text: 'Alles ist hell, auch in Höhlen und in der Nacht.' },
  { id: 'appleSkin', icon: Drumstick, name: 'AppleSkin', text: 'Die originale AppleSkin-Mod: Sättigung, Erschöpfung und Essensvorschau an der Hungerleiste.' },
  { id: 'fpsDisplay', icon: Gauge, name: 'FPS-Anzeige', text: 'Zeigt die Bilder pro Sekunde oben links.' },
  { id: 'coordinates', icon: MapPin, name: 'Koordinaten', text: 'Zeigt Position, Blickrichtung und Biom oben links.' },
  { id: 'armorHud', icon: Shield, name: 'Rüstungsanzeige', text: 'Zeigt Rüstung und Haltbarkeit am linken Rand.' },
  { id: 'keystrokes', icon: Keyboard, name: 'Tastenanzeige', text: 'Zeigt W, A, S, D, Leertaste und Maustasten an.' },
  { id: 'toggleSprint', icon: Footprints, name: 'Dauer-Sprinten', text: 'Du sprintest automatisch, sobald du nach vorne läufst.' },
  { id: 'zoom', icon: ZoomIn, name: 'Zoom', text: 'Halte C gedrückt, um heranzuzoomen. Mit dem Mausrad änderst du die Stärke.' }
];
const defaults = { fullbright: true, appleSkin: true, fpsDisplay: true, coordinates: false, armorHud: true, keystrokes: false, toggleSprint: false, zoom: true };

const versionLabel = versions => versions.length > 4 ? `${versions[0]} – ${versions.at(-1)}` : versions.join(', ');

export default function ClientModsPage({ instances, running, busy, notify, onOpen, refreshKey }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [config, setConfig] = useState(defaults);
  const [working, setWorking] = useState('');
  const [newVersion, setNewVersion] = useState('');
  const load = () => api.getClientMod().then(next => { setState(next); setError(''); return next; }).catch(e => setError(cleanError(e)));
  useEffect(() => { load(); }, [refreshKey]);

  const bundle = state?.bundle;
  const versions = bundle?.versions || (bundle ? [bundle.minecraft] : []);
  const createVersion = versions.includes(newVersion) ? newVersion : bundle?.minecraft;
  const entries = state ? instances.map(instance => ({ instance, ...(state.instances.find(item => item.id === instance.id) || {}) })) : [];
  const compatible = entries.filter(entry => entry.compatible);
  const current = compatible.find(entry => entry.instance.id === selected) || compatible.find(entry => entry.installed) || compatible[0];
  useEffect(() => {
    if (current?.installed) setConfig(current.config);
  }, [current?.instance.id, current?.installed]);

  const act = async (label, action) => {
    setWorking(label);
    try { const next = await action(); if (next) setState(next); return true; }
    catch (e) { notify(cleanError(e), true); await load(); return false; }
    finally { setWorking(''); }
  };
  const toggle = async id => {
    const next = { ...config, [id]: !config[id] };
    setConfig(next);
    if (current?.installed) await act('', () => api.saveClientModConfig(current.instance.id, next));
  };
  const install = () => act('install', async () => {
    const next = await api.installClientMod(current.instance.id, config);
    notify(t('CarrotClient-Mods sind in „{0}“ installiert.', { 0: current.instance.name }));
    return next;
  });
  const remove = () => act('remove', async () => {
    const next = await api.removeClientMod(current.instance.id);
    notify(t('CarrotClient-Mods wurden aus „{0}“ entfernt.', { 0: current.instance.name }));
    return next;
  });
  const createInstance = () => act('create', async () => {
    const created = await api.createInstance({ name: 'CarrotClient ' + createVersion, version: createVersion, loader: 'fabric', color: 'clay' });
    setSelected(created.id);
    const next = await api.installClientMod(created.id, config);
    notify(t('„{0}“ wurde mit den CarrotClient-Mods erstellt.', { 0: created.name }));
    return next;
  });
  const isRunning = current && running.includes(current.instance.id);

  return <section className="launcher-page client-mods-page">
    <header className="cm-hero">
      <img className="hero-landscape" src="./instance-landscape.webp" alt="" />
      <div className="cm-hero-shade" />
      <div className="cm-hero-copy">
        <span className="pixel-label">{t('Eigene Client-Mods')}</span>
        <h1>{t('CarrotClient-Mods')}<span className="heading-dot">.</span></h1>
        <p>{t('Fullbright, AppleSkin, Zoom und mehr. Im Spiel öffnest du das Menü jederzeit mit Rechtsshift. Bei jedem Start werden die Mods automatisch aktualisiert.')}</p>
        <div className="cm-tags">
          <span>Fabric</span>
          <span>Minecraft {versions.length ? versionLabel(versions) : '…'}</span>
          {bundle?.available && <span>v{bundle.version}</span>}
          <span><kbd>⇧ {t('Rechts')}</kbd> {t('Menü')}</span>
          <span><kbd>C</kbd> {t('Zoom')}</span>
        </div>
      </div>
    </header>
    {error && <p className="form-error" role="alert">{t(error)}</p>}
    <div className="cm-layout">
      <section className="cm-features" aria-label={t('Funktionen')}>
        {clientFeatures.map(({ id, icon: Icon, name, text }) => <button key={id} className={`cm-feature ${config[id] ? 'on' : ''}`}
          role="switch" aria-checked={!!config[id]} onClick={() => toggle(id)} disabled={!!working && working !== ''}>
          <span className="cm-feature-icon"><Icon size={20} /></span>
          <span className="cm-feature-text"><strong>{t(name)}</strong><small>{t(text)}</small></span>
          <span className={`pixel-switch ${config[id] ? 'on' : ''}`}>{config[id] ? t('An') : t('Aus')}</span>
        </button>)}
      </section>
      <aside className="cm-install cc-panel">
        <h2>{t('Installation')}</h2>
        {!state ? <p className="cm-muted"><LoaderCircle size={15} className="spin" />{t('Wird geladen …')}</p> : <>
          {!bundle.available && <div className="info-note"><CircleAlert size={16} /><p>{t('Die Mod-Datei ist in dieser Entwicklerausgabe nicht enthalten. Sie wird beim Veröffentlichen automatisch gebaut.')}</p></div>}
          {compatible.length ? <>
            <label className="field">{t('Instanz')}
              <select value={current.instance.id} onChange={event => setSelected(event.target.value)} aria-label={t('Instanz für CarrotClient-Mods')}>
                {compatible.map(entry => <option key={entry.instance.id} value={entry.instance.id}>{entry.instance.name}{entry.installed ? ' ✓' : ''}</option>)}
              </select>
            </label>
            <button className="cm-instance" onClick={() => onOpen(current.instance)}>
              <InstanceImage instance={current.instance} className="instance-thumbnail" />
              <span><strong>{current.instance.name}</strong><small>{current.instance.version} · Fabric</small></span>
            </button>
            <ul className="cm-status">
              <li className={current.installed ? 'ok' : ''}>{current.installed ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
                {current.installed ? (current.outdated ? t('Installiert, Update verfügbar') : t('CarrotClient-Mods installiert')) : t('Noch nicht installiert')}</li>
              {current.installed && <li className={current.fabricApi ? 'ok' : ''}>{current.fabricApi ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
                {current.fabricApi ? t('Fabric API vorhanden') : t('Fabric API fehlt')}</li>}
              {config.appleSkin && !current.appleSkinAvailable && <li><CircleAlert size={15} />{t('AppleSkin gibt es nicht für Minecraft {0}', { 0: current.instance.version })}</li>}
              {current.installed && config.appleSkin && current.appleSkinAvailable && <li className={current.appleSkin ? 'ok' : ''}>{current.appleSkin ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
                {current.appleSkin ? t('AppleSkin vorhanden') : t('AppleSkin fehlt')}</li>}
            </ul>
            {isRunning && <p className="cm-muted">{t('Beende Minecraft, um die Mods zu ändern.')}</p>}
            <div className="cm-actions">
              {(!current.installed || current.outdated || !current.fabricApi || (config.appleSkin && current.appleSkinAvailable && !current.appleSkin)) && <button className="button primary" disabled={!bundle.available || !!working || busy || isRunning} onClick={install}>
                {working === 'install' ? <LoaderCircle size={16} className="spin" /> : current.installed ? <RefreshCw size={16} /> : <Download size={16} />}
                {current.installed ? (current.outdated ? t('Aktualisieren') : t('Fehlendes ergänzen')) : t('Installieren')}
              </button>}
              {current.installed && <button className="button secondary" disabled={!!working || busy || isRunning} onClick={remove}>
                {working === 'remove' ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}{t('Entfernen')}
              </button>}
            </div>
            {current.installed && <p className="cm-muted">{t('Änderungen an den Schaltern gelten beim nächsten Start. Im Spiel kannst du sie mit Rechtsshift ändern.')}</p>}
          </> : <p className="cm-muted">{t('Du hast noch keine Fabric-Instanz mit Minecraft {0}.', { 0: versionLabel(versions) })}</p>}
          {versions.length > 1 && <label className="field cm-version">{t('Minecraft-Version für die neue Instanz')}
            <select value={createVersion} onChange={event => setNewVersion(event.target.value)}>
              {[...versions].reverse().map(version => <option key={version} value={version}>{version}</option>)}
            </select>
          </label>}
          <button className="button secondary cm-create" disabled={!bundle.available || !!working || busy} onClick={createInstance}>
            {working === 'create' ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}{t('Neue CarrotClient-Instanz')}
          </button>
        </>}
      </aside>
    </div>
  </section>;
}
