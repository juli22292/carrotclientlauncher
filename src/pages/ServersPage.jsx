import React, { useState } from 'react';
import { ArrowDown, ArrowUp, LoaderCircle, Pencil, Play, Plus, RefreshCw, Server, Signal, Trash2, Users } from 'lucide-react';
import { Empty, PageHeader } from '../components/InstanceCards.jsx';
import Modal from '../components/Modal.jsx';
import { loaderName } from '../lib/loaders.js';
import { t } from '../lib/i18n.js';
import { cleanError } from '../lib/errors.js';
import { useServerStatus } from '../lib/use-server-status.js';
import '../styles/pages.css';

const api = window.carrot;

function ServerForm({ server, close, onSaved }) {
  const [name, setName] = useState(server?.name || ''), [address, setAddress] = useState(server?.address || '');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const saved = server ? await api.updateServer(server.id, { name, address }) : await api.addServer({ name, address });
      onSaved(saved);
    } catch (e) { setError(cleanError(e)); setBusy(false); }
  };
  return <Modal title={server ? t('Server bearbeiten') : t('Server hinzufügen')} subtitle={t('Gespeicherte Server erscheinen auch in der Mehrspieler-Liste deiner Instanzen.')}
    close={() => !busy && close()} form={{ onSubmit: submit }}
    footer={<footer className="modal-footer">
      <button type="button" className="button secondary" onClick={close} disabled={busy}>{t('Abbrechen')}</button>
      <button type="submit" className="button primary" disabled={busy || !address.trim()}>{busy ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}{t('Speichern')}</button>
    </footer>}>
    <label className="field">{t('Name')}<input value={name} maxLength={40} placeholder={t('Zum Beispiel: Freunde-Server')} onChange={e => setName(e.target.value)} /></label>
    <label className="field">{t('Serveradresse')}<input value={address} maxLength={255} required placeholder="play.example.net" onChange={e => setAddress(e.target.value)} /></label>
    {error && <p className="form-error" role="alert">{t(error)}</p>}
  </Modal>;
}

export default function ServersPage({ servers, instances, selected, onSelect, disabled, onJoin, notify, run }) {
  const [form, setForm] = useState(null), [refresh, setRefresh] = useState(0);
  const status = useServerStatus(servers, refresh);
  const remove = server => run(async () => { await api.removeServer(server.id); notify(t('„{0}“ wurde entfernt.', { 0: server.name })); });
  return <section className="launcher-page servers-page">
    <PageHeader title="Server">
      <select aria-label={t('Instanz zum Beitreten')} value={selected?.id || ''} onChange={e => onSelect(e.target.value)} disabled={!instances.length}>
        {!instances.length && <option value="">{t('Keine Instanz')}</option>}
        {instances.map(item => <option key={item.id} value={item.id}>{item.name} · {loaderName(item.loader)} {item.version}</option>)}
      </select>
      <button className="button secondary compact" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} />{t('Aktualisieren')}</button>
      <button className="button primary compact" onClick={() => setForm({})}><Plus size={17} />{t('Server hinzufügen')}</button>
    </PageHeader>
    <p className="page-lead">{t('Mit „Beitreten“ startet die gewählte Instanz und verbindet sich direkt mit dem Server.')}</p>
    {!servers.length ? <Empty icon={Server} title="Noch keine Server gespeichert" text="Füge die Adresse eines Servers hinzu, um ihn mit einem Klick zu betreten.">
      <button className="button primary" onClick={() => setForm({})}><Plus size={17} />{t('Server hinzufügen')}</button>
    </Empty> : <div className="server-list">
      {servers.map((server, index) => {
        const info = status[server.id];
        return <article className="server-row" key={server.id}>
          {info?.favicon ? <img className="server-icon" src={info.favicon} alt="" /> : <span className="server-icon empty"><Server size={22} /></span>}
          <div className="server-main">
            <div className="server-title"><h3>{server.name}</h3><code>{server.address}</code></div>
            <p className="server-motd">{info?.online ? info.motd || t('Keine Beschreibung') : info?.loading ? t('Wird geprüft …') : info?.error || t('Offline')}</p>
          </div>
          <div className="server-meta">
            {info?.online ? <>
              <span className="server-online"><i />{t('Online')}</span>
              <span><Users size={13} />{info.players.online}/{info.players.max}</span>
              <span><Signal size={13} />{info.latency ?? '–'} ms</span>
              {info.version && <span className="server-version" title={info.version}>{info.version}</span>}
            </> : <span className="server-offline"><i />{info?.loading ? '…' : t('Offline')}</span>}
          </div>
          <div className="server-actions">
            <button className="icon-button" title={t('Nach oben')} aria-label={t('Nach oben')} disabled={index === 0} onClick={() => run(() => api.moveServer(server.id, -1))}><ArrowUp size={16} /></button>
            <button className="icon-button" title={t('Nach unten')} aria-label={t('Nach unten')} disabled={index === servers.length - 1} onClick={() => run(() => api.moveServer(server.id, 1))}><ArrowDown size={16} /></button>
            <button className="icon-button" title={t('Bearbeiten')} aria-label={t('Bearbeiten')} onClick={() => setForm({ server })}><Pencil size={16} /></button>
            <button className="icon-button" title={t('Entfernen')} aria-label={t('Entfernen')} onClick={() => remove(server)}><Trash2 size={16} /></button>
            <button className="button primary compact" disabled={disabled || !selected} onClick={() => onJoin(server)}><Play size={15} fill="currentColor" />{t('Beitreten')}</button>
          </div>
        </article>;
      })}
    </div>}
    {form && <ServerForm server={form.server} close={() => setForm(null)} onSaved={saved => { setForm(null); notify(t('„{0}“ wurde gespeichert.', { 0: saved.name })); }} />}
  </section>;
}
