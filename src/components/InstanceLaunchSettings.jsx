import React, { useEffect, useState } from 'react';
import { Check, FolderOpen, RotateCcw } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';

const api = window.carrot;
const gb = value => (value / 1024).toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fromInstance = (saved = {}) => ({
  memory: saved.memory ?? null,
  javaPath: saved.javaPath || '',
  width: saved.width ?? null,
  height: saved.height ?? null,
  jvmArgs: saved.jvmArgs || ''
});

// Start settings of one instance. Every value that is left empty uses the launcher settings.
export default function InstanceLaunchSettings({ instance, settings, totalMemory, disabled, run, notify }) {
  const [draft, setDraft] = useState(() => fromInstance(instance.settings));
  useEffect(() => setDraft(fromInstance(instance.settings)), [instance.settings]);
  const saved = fromInstance(instance.settings);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const custom = Object.values(saved).some(value => value !== null && value !== '');
  const maxMemory = Math.max(draft.memory || 0, Math.min(32768, Math.floor((totalMemory || 8192) / 1024) * 1024));
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }));
  const ownSize = draft.width !== null;
  const sizeValid = !ownSize || [draft.width, draft.height].every(value => Number.isInteger(value) && value >= 480 && value <= 7680);

  const save = value => run(async () => {
    const next = {};
    if (value.memory) next.memory = value.memory;
    if (value.javaPath.trim()) next.javaPath = value.javaPath.trim();
    if (value.width !== null) { next.width = value.width; next.height = value.height; }
    if (value.jvmArgs.trim()) next.jvmArgs = value.jvmArgs.trim();
    const result = await api.updateInstance(instance.id, { settings: next });
    const stored = fromInstance(result.settings);
    if (value.jvmArgs.trim() && !stored.jvmArgs) throw new Error('Die JVM-Argumente sind ungültig. Jedes Argument muss mit „-“ beginnen.');
    notify(Object.keys(next).length ? 'Starteinstellungen gespeichert.' : 'Die Instanz nutzt wieder die Launcher-Einstellungen.');
  });

  return <section className="instance-settings-card instance-launch-settings">
    <div className="launch-settings-head">
      <div>
        <h2>{t('Leistung & Start')}</h2>
        <p>{t('Gilt nur für diese Instanz. Leere Felder nutzen die Launcher-Einstellungen.')}</p>
      </div>
      {custom && <span className="launch-settings-badge">{t('Eigene Werte')}</span>}
    </div>

    <label className="check-line">
      <input type="checkbox" checked={draft.memory !== null} disabled={disabled}
        onChange={event => update('memory', event.target.checked ? settings.memory : null)} />
      {t('Eigener Arbeitsspeicher')}
      <output>{gb(draft.memory ?? settings.memory)} GB</output>
    </label>
    {draft.memory !== null && <input className="range" type="range" min="1024" max={maxMemory} step="512" value={draft.memory}
      aria-label={t('Arbeitsspeicher dieser Instanz')} disabled={disabled} onChange={event => update('memory', event.target.valueAsNumber)} />}

    <div className="field">
      <label htmlFor={`java-${instance.id}`}>{t('Java-Laufzeit')}</label>
      <div className="input-button">
        <input id={`java-${instance.id}`} maxLength={999} value={draft.javaPath} disabled={disabled}
          placeholder={settings.javaPath || t('Wie im Launcher · automatisch')} onChange={event => update('javaPath', event.target.value)} />
        <button type="button" className="button secondary compact" disabled={disabled} onClick={() => run(async () => {
          const path = await api.chooseJava();
          if (path) update('javaPath', path);
        })}><FolderOpen size={15} />{t(' Auswählen')}</button>
      </div>
    </div>

    <label className="check-line">
      <input type="checkbox" checked={ownSize} disabled={disabled}
        onChange={event => setDraft(current => ({ ...current, width: event.target.checked ? settings.width : null, height: event.target.checked ? settings.height : null }))} />
      {t('Eigene Fenstergröße')}
      <output>{ownSize ? `${draft.width || '?'} × ${draft.height || '?'}` : `${settings.width} × ${settings.height}`}</output>
    </label>
    {ownSize && <div className="resolution-inputs">
      <label><input type="number" min="480" max="7680" value={draft.width ?? ''} disabled={disabled} aria-label={t('Breite')}
        onChange={event => update('width', event.target.value === '' ? '' : event.target.valueAsNumber)} /><span>{t('Breite')}</span></label>
      <span>×</span>
      <label><input type="number" min="480" max="7680" value={draft.height ?? ''} disabled={disabled} aria-label={t('Höhe')}
        onChange={event => update('height', event.target.value === '' ? '' : event.target.valueAsNumber)} /><span>{t('Höhe')}</span></label>
    </div>}

    <label className="field">{t('Zusätzliche JVM-Argumente')}
      <input value={draft.jvmArgs} maxLength={2000} disabled={disabled} spellCheck={false}
        placeholder={settings.jvmArgs || t('Zum Beispiel: -XX:+UseG1GC')} onChange={event => update('jvmArgs', event.target.value)} />
    </label>

    <div className="modal-row-actions">
      <button className="button secondary compact" disabled={disabled || !changed || !sizeValid} onClick={() => save(draft)}><Check size={15} />{t('Speichern')}</button>
      {custom && <button className="text-button" disabled={disabled} onClick={() => save(fromInstance())}><RotateCcw size={14} />{t('Launcher-Einstellungen verwenden')}</button>}
    </div>
  </section>;
}
