import React, { useEffect, useRef, useState } from 'react';
import {
  Check, Cpu, FolderOpen, Languages, LoaderCircle, Monitor, RefreshCw, ShieldCheck, UserRound, X
} from 'lucide-react';
import { AccountSettings } from '../modals/AccountModal.jsx';
import { UpdateSettings } from '../components/Updates.jsx';
import { getLocale, t } from '../lib/i18n.js';
import { useUpdateInteraction } from '../lib/update-interaction.js';
import '../styles/settings-layout.css';

const api = window.carrot;

const sections = [
  { id: 'language', title: 'Sprache & Oberfläche', icon: Languages },
  { id: 'profile', title: 'Dein Spielprofil', icon: UserRound },
  { id: 'performance', title: 'Leistung & Java', icon: Cpu },
  { id: 'game', title: 'Spiel & Launcher', icon: Monitor },
  { id: 'backups', title: 'Sicherungen', icon: ShieldCheck },
  { id: 'files', title: 'Deine Dateien', icon: FolderOpen },
  { id: 'updates', title: 'Launcher-Updates', icon: RefreshCw }
];

function SettingsCard({ section, description, children }) {
  const { title, icon: Icon } = sections.find(item => item.id === section);

  return (
    <section className="settings-section">
      <header className="settings-section-title">
        <Icon size={20} aria-hidden="true" />
        <div>
          <h2>{t(title)}</h2>
          {description && <p>{t(description)}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function Toggle({ title, text, value, onChange, disabled }) {
  return (
    <div className="setting-block toggle-setting">
      <div>
        <h3>{t(title)}</h3>
        <p>{t(text)}</p>
      </div>
      <button
        type="button"
        role="switch"
        className={`toggle ${value ? 'on' : ''}`}
        aria-label={t(title)}
        aria-checked={value}
        disabled={disabled}
        onClick={() => onChange(!value)}
      >
        <span />
      </button>
    </div>
  );
}

export default function SettingsPage({
  data,
  notify,
  run,
  onAccount,
  updateState,
  onUpdateState,
  gameBusy,
  onLanguage,
  requestedSection
}) {
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const workspace = useRef(null);
  const widthInput = useRef(null);
  const heightInput = useRef(null);
  const settings = { ...data.settings, ...draft };
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== data.settings[key])
  );
  const changed = Object.keys(changes).length > 0;
  useUpdateInteraction(changed || busy);
  const maxMemory = Math.max(
    data.settings.memory,
    Math.min(16384, Math.floor(data.totalMemory / 1024) * 1024)
  );

  function update(key, value) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  function save() {
    if (!changed || busy || !widthInput.current.reportValidity() || !heightInput.current.reportValidity()) return;

    return run(async () => {
      setBusy(true);
      try {
        const result = await api.saveSettings(changes);
        if ('jvmArgs' in changes && (result.jvmArgs || '') !== changes.jvmArgs.trim()) {
          setDraft(current => ({ ...current, jvmArgs: changes.jvmArgs }));
          throw new Error('Die JVM-Argumente sind ungültig. Jedes Argument muss mit „-“ beginnen.');
        }
        notify(t('Deine Einstellungen sind gespeichert.'));
      } finally {
        setBusy(false);
      }
    });
  }

  function jumpTo(section) {
    const target = workspace.current.querySelector(`#settings-${section}`);
    if (!target) return;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    target.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (requestedSection) jumpTo(requestedSection);
  }, [requestedSection]);

  const renderSection = {
    language: (
      <SettingsCard section="language">
        <div className="setting-block language-setting">
          <label className="field">
            {t('Sprache')}
            <select
              aria-label={t('Sprache in den Einstellungen')}
              value={getLocale()}
              onChange={event => onLanguage(event.target.value)}
            >
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
          </label>
          <p>{t('Wird sofort übernommen und für den nächsten Start gespeichert.')}</p>
        </div>
      </SettingsCard>
    ),
    profile: <AccountSettings data={data} onAccount={onAccount} />,
    performance: (
      <SettingsCard section="performance">
        <div className="setting-block">
          <div className="setting-line">
            <label htmlFor="launcher-memory">{t('Arbeitsspeicher')}</label>
            <output className="memory-value" htmlFor="launcher-memory">
              {(settings.memory / 1024).toLocaleString(getLocale(), {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1
              })} <small>GB</small>
            </output>
          </div>
          <input
            id="launcher-memory"
            className="range"
            type="range"
            min="1024"
            max={maxMemory}
            step="512"
            value={settings.memory}
            disabled={busy}
            onChange={event => update('memory', event.target.valueAsNumber)}
          />
          <div className="range-labels">
            <span>1 GB</span>
            <span>{Math.floor(data.totalMemory / 1024)}{t(' GB auf deinem PC verfügbar')}</span>
          </div>
          <p>{t('4 GB sind ein guter Anfang. Größere Mod-Sammlungen brauchen häufig 6–8 GB.')}</p>
        </div>
        <div className="setting-block">
          <div className="field">
            <label htmlFor="launcher-java">{t('Java-Laufzeit')}</label>
            <div className="input-button">
              <input
                id="launcher-java"
                placeholder={t('Automatisch · passende Version herunterladen')}
                maxLength={999}
                value={settings.javaPath}
                disabled={busy}
                onChange={event => update('javaPath', event.target.value)}
              />
              <button
                className="button secondary compact"
                disabled={busy}
                onClick={() => run(async () => {
                  const path = await api.chooseJava();
                  if (path) update('javaPath', path);
                })}
              >
                <FolderOpen size={16} aria-hidden="true" />{t(' Auswählen')}
              </button>
            </div>
          </div>
          {settings.javaPath && (
            <button className="text-button automatic-java" disabled={busy} onClick={() => update('javaPath', '')}>
              {t('Wieder automatisch verwalten')}
            </button>
          )}
          <p>{t('Der Launcher lädt die passende Eclipse-Temurin-Laufzeit automatisch, wenn sie fehlt.')}</p>
        </div>
        <div className="setting-block">
          <label className="field">
            {t('Zusätzliche JVM-Argumente')}
            <input
              value={settings.jvmArgs || ''}
              maxLength={2000}
              spellCheck={false}
              disabled={busy}
              placeholder={t('Zum Beispiel: -XX:+UseG1GC')}
              onChange={event => update('jvmArgs', event.target.value)}
            />
          </label>
          <p>{t('Für alle Instanzen ohne eigene Werte. Jedes Argument beginnt mit „-“. Einzelne Instanzen stellst du in ihren Einstellungen unter „Leistung & Start“ ein.')}</p>
        </div>
      </SettingsCard>
    ),
    game: (
      <SettingsCard section="game">
        <div className="setting-block">
          <fieldset className="resolution-setting">
            <legend className="field-label">{t('Fenstergröße beim Start')}</legend>
            <div className="resolution-inputs">
              <label>
                <input
                  type="number"
                  min="480"
                  max="7680"
                  value={settings.width}
                  ref={widthInput}
                  required
                  disabled={busy}
                  onChange={event => update('width', event.target.value === '' ? '' : event.target.valueAsNumber)}
                />
                <span>{t('Breite')}</span>
              </label>
              <X size={15} aria-hidden="true" />
              <label>
                <input
                  type="number"
                  min="480"
                  max="7680"
                  value={settings.height}
                  ref={heightInput}
                  required
                  disabled={busy}
                  onChange={event => update('height', event.target.value === '' ? '' : event.target.valueAsNumber)}
                />
                <span>{t('Höhe')}</span>
              </label>
              <span>px</span>
            </div>
          </fieldset>
        </div>
        <Toggle
          title="Launcher beim Spielen minimieren"
          text="Minimiert den Launcher, sobald Minecraft gestartet wurde."
          value={settings.minimizeOnLaunch}
          disabled={busy}
          onChange={value => update('minimizeOnLaunch', value)}
        />
        <Toggle
          title="Discord-Aktivität anzeigen"
          text="Zeigt im geöffneten Discord dein Hauptmenü oder die laufende Minecraft-Version."
          value={settings.discordRichPresence}
          disabled={busy}
          onChange={value => update('discordRichPresence', value)}
        />
        <Toggle
          title="Snapshots anzeigen"
          text="Experimentelle Minecraft-Versionen in der Versionsauswahl anbieten."
          value={settings.snapshots}
          disabled={busy}
          onChange={value => update('snapshots', value)}
        />
      </SettingsCard>
    ),
    backups: (
      <SettingsCard section="backups">
        <Toggle
          title="Automatische Backups"
          text="Sichert Spieldaten vor Mod-Installationen, Updates und Versionswechseln. Die letzten fünf automatischen Sicherungen bleiben erhalten; manuelle Backups werden nicht automatisch gelöscht."
          value={settings.autoBackup !== false}
          disabled={busy}
          onChange={value => update('autoBackup', value)}
        />
      </SettingsCard>
    ),
    files: (
      <SettingsCard section="files" description="Instanzen, Mods und Spielstände.">
        <div className="setting-block folder-setting">
          <code>{data.root}</code>
          <button className="button secondary compact" onClick={() => run(() => api.openFolder())}>
            <FolderOpen size={15} aria-hidden="true" />{t(' Ordner öffnen')}
          </button>
        </div>
      </SettingsCard>
    ),
    updates: <UpdateSettings state={updateState} run={run} onState={onUpdateState} gameBusy={gameBusy} />
  };
  const visibleSections = sections.filter(section => section.id !== 'updates' || updateState);

  return (
    <div className="settings-workspace" ref={workspace}>
      <header className="settings-toolbar">
        <h1>{t('Launcher-Einstellungen')}</h1>
        <div className="settings-actions">
          {changed && <button className="text-button" disabled={busy} onClick={() => setDraft({})}>{t('Verwerfen')}</button>}
          <button className="button primary compact" disabled={!changed || busy} onClick={save}>
            {busy ? <LoaderCircle size={16} className="spin" /> : <Check size={17} aria-hidden="true" />}
            {t(' Änderungen speichern')}
          </button>
        </div>
      </header>

      <nav className="settings-index" aria-label={t('Einstellungsbereiche')}>
        {visibleSections.map(({ id, title, icon: Icon }) => (
          <button key={id} type="button" aria-controls={`settings-${id}`} onClick={() => jumpTo(id)}>
            <Icon size={17} aria-hidden="true" />
            {t(title)}
          </button>
        ))}
      </nav>

      <div className="settings-content">
        {visibleSections.map(({ id, title }) => (
          <div className="settings-anchor" key={id} id={`settings-${id}`} role="region" aria-label={t(title)} tabIndex={-1}>
            {renderSection[id]}
          </div>
        ))}
        <div className="about-launcher">
          <img src="./carrot.svg" alt="" />
          <div>
            <h3>CarrotClientLauncher <span>v{data.appVersion} · Beta</span></h3>
            <p>{t('Ein unabhängiges Community-Projekt. Nicht mit Mojang oder Microsoft verbunden.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
