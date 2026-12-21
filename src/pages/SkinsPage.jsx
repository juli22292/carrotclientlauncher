import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Eye, Footprints, Hand, LoaderCircle, LogIn, Plus, RotateCcw, RotateCw, Shirt, Trash2, Upload } from 'lucide-react';
import SkinViewer from '../components/SkinViewer.jsx';
import { Empty, PageHeader } from '../components/InstanceCards.jsx';
import { skinFront } from '../lib/skin-front.js';
import { t } from '../lib/i18n.js';
import '../styles/pages.css';

const api = window.carrot;

function LibraryCard({ entry, active, canApply, busy, onPreview, onApply, onVariant, onRemove }) {
  const [image, setImage] = useState(null);
  useEffect(() => { skinFront(entry.texture, entry.variant === 'slim').then(setImage); }, [entry.texture, entry.variant]);
  return <article className={`skin-card ${active ? 'previewing' : ''}`}>
    <button className="skin-card-preview" onClick={onPreview} title={t('Vorschau')}>{image && <img src={image} alt="" />}</button>
    <strong title={entry.name}>{entry.name}</strong>
    <div className="skin-variant" role="group" aria-label={t('Armmodell')}>
      {['classic', 'slim'].map(variant => <button key={variant} aria-pressed={entry.variant === variant} onClick={() => onVariant(variant)}>{variant === 'slim' ? t('Schmal') : t('Klassisch')}</button>)}
    </div>
    <div className="skin-card-actions">
      <button className="button primary compact" disabled={!canApply || busy} onClick={onApply}><Upload size={14} />{t('Anwenden')}</button>
      <button className="icon-button" title={t('Entfernen')} aria-label={t('Entfernen')} disabled={busy} onClick={onRemove}><Trash2 size={15} /></button>
    </div>
  </article>;
}

