import React, { useEffect, useState } from 'react';
import { Check, LoaderCircle, Plus, ShieldCheck } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import LoaderPicker from '../components/LoaderPicker.jsx';
import { InstanceImage } from '../components/InstanceCards.jsx';
import { loaderName } from '../lib/loaders.js';
import { t } from '../lib/i18n.js';
import { cleanError } from '../lib/errors.js';

export default function CreateInstanceModal({
  close,
  versions,
  versionError,
  retry,
  onCreate,
  settings
}) {
  const [name, setName] = useState(''),
    [loader, setLoader] = useState('vanilla'),
    [loaderVersion, setLoaderVersion] = useState(''),
    [loaderReady, setLoaderReady] = useState(true),
    [version, setVersion] = useState(''),
    [color, setColor] = useState('moss'),
    [snapshots, setSnapshots] = useState(settings.snapshots),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    if (versions && !version) setVersion(versions.latest.release);
  }, [versions]);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onCreate({
        name,
        loader,
        loaderVersion,
        version,
        color
      });
    } catch (e) {
      setError(cleanError(e));
      setBusy(false);
    }
  };
  return <Modal wide title={t("Neue Instanz erstellen")} subtitle={t("Wähle einen Namen, die Spielversion und einen Modloader.")} close={() => {
    if (!busy) close();
  }} footer={<footer className="modal-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>{t("Abbrechen")}</button><button type="submit" className="button primary" disabled={busy || !name.trim() || !version || !loaderReady}>{busy ? <LoaderCircle className="spin" size={16} /> : <Plus size={17} />}{t(" Instanz erstellen")}</button></footer>} form={{
    onSubmit: submit
  }}><><div className="create-preview"><InstanceImage /><div><h3>{name || t("Neue Instanz")}</h3><p>{version || t("Version auswählen")} · {loaderName(loader)}</p><div className="color-picker" aria-label={t("Instanzfarbe")}>{['moss', 'clay', 'lake', 'plum'].map(c => <button type="button" aria-label={t("Farbe {0}", {
              0: c
            })} aria-pressed={color === c} key={c} className={`${c} ${color === c ? 'selected' : ''}`} onClick={() => setColor(c)}>{color === c && <Check size={13} />}</button>)}</div></div></div><label className="field">{t("Name der Instanz")}<input placeholder={t("Zum Beispiel: Meine Survival-Welt")} value={name} maxLength={40} required onChange={e => setName(e.target.value)} autoFocus /></label><label className="field">{t("Minecraft-Version")}<select required aria-label={t("Minecraft-Version")} value={version} onChange={e => {
          setVersion(e.target.value);
          setLoaderVersion('');
        }} disabled={!versions}><option value="">{versionError ? t("Versionen nicht verfügbar") : t("Versionen werden geladen …")}</option>{versions?.versions.filter(v => v.type === 'release' || snapshots).map(v => <option key={v.id} value={v.id}>{v.id}{v.id === versions.latest.release ? t(" · Neueste Version") : ''}{v.type === 'snapshot' ? ' · Snapshot' : ''}</option>)}</select></label>{versionError && <div className="form-error">{t(versionError)}<button type="button" className="text-button" onClick={retry}>{t("Erneut laden")}</button></div>}<label className="checkbox-label"><input type="checkbox" checked={snapshots} onChange={e => {
          setSnapshots(e.target.checked);
          if (!e.target.checked) setVersion(versions?.latest.release || '');
        }} />{t(" Snapshots anzeigen")}</label><LoaderPicker gameVersion={version} loader={loader} loaderVersion={loaderVersion} onChange={(l, v) => {
        setLoader(l);
        setLoaderVersion(v);
      }} onAvailability={setLoaderReady} /><p className="create-footnote"><ShieldCheck size={14} />{t(" Minecraft und Java werden beim ersten Start geladen.")}</p>{error && <p className="form-error" role="alert">{t(error)}</p>}</></Modal>;
}
