import React from 'react';
import { ArrowUpRight, Check, CircleAlert, Clock3, Download, LoaderCircle, RefreshCw } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';

const noticeStates = ['available', 'downloading', 'downloaded', 'installing'];
const activeStates = ['checking', 'available', 'downloading', 'downloaded', 'installing'];
const versionText = (message, state) => t(message, { 0: state.version });
const formatMB = bytes => (bytes / (1024 * 1024)).toLocaleString(getLocale(), {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

function updateMessage(state, gameBusy = false) {
  switch (state.status) {
    case 'disabled':
      return t(state.disabledReason === 'portable'
        ? 'Automatische Updates sind für die installierte Ausgabe verfügbar.'
        : 'Updates sind in diesem Test- oder Entwicklungsmodus deaktiviert.');
    case 'checking':
      return t('Neue Versionen werden gesucht …');
    case 'current':
      return t('Dein Launcher ist auf dem neuesten Stand.');
    case 'available':
      return versionText('Der Download von Version {0} startet automatisch.', state);
    case 'downloading':
      return versionText('Version {0} wird heruntergeladen …', state);
    case 'downloaded':
      if (state.error) return t(state.error);
      return t(gameBusy
        ? 'Das Update wird nach dem Spielen und nach laufenden Vorgängen automatisch installiert.'
        : 'Das Update ist bereit und wird installiert, sobald der Launcher frei ist.');
    case 'installing':
      return t('Das Update wird installiert. Der Launcher startet danach neu.');
    case 'error':
      return t(state.error || 'Die Update-Prüfung ist fehlgeschlagen.');
    default:
      return t('Die automatische Update-Prüfung startet gleich.');
  }
}

export function UpdateNotice({ state, open }) {
  if (!state?.enabled || !noticeStates.includes(state.status)) return null;
  const text = state.status === 'downloading'
    ? t('Update wird geladen · {0} %', { 0: Math.round(state.progress) })
    : updateMessage(state);
  return (
    <div className="update-notice">
      <Download size={18} aria-hidden="true" />
      <span role="status" aria-live={state.status === 'downloading' ? 'off' : 'polite'}>{text}</span>
      <button className="text-button" onClick={open}>{t('Update anzeigen')} <ArrowUpRight size={15} /></button>
    </div>
  );
}

function UpdateProgress({ state }) {
  const progress = Math.round(state.progress || 0);
  return (
    <>
      <div className="progress-track" role="progressbar" aria-label={t('Launcher-Update')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <i style={{ width: progress + '%' }} />
      </div>
      <p className="update-size">
        {state.total > 0 && <>{formatMB(state.transferred)} / {formatMB(state.total)} MB · </>}
        {progress} %
      </p>
    </>
  );
}

export function UpdateSettings({ state, run, onState, gameBusy }) {
  if (!state) return null;
  const active = activeStates.includes(state.status);
  const failed = state.status === 'error' || Boolean(state.error);
  let StatusIcon = RefreshCw;
  if (state.status === 'current') StatusIcon = Check;
  else if (failed) StatusIcon = CircleAlert;
  else if (state.status === 'downloaded') StatusIcon = Clock3;
  else if (active) StatusIcon = LoaderCircle;

  const check = () => run(async () => onState(await window.carrot.checkForUpdates()));

  return (
    <section className="settings-section" id="launcher-updates">
      <div className="settings-section-title">
        <RefreshCw size={20} aria-hidden="true" />
        <div>
          <h2>{t('Launcher-Updates')}</h2>
          {state.enabled && <p>{t('Der Launcher sucht beim Start nach Updates und installiert sie automatisch.')}</p>}
        </div>
      </div>
      <div className="setting-block update-setting">
        <div className="update-version-line">
          <span className="badge">{state.enabled ? t('Installiert: v') : 'Version v'}{state.currentVersion}</span>
          {state.version && <span className="badge">{t('Neu: v')}{state.version}</span>}
        </div>
        <div className={failed ? 'update-message failed' : 'update-message'} role="status">
          <StatusIcon size={17} className={StatusIcon === LoaderCircle ? 'spin' : undefined} aria-hidden="true" />
          <span>{updateMessage(state, gameBusy)}</span>
        </div>
        {state.status === 'downloading' && <UpdateProgress state={state} />}
        {state.enabled && (
          <div className="update-actions">
            <button className="button secondary compact" onClick={check} disabled={active}>
              <RefreshCw size={15} />{t(failed ? 'Erneut prüfen' : 'Jetzt prüfen')}
            </button>
          </div>
        )}
        {state.lastChecked && (
          <small className="update-checked">
            {t('Zuletzt geprüft: ')}{new Date(state.lastChecked).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' })}
          </small>
        )}
      </div>
    </section>
  );
}