export default function SkinsPage({ account, profile, fallback, loading, onProfile, onAccount, notify, run }) {
  const [library, setLibrary] = useState([]), [preview, setPreview] = useState(null), [busy, setBusy] = useState(false);
  const [animation, setAnimation] = useState('idle'), [rotate, setRotate] = useState(false);
  const microsoft = account && account.type !== 'offline';
  useEffect(() => { api.getSkinLibrary().then(setLibrary).catch(() => setLibrary([])); }, []);
  const work = async action => { setBusy(true); try { return await run(action); } finally { setBusy(false); } };
  const shown = preview ? { texture: preview.texture, slim: preview.variant === 'slim', cape: null }
    : profile?.skin ? { texture: profile.skin.texture, slim: profile.skin.variant === 'slim', cape: profile.capes?.find(c => c.active)?.texture || null }
    : { texture: fallback?.texture, slim: !!fallback?.slim, cape: null };
  const add = () => work(async () => {
    const entry = await api.addSkinFile();
    if (!entry) return;
    setLibrary(list => [entry, ...list]);
    setPreview(entry);
    notify(t('„{0}“ wurde zur Sammlung hinzugefügt.', { 0: entry.name }));
  });
  const apply = entry => work(async () => {
    const next = await api.applySkin(entry.id);
    onProfile(next); setPreview(null);
    notify(t('Dein Skin wurde geändert. Im Spiel siehst du ihn nach dem nächsten Beitritt.'));
  });
  const variant = (entry, value) => run(async () => {
    const saved = await api.updateSkinEntry(entry.id, { variant: value });
    setLibrary(list => list.map(item => item.id === entry.id ? { ...item, ...saved } : item));
    if (preview?.id === entry.id) setPreview(current => ({ ...current, variant: value }));
  });
  const remove = entry => run(async () => {
    await api.removeSkinEntry(entry.id);
    setLibrary(list => list.filter(item => item.id !== entry.id));
    if (preview?.id === entry.id) setPreview(null);
  });
  return <section className="launcher-page skins-page">
    <PageHeader title="Skins">
      <button className="button secondary compact" onClick={() => run(() => api.openExternal('https://www.minecraftskins.com/'))}><ExternalLink size={16} />{t('Skins finden')}</button>
      <button className="button primary compact" disabled={busy} onClick={add}><Plus size={17} />{t('Skin hinzufügen')}</button>
    </PageHeader>
    <div className="skins-layout">
      <section className="skin-stage">
        <div className="skin-stage-label">{preview ? t('Vorschau: {0}', { 0: preview.name }) : microsoft ? t('Aktueller Skin') : t('Standard-Skin')}</div>
        {loading && !preview ? <div className="skin-stage-loading"><LoaderCircle className="spin" size={22} /></div>
          : <SkinViewer skin={shown.texture} slim={shown.slim} cape={shown.cape} width={300} height={420} animation={animation} rotate={rotate} />}
        <div className="skin-stage-tools">
          <button aria-pressed={animation === 'idle'} onClick={() => setAnimation('idle')} title={t('Stehen')}><Shirt size={15} /></button>
          <button aria-pressed={animation === 'walk'} onClick={() => setAnimation('walk')} title={t('Gehen')}><Footprints size={15} /></button>
          <button aria-pressed={animation === 'wave'} onClick={() => setAnimation('wave')} title={t('Winken')}><Hand size={15} /></button>
          <button aria-pressed={rotate} onClick={() => setRotate(value => !value)} title={t('Drehen')}><RotateCw size={15} /></button>
          {preview && <button onClick={() => setPreview(null)} title={t('Vorschau beenden')}><Eye size={15} /></button>}
        </div>
        {microsoft ? profile && <div className="skin-account">
          <div className="skin-variant" role="group" aria-label={t('Armmodell')}>
            {['classic', 'slim'].map(value => <button key={value} disabled={busy || !profile.skin?.texture} aria-pressed={(profile.skin?.variant || 'classic') === value}
              onClick={() => work(async () => onProfile(await api.changeSkinVariant(value)))}>{value === 'slim' ? t('Schmal') : t('Klassisch')}</button>)}
          </div>
          <button className="button secondary compact" disabled={busy || !profile.skin} onClick={() => work(async () => { onProfile(await api.resetSkin()); notify(t('Dein Skin wurde zurückgesetzt.')); })}><RotateCcw size={15} />{t('Zurücksetzen')}</button>
          {profile.capes.length > 0 && <label className="field">{t('Cape')}
            <select value={profile.capes.find(c => c.active)?.id || ''} disabled={busy} onChange={e => work(async () => onProfile(await api.selectCape(e.target.value)))}>
              <option value="">{t('Kein Cape')}</option>
              {profile.capes.map(cape => <option key={cape.id} value={cape.id}>{cape.alias}</option>)}
            </select>
          </label>}
        </div> : <div className="skin-offline">
          <p>{t('Skins lassen sich nur mit einem Microsoft-Konto ändern. Deine Sammlung kannst du trotzdem anlegen und ansehen.')}</p>
          <button className="button secondary compact" onClick={onAccount}><LogIn size={15} />{t('Anmelden')}</button>
        </div>}
      </section>
      <section className="skin-library">
        <div className="section-heading"><h2>{t('Deine Sammlung')}</h2><span className="skin-count">{library.length}</span></div>
        {!library.length ? <Empty icon={Shirt} title="Noch keine Skins gespeichert" text="Füge eine 64×64-PNG-Datei hinzu, um sie anzusehen und mit einem Klick zu verwenden.">
          <button className="button primary" onClick={add}><Plus size={17} />{t('Skin hinzufügen')}</button>
        </Empty> : <div className="skin-grid">
          {library.map(entry => <LibraryCard key={entry.id} entry={entry} active={preview?.id === entry.id} canApply={microsoft} busy={busy}
            onPreview={() => setPreview(entry)} onApply={() => apply(entry)} onVariant={value => variant(entry, value)} onRemove={() => remove(entry)} />)}
        </div>}
        {preview && microsoft && <p className="skin-hint"><Check size={14} />{t('„Anwenden“ lädt den Skin zu deinem Minecraft-Konto hoch.')}</p>}
      </section>
    </div>
  </section>;
}
