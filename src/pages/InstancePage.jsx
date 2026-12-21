import { getLocale, t } from '../lib/i18n.js';
import React, { useEffect, useRef, useState } from 'react';
import { Archive, ArrowLeft, Box, Check, Clock3, Compass, Download, FileText, FolderOpen, Image, LoaderCircle, LogIn, Package, Play, Plus, RefreshCw, RotateCcw, Search, Settings, ShieldCheck, Star, Trash2, UserRound, WandSparkles, X } from 'lucide-react';
import { loaderName } from '../lib/loaders.js';
import LoaderPicker from '../components/LoaderPicker.jsx';
import InstanceLaunchSettings from '../components/InstanceLaunchSettings.jsx';
import GameConsole from '../components/GameConsole.jsx';
import { useUpdateInteraction } from '../lib/update-interaction.js';
import '../styles/instance-layout.css';

const api = window.carrot;
const defaultCover = './instance-landscape.webp';
const tabs = [
  ['mods', 'Inhalte', Box],
  ['overview', 'Einstellungen', Settings],
  ['backups', 'Sicherungen', ShieldCheck],
  ['logs', 'Fehler & Logs', FileText]
];
const contentTypes = [
  ['all', 'Alle'],
  ['mod', 'Mods'],
  ['resourcepack', 'Ressourcenpakete'],
  ['shader', 'Shader']
];
const labels = { mod: 'Mod', resourcepack: 'Ressourcenpaket', shader: 'Shader' };
const icons = { mod: Box, resourcepack: Package, shader: WandSparkles };
const date = value => new Date(value).toLocaleString(getLocale());
const errorText = e => e.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
const size = n => n >= 1048576 ? `${(n / 1048576).toLocaleString(getLocale(), {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
})} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function playtime(seconds) {
  if (!seconds) return t('Noch nicht gespielt');
  if (seconds >= 3600) return t('{0} Std. gespielt', { 0: Math.floor(seconds / 3600) });
  return t('{0} Min. gespielt', { 0: Math.floor(seconds / 60) });
}

function InstanceHeader({ instance, account, running, gameBusy, busy, onBack, onLaunch, onInstall, onFolder, onFavorite }) {
  const favoriteLabel = t(instance.favorite ? 'Aus Favoriten entfernen' : 'Als Favorit markieren');
  const readyLabel = instance.installed ? 'Bereit zum Spielen' : 'Download beim ersten Start';
  const playLabel = running ? 'Spiel läuft' : gameBusy ? 'Bitte warten' : account ? 'Spielen' : 'Anmelden';
  const PlayIcon = gameBusy && !running ? LoaderCircle : account || running ? Play : LogIn;

  return <>
    <div className="instance-back">
      <button className="text-button" onClick={onBack}><ArrowLeft size={16} />{t('Zurück zur Bibliothek')}</button>
      {account && <span className="instance-profile"><UserRound size={14} />{account.name} · {account.type === 'offline' ? 'Offline' : 'Microsoft'}</span>}
    </div>
    <header className="instance-heading-bar">
      <img className="instance-banner-image" src={instance.cover || defaultCover} alt="" draggable={false} />
      <div className="instance-identity">
        <img className="instance-heading-image" src={instance.icon || instance.cover || defaultCover} alt="" />
        <div className="instance-heading-copy">
          {instance.modpack && <p className="eyebrow">{t('MODPACK')}</p>}
          <h1>{instance.name}<span className="heading-dot">.</span></h1>
          <div className="instance-meta">
            <span title={instance.loaderVersion || undefined}><Box size={14} />{loaderName(instance.loader)} {instance.version}</span>
            <span><Clock3 size={14} />{playtime(instance.playtime)}</span>
          </div>
          {instance.description && <p className="instance-description">{instance.description}</p>}
        </div>
      </div>
      <div className="instance-header-controls">
        <span className={`instance-game-state ${running ? 'ready-label' : ''}`} role="status">
          <i className={running ? 'online-dot' : 'offline-dot'} aria-hidden="true" />
          {t(running ? 'Minecraft läuft' : readyLabel)}
        </span>
        <div className="instance-primary-actions">
          <button className="button secondary instance-quick-action" title={favoriteLabel} aria-label={favoriteLabel} aria-pressed={!!instance.favorite} disabled={busy} onClick={onFavorite}>
            <Star size={17} fill={instance.favorite ? 'currentColor' : 'none'} />
          </button>
          <button className="button secondary instance-quick-action" title={t('Instanzordner')} aria-label={t('Instanzordner')} disabled={busy} onClick={onFolder}>
            <FolderOpen size={17} />
          </button>
          {!instance.installed && <button className="button secondary instance-quick-action" title={t('Nur installieren')} aria-label={t('Nur installieren')} disabled={busy || gameBusy || running} onClick={onInstall}>
            <Download size={17} />
          </button>}
          <button className="button primary" disabled={busy || gameBusy || running} onClick={onLaunch}>
            <PlayIcon size={17} className={gameBusy && !running ? 'spin' : undefined} />{t(playLabel)}
          </button>
        </div>
      </div>
    </header>
  </>;
}

function InstanceTabs({ tab, busy, count, onChange }) {
  const onKeyDown = (event, index) => {
    let next;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      default: return;
    }
    event.preventDefault();
    const [id] = tabs[next];
    onChange(id);
    document.getElementById(`instance-tab-${id}`)?.focus();
  };
  return <div className="tool-tabs workspace-tabs" role="tablist" aria-label={t('Instanzverwaltung')}>
    {tabs.map(([id, title, Icon], index) => <button
      key={id}
      id={`instance-tab-${id}`}
      role="tab"
      aria-controls="instance-panel"
      aria-selected={tab === id}
      tabIndex={tab === id ? 0 : -1}
      disabled={busy}
      className={tab === id ? 'active' : ''}
      onClick={() => onChange(id)}
      onKeyDown={event => onKeyDown(event, index)}
    >
      <Icon size={16} />{t(title)}
      {id === 'mods' && count != null && <span aria-hidden="true">{count.toLocaleString(getLocale())}</span>}
    </button>)}
  </div>;
}

function ContentTable({ files, updates, mutationBlocked, onToggle, onRemove, onUpdate }) {
  return <div className="content-table" role="table" aria-label={t('Installierte Inhalte')}>
    <div className="content-table-head" role="row">
      <span role="columnheader">{t('Inhalt')}</span>
      <span role="columnheader">{t('Version / Größe')}</span>
      <span role="columnheader">{t('Aktionen')}</span>
    </div>
    {files.map(file => {
      const Icon = icons[file.type];
      const update = updates.find(candidate => candidate.file === file.file);
      const disabled = mutationBlocked(file.type);
      return <div role="row" key={`${file.folder}/${file.file}`} className={`content-row ${file.enabled ? '' : 'disabled-content'}`}>
        <div className="content-name" role="cell">
          <div className="content-file-icon">
            <Icon size={20} />
            {file.iconUrl?.startsWith('https://cdn.modrinth.com/') && <img src={file.iconUrl} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />}
          </div>
          <div className="content-name-copy">
            <strong>{file.name}</strong>
            <small title={file.file}>{file.file}</small>
          </div>
        </div>
        <div className="content-version" role="cell">
          <strong>{file.version || t('Lokale Datei')}</strong>
          <small>{t(labels[file.type])} · {size(file.size)}</small>
        </div>
        <div className="content-actions" role="cell">
          {update && <button
            className="icon-button update-available"
            aria-label={t('{0} aktualisieren', { 0: file.name })}
            title={t('Update auf {0}', { 0: update.versionNumber })}
            disabled={disabled}
            onClick={() => onUpdate(update)}
          ><Download size={17} /></button>}
          <button
            role="switch"
            aria-label={t('{0} aktivieren', { 0: file.name })}
            aria-checked={file.enabled}
            className={`toggle ${file.enabled ? 'on' : ''}`}
            disabled={disabled}
            onClick={() => onToggle(file)}
          ><span /></button>
          <button className="icon-button" aria-label={t('{0} entfernen', { 0: file.name })} title={t('Datei entfernen')} disabled={disabled} onClick={() => onRemove(file)}><Trash2 size={17} /></button>
        </div>
      </div>;
    })}
  </div>;
}
export default function InstancePage({
  instance: i,
  versions,
  busy: gameBusy,
  close,
  launch,
  archive,
  discover,
  install,
  notify,
  Modal,
  initialTab = 'mods',
  onTabChange,
  account,
  running,
  settings,
  totalMemory
}) {
  const [tab, setTab] = useState(initialTab);
  const [name, setName] = useState(i.name);
  const [description, setDescription] = useState(i.description || '');
  const [version, setVersion] = useState(i.version);
  const [loader, setLoader] = useState(i.loader);
  const [loaderVersion, setLoaderVersion] = useState(i.loaderVersion || '');
  const [loaderReady, setLoaderReady] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('name');
  const [content, setContent] = useState(null);
  const [backups, setBackups] = useState([]);
  const [logs, setLogs] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [importType, setImportType] = useState('resourcepack');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const localBusy = useRef(false);

  const appearanceChanged = name.trim() !== i.name || description !== (i.description || '');
  const versionChanged = version !== i.version || loader !== i.loader || loaderVersion !== (i.loaderVersion || '');
  useUpdateInteraction(busy || (tab === 'overview' && (appearanceChanged || versionChanged)));

  const blocked = gameBusy || busy || running;
  const modsAllowed = !running && i.loader !== 'vanilla';
  const mutationBlocked = contentType => busy || gameBusy || (running && contentType === 'mod');
  const confirmBlocked = busy || gameBusy || (
    confirm?.kind === 'import' ? importType === 'mod' && !modsAllowed
      : confirm?.kind === 'remove' ? mutationBlocked(confirm.item.type)
      : running
  );

  useEffect(() => {
    setVersion(i.version);
    setLoader(i.loader);
    setLoaderVersion(i.loaderVersion || '');
    setUpdates([]);
  }, [i.version, i.loader, i.loaderVersion]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    const readers = {
      mods: [api.getContent, setContent],
      backups: [api.listBackups, setBackups],
      logs: [api.getDiagnostics, setLogs]
    };
    const [read, save] = readers[tab] || [];
    if (!read) {
      setLoading(false);
      return;
    }
    read(i.id).then(value => {
      if (active) save(value);
    }).catch(err => {
      if (active) setLoadError(errorText(err));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [tab, i, reload]);

  async function run(action) {
    if (localBusy.current) return;
    localBusy.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      setReload(n => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      localBusy.current = false;
      setBusy(false);
    }
  }

  function changeTab(next) {
    if (next === tab || busy) return;
    setError('');
    setLoadError('');
    setLoading(next !== 'overview');
    setTab(next);
    onTabChange?.(next);
  }

  function showConfirmation(value) {
    setError('');
    setConfirm(value);
  }

  function dismissConfirmation() {
    if (busy) return;
    setError('');
    setConfirm(null);
  }

  const files = content || [];
  const needle = query.trim().toLocaleLowerCase(getLocale());
  const shown = files.filter(file => {
    if (type !== 'all' && file.type !== type) return false;
    if (filter !== 'all' && file.enabled !== (filter === 'enabled')) return false;
    return `${file.name} ${file.file} ${file.version || ''}`.toLocaleLowerCase(getLocale()).includes(needle);
  }).sort((a, b) => sort === 'size' ? b.size - a.size : a.name.localeCompare(b.name, getLocale()) * (sort === 'name-desc' ? -1 : 1));
  const discoveryType = type === 'all' ? (i.loader === 'vanilla' ? 'resourcepack' : 'mod') : type;
  const confirmTitle = {
    restore: 'Sicherung wiederherstellen?',
    version: 'Minecraft-Version wechseln?',
    remove: 'Datei entfernen?',
    import: 'Dateien hinzufügen',
    mod: 'Mod-Update installieren?'
  }[confirm?.kind];

  function openFilePicker() {
    const defaultType = discoveryType === 'mod' && !modsAllowed ? 'resourcepack' : discoveryType;
    setImportType(defaultType);
    showConfirmation({ kind: 'import' });
  }

  function applyConfirmation() {
    return run(async () => {
      switch (confirm.kind) {
        case 'restore':
          await api.restoreBackup(i.id, confirm.backup.id);
          setUpdates([]);
          notify('Sicherung wiederhergestellt.');
          break;
        case 'version':
          await api.changeInstanceVersion(i.id, { version, loader, loaderVersion });
          notify('Minecraft-Version geändert.');
          break;
        case 'remove':
          await api.removeContent(i.id, confirm.item.folder, confirm.item.file);
          setUpdates(current => current.filter(update => update.file !== confirm.item.file));
          notify('Datei entfernt.');
          break;
        case 'import': {
          const count = await api.chooseContentFiles(i.id, importType);
          if (count) {
            const added = t(count === 1 ? 'Datei hinzugefügt' : 'Dateien hinzugefügt');
            const nextStep = t(importType === 'mod' ? 'Mods werden beim nächsten Spielstart geladen.' : 'Im Spiel auswählen oder neu laden; kein Neustart nötig.');
            notify(`${count} ${added}. ${nextStep}`);
          }
          break;
        }
        case 'mod':
          await api.installProject(confirm.plan.key);
          setUpdates(current => current.filter(update => update.file !== confirm.update.file));
          notify('Mod aktualisiert.');
          break;
      }
      setConfirm(null);
    });
  }

  return <section className="instance-page instance-workspace" aria-label={t('Instanzverwaltung')}>
    <InstanceHeader
      instance={i}
      account={account}
      running={running}
      gameBusy={gameBusy}
      busy={busy}
      onBack={close}
      onLaunch={launch}
      onInstall={install}
      onFolder={() => run(() => api.openFolder(i.id))}
      onFavorite={() => run(() => api.updateInstance(i.id, { favorite: !i.favorite }))}
    />
    <InstanceTabs tab={tab} busy={busy} count={content?.length} onChange={changeTab} />

    {error && !confirm && <p className="form-error workspace-error" role="alert">{t(error)}</p>}
    {loadError && <div className="form-error workspace-error" role="alert">
      {t(loadError)}
      <button className="text-button" onClick={() => setReload(n => n + 1)}>{t('Erneut laden')}</button>
    </div>}

    <div className="tool-panel" id="instance-panel" role="tabpanel" aria-labelledby={`instance-tab-${tab}`} aria-busy={busy || loading}>
      {tab === 'mods' && <>
        <div className="instance-content-controls">
          <div className="instance-content-toolbar">
            <div className="filter-pills" role="group" aria-label={t('Inhaltstyp')}>
              {contentTypes.map(([id, label]) => <button
                key={id}
                className={type === id ? 'active' : ''}
                aria-pressed={type === id}
                onClick={() => setType(id)}
              >{t(label)}</button>)}
            </div>
            <div className="instance-content-actions">
              <button className="button secondary compact" disabled={gameBusy || busy} onClick={openFilePicker}>
                <Plus size={16} />{t('Dateien hinzufügen')}
              </button>
              <button className="button primary compact" onClick={() => discover(discoveryType)}>
                <Compass size={16} />{t('Inhalte entdecken')}
              </button>
            </div>
          </div>
          <div className="instance-content-filters">
            <div className="search-field">
              <Search size={18} />
              <input aria-label={t('Installierte Inhalte suchen')} value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Name, Version oder Datei suchen …')} />
              {query && <button className="icon-button tiny" aria-label={t('Inhaltssuche löschen')} onClick={() => setQuery('')}><X size={15} /></button>}
            </div>
            <div className="instance-content-selects">
              <select aria-label={t('Inhaltsstatus filtern')} value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="all">{t('Alle Zustände')}</option>
                <option value="enabled">{t('Aktiviert')}</option>
                <option value="disabled">{t('Deaktiviert')}</option>
              </select>
              <select aria-label={t('Inhalte sortieren')} value={sort} onChange={event => setSort(event.target.value)}>
                <option value="name">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
                <option value="size">{t('Größe')}</option>
              </select>
            </div>
          </div>
        </div>

        {running && <p className="runtime-content-note">
          {t('Minecraft läuft. Ressourcenpakete und Shader kannst du hinzufügen und im Spiel auswählen. Beende das Spiel, bevor du Mods änderst.')}
        </p>}

        <div className="content-summary">
          <span role="status">{loading ? t('Dateien werden gelesen …') : content && t('{0} von {1} Dateien · {2} aktiviert', {
            0: shown.length.toLocaleString(getLocale()),
            1: files.length.toLocaleString(getLocale()),
            2: files.filter(file => file.enabled).length.toLocaleString(getLocale())
          })}</span>
          <div>
            <button className="text-button" disabled={blocked || !files.some(file => file.type === 'mod')} onClick={() => run(async () => {
              setUpdates(await api.getModUpdates(i.id));
              notify('Suche nach kompatiblen Mod-Updates abgeschlossen.');
            })}><RefreshCw size={14} />{t('Updates suchen')}</button>
            <button className="icon-button" title={t('Inhalte neu einlesen')} aria-label={t('Inhalte neu einlesen')} disabled={busy || loading} onClick={() => setReload(n => n + 1)}><RotateCcw size={16} /></button>
          </div>
        </div>

        {shown.length > 0 && <ContentTable
          files={shown}
          updates={updates}
          mutationBlocked={mutationBlocked}
          onToggle={file => run(() => api.toggleContent(i.id, file.folder, file.file))}
          onRemove={file => showConfirmation({ kind: 'remove', item: file })}
          onUpdate={update => run(async () => {
            const plan = await api.planProject(i.id, update.projectId, update.versionId);
            showConfirmation({ kind: 'mod', plan, update });
          })}
        />}
        {!loading && !loadError && shown.length === 0 && <div className="content-empty">
          <Box size={28} />
          <h3>{files.length ? t('Keine passenden Dateien') : t('Hier erscheinen deine Mods und Pakete')}</h3>
          <p>{files.length ? t('Ändere den Suchbegriff oder setze die Filter zurück.') : t('Installiere Inhalte von Modrinth oder füge vorhandene JAR- und ZIP-Dateien hinzu.')}</p>
          {files.length > 0 && <button className="button secondary compact" onClick={() => {
            setQuery('');
            setType('all');
            setFilter('all');
          }}>{t('Filter zurücksetzen')}</button>}
        </div>}
      </>}
      {tab === 'overview' && <div className="instance-overview-grid">
        <section className="instance-settings-card instance-appearance">
          <h2>{t('Name und Darstellung')}</h2>
          <label className="field">{t('Name der Instanz')}
            <input maxLength={40} value={name} onChange={event => setName(event.target.value)} />
          </label>
          <label className="field">{t('Beschreibung')}
            <textarea maxLength={300} rows={3} value={description} onChange={event => setDescription(event.target.value)} placeholder={t('Zum Beispiel: Survival mit Freunden')} />
          </label>
          <button className="button secondary compact" disabled={busy || !name.trim() || !appearanceChanged} onClick={() => run(async () => {
            await api.updateInstance(i.id, { name, description });
            notify('Instanz gespeichert.');
          })}><Check size={15} />{t('Speichern')}</button>

          <div className="instance-artwork">
            <img className="instance-artwork-cover" src={i.cover || defaultCover} alt="" />
            <img className="instance-artwork-icon" src={i.icon || i.cover || defaultCover} alt="" />
          </div>
          <div className="modal-row-actions">
            <button className="button secondary compact" disabled={busy} onClick={() => run(() => api.chooseInstanceImage(i.id, 'cover'))}><Image size={15} />{t('Eigenes Bild')}</button>
            <button className="button secondary compact" disabled={busy} onClick={() => run(() => api.chooseInstanceImage(i.id, 'icon'))}><Image size={15} />{t('Eigenes Symbol')}</button>
            {(i.cover || i.icon) && <button className="text-button" disabled={busy} onClick={() => run(() => api.updateInstance(i.id, { cover: '', icon: '' }))}>{t('Bilder zurücksetzen')}</button>}
          </div>
        </section>

        <section className="version-editor instance-settings-card">
          <h2>{t('Version & Modloader')}</h2>
          <label className="field">{t('Minecraft-Version')}
            <select aria-label={t('Neue Minecraft-Version')} value={version} onChange={event => {
              setVersion(event.target.value);
              setLoaderVersion('');
            }}>
              {!versions?.versions.some(entry => entry.id === version) && <option value={version}>{version}</option>}
              {versions?.versions.map(entry => <option key={entry.id}>{entry.id}</option>)}
            </select>
          </label>
          <LoaderPicker gameVersion={version} loader={loader} loaderVersion={loaderVersion} onChange={(nextLoader, nextVersion) => {
            setLoader(nextLoader);
            setLoaderVersion(nextVersion);
          }} onAvailability={setLoaderReady} />
          <p>{t('Vor dem Wechsel wird bei aktivierten automatischen Backups eine Sicherung angelegt. Prüfe danach, ob deine Mods zur neuen Version passen. Öffne neuere Welten nicht mit einer älteren Minecraft-Version.')}</p>
          <button className="button secondary compact" disabled={blocked || !loaderReady || !versionChanged} onClick={() => showConfirmation({ kind: 'version' })}>
            {t('Versionswechsel vorbereiten')}
          </button>
        </section>

        <InstanceLaunchSettings instance={i} settings={settings} totalMemory={totalMemory} disabled={busy} notify={notify}
          run={action => run(action)} />

        <section className="instance-settings-card instance-storage">
          <div>
            <h2>{t('Instanzverwaltung')}</h2>
            <p>{i.importedFrom ? t('Importiert aus {0}', { 0: i.importedFrom }) : t('Eigener Spielordner')}</p>
          </div>
          <button className="button secondary compact danger" disabled={blocked} onClick={archive}><Archive size={16} />{t('Instanz archivieren')}</button>
        </section>
      </div>}

      {tab === 'backups' && <section className="instance-settings-card instance-backups">
        <div className="instance-backup-actions">
          <p>{t('Die letzten fünf automatischen Backups bleiben erhalten. Manuelle Sicherungen werden nicht automatisch gelöscht.')}</p>
          <button className="button secondary compact" disabled={blocked} onClick={() => run(async () => {
            await api.createBackup(i.id);
            notify('Sicherung erstellt.');
          })}><ShieldCheck size={16} />{t('Backup erstellen')}</button>
        </div>
        {loading && <p className="tool-working" role="status">{t('Sicherungen werden gelesen …')}</p>}
        {!loading && !loadError && backups.length === 0 && <p className="tool-empty">{t('Noch kein Backup vorhanden. Erstelle eine erste Sicherung deiner Instanz.')}</p>}
        {!loading && backups.length > 0 && <div className="tool-list">
          {backups.map(backup => <div className="mod-row" key={backup.id}>
            <ShieldCheck size={18} />
            <span>
              <strong>{t(backup.reason)}</strong>
              <small>{date(backup.createdAt)} · {backup.version} / {loaderName(backup.loader)}</small>
              <small>{backup.folders ? backup.folders.map(folder => t({
                mods: 'Mods',
                resourcepacks: 'Ressourcenpakete',
                shaderpacks: 'Shader'
              }[folder])).join(', ') : t('Komplette Spieldaten')}</small>
            </span>
            <button className="button secondary compact" disabled={blocked} onClick={() => showConfirmation({ kind: 'restore', backup })}><RotateCcw size={15} />{t('Wiederherstellen')}</button>
          </div>)}
        </div>}
      </section>}

      {tab === 'logs' && <GameConsole instance={i} running={running} notify={notify} />}
      {tab === 'logs' && (loading
        ? <p className="tool-working" role="status">{t('Protokoll wird gelesen …')}</p>
        : logs && <section className="instance-settings-card instance-diagnostics">
          <div className="instance-diagnostics-header">
            <h2>{t(logs.title)}</h2>
            <button className="button secondary compact" disabled={busy} onClick={() => run(async () => {
              if (await api.exportDiagnostics(i.id)) notify('Bereinigtes Protokoll gespeichert.');
            })}><FileText size={15} />{t('Bereinigtes Protokoll speichern')}</button>
          </div>
          <p className="diagnosis-help">{t(logs.help)}</p>
          <pre className="log-preview" tabIndex={0} aria-label={t('Fehler & Logs')}>{logs.text}</pre>
          <p className="fine-print">{t('Das Protokoll wird vor dem Export um bekannte persönliche Daten bereinigt. Prüfe es trotzdem vor dem Weitergeben. Es wird nichts hochgeladen.')}</p>
        </section>
      )}

      {busy && <p className="tool-working" role="status"><LoaderCircle size={16} className="spin" />{t('Änderung wird ausgeführt …')}</p>}
    </div>
    {confirm && <Modal
      title={t(confirmTitle)}
      close={dismissConfirmation}
      footer={<footer className="modal-footer">
        <button className="button secondary" disabled={busy} onClick={dismissConfirmation}>{t('Abbrechen')}</button>
        <button className="button primary" disabled={confirmBlocked} onClick={applyConfirmation}>
          {busy ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}
          {t(confirm.kind === 'import' ? 'Dateien auswählen' : 'Bestätigen')}
        </button>
      </footer>}
    >
      {confirm.kind === 'restore' && <p className="modal-paragraph">
        {t(confirm.backup.folders ? 'Nur die gesicherten Inhaltsordner werden wiederhergestellt; deine Welten bleiben erhalten.' : 'Die Instanz wird auf den gesicherten Stand zurückgesetzt.')}
        {t(' Backup vom ')}{date(confirm.backup.createdAt)}{t('. Der aktuelle Stand wird vorher zusätzlich gesichert.')}
      </p>}
      {confirm.kind === 'version' && <p className="modal-paragraph">
        {loaderName(i.loader)} {i.version} → {loaderName(loader)} {version}{t('. Mods und Spielstände müssen zur neuen Version passen.')}
      </p>}
      {confirm.kind === 'remove' && <p className="modal-paragraph">
        <strong>{confirm.item.name}</strong><br />
        {t('Die Datei wird aus dieser Instanz entfernt. Bei aktivierten automatischen Backups wird vorher eine Sicherung erstellt.')}
      </p>}
      {confirm.kind === 'import' && <>
        <label className="field">{t('Welche Dateien möchtest du hinzufügen?')}
          <select aria-label={t('Dateityp hinzufügen')} value={importType} onChange={event => setImportType(event.target.value)}>
            <option value="mod" disabled={!modsAllowed}>{t('Mods (.jar)')}</option>
            <option value="resourcepack">{t('Ressourcenpakete (.zip)')}</option>
            <option value="shader">{t('Shader (.zip)')}</option>
          </select>
        </label>
        <p className="modal-paragraph">
          {t('Wähle Dateien für Minecraft ')}{i.version}{i.loader !== 'vanilla' && t(' und {0}', { 0: loaderName(i.loader) })}
          {t('. Bereits vorhandene Dateien werden nicht überschrieben. Ressourcenpakete und Shader aktivierst du anschließend im Spiel.')}
        </p>
      </>}
      {confirm.kind === 'mod' && <div className="install-plan">
        <h3>{t('Diese Dateien werden installiert')}</h3>
        <ul>{confirm.plan.files.map(file => <li key={file.projectId}><strong>{file.title}</strong><span>{file.versionNumber}</span></li>)}</ul>
      </div>}
      {error && <p className="form-error" role="alert">{t(error)}</p>}
    </Modal>}
  </section>;
}
