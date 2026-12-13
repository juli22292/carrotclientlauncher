import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccountModal } from './Account.jsx';
import { UpdateNotice } from './Updates.jsx';
import { ImportModal, InstancePage, InstallProjectModal } from './LibraryTools.jsx';
import { Check, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, Compass, Download, House, Library, LoaderCircle, Minus, Plus, Settings, ShieldCheck, Square, UserRound, WandSparkles, X } from 'lucide-react';
import ClientModsPage from './ClientMods.jsx';
import { loaderName } from './loaders.js';
import LoaderPicker from './LoaderPicker.jsx';
import Discover from './Discover.jsx';
import SettingsPage from './SettingsPage.jsx';
import { DownloadsPage, HomePage, InstanceImage, LibraryPage } from './LauncherPages.jsx';
import { t, useLocale, getLocale, setLocale } from './i18n.js';
import { useUpdateInteraction } from './update-interaction.js';

const api = window.carrot;
const nav = [
  { id: 'home', name: 'Startseite', icon: House },
  { id: 'library', name: 'Bibliothek', icon: Library },
  { id: 'discover', name: 'Entdecken', icon: Compass },
  { id: 'mods', name: 'Client-Mods', icon: WandSparkles }
];
const cleanError = error => error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
const Carrot = () => <img src="./carrot.svg" alt="" />;

function Modal({
  children,
  footer,
  form,
  title,
  subtitle,
  close,
  wide = false
}) {
  const ref = useRef();
  const closeRef = useRef(close);
  closeRef.current = close;
  useUpdateInteraction(true);
  useEffect(() => {
    const prior = document.activeElement;
    (ref.current?.querySelector('input:not([type="checkbox"]),select,textarea') || ref.current?.querySelector('button'))?.focus();
    const key = e => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const nodes = [...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')];
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      prior?.focus();
    };
  }, []);
  return <div className="modal-backdrop" onMouseDown={e => {
    if (e.target === e.currentTarget) close();
  }}><section ref={ref} role="dialog" aria-modal="true" aria-label={t(title)} className={`modal ${wide ? 'wide' : ''}`}><header><div><h2>{t(title)}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-button" onClick={close} aria-label={t("Schließen")}><X size={20} /></button></header>{form ? <form {...form} className="modal-form"><div className="modal-body">{children}</div>{footer}</form> : <><div className="modal-body">{children}</div>{footer}</>}</section></div>;
}

const initialDiscover = {
  type: 'mod', query: '', offset: 0, index: 'downloads',
  limit: 20, view: 'list', hideInstalled: false
};
const initialLibrary = { query: '', group: 'all', loader: 'all', sort: 'recent', view: 'grid' };

export default function App() {
  const locale = useLocale();
  const [route, setRoute] = useState({ page: 'home' });
  const [data, setData] = useState(null);
  const [status, setStatus] = useState({ jobs: [], running: [] });
  const [updateState, setUpdateState] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [versions, setVersions] = useState(null);
  const [versionError, setVersionError] = useState('');
  const [bootError, setBootError] = useState('');
  const [pending, setPending] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [libraryCriteria, setLibraryCriteria] = useState(initialLibrary);
  const [globalDiscover, setGlobalDiscover] = useState(initialDiscover);
  const [globalDiscoverTarget, setGlobalDiscoverTarget] = useState('');
  const [instanceDiscover, setInstanceDiscover] = useState({});
  const [instanceTabs, setInstanceTabs] = useState({});
  const [savingLanguage, setSavingLanguage] = useState(false);
  const content = useRef(null);
  const refreshRequest = useRef(0);
  const { page, instanceId, section } = route;
  useUpdateInteraction(Boolean(pending || dragging || savingLanguage));

  const notify = (message, error = false) => setToast({ message, error, id: Date.now() });
  const run = async action => {
    try { return await action(); }
    catch (error) { notify(cleanError(error), true); }
  };
  const refresh = async () => {
    const request = ++refreshRequest.current;
    const next = await api.getData();
    if (request !== refreshRequest.current) return;
    setLocale(next.settings.language);
    setData(next);
    setStatus(next.status);
    setUpdateState(next.update);
    setBootError('');
  };
  const loadData = () => refresh().catch(error => setBootError(cleanError(error)));
  const loadVersions = () => {
    setVersionError('');
    api.getVersions().then(setVersions).catch(error => setVersionError(cleanError(error)));
  };

  useEffect(() => {
    if (!api) return;
    loadData();
    loadVersions();
    const subscriptions = [
      api.on('data', loadData),
      api.on('status', setStatus),
      api.on('update', setUpdateState),
      api.on('game-error', error => notify(error.message, true)),
      api.on('auth', event => {
        if (event.state !== 'connected') return;
        setModal(null);
        loadData();
        notify(event.account?.type === 'offline' ? 'Dein Offline-Profil ist aktiv.' : 'Dein Minecraft-Konto ist verbunden.');
      })
    ];
    return () => subscriptions.forEach(unsubscribe => unsubscribe());
  }, []);

  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [page, instanceId]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 9000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const changeLanguage = async language => {
    if (language === getLocale() || savingLanguage) return;
    const prior = getLocale();
    setSavingLanguage(true);
    setLocale(language);
    try { await api.saveSettings({ language }); }
    catch (error) {
      setLocale(prior);
      notify(cleanError(error), true);
    } finally { setSavingLanguage(false); }
  };

  if (!api) return <div className="standalone-message"><Carrot /><h1>CarrotClientLauncher</h1><p>{t('Öffne den Launcher über carrotclientlauncher.exe.')}</p></div>;
  if (!data) return <div className="boot">
    <Carrot />
    {bootError
      ? <><span role="alert">{t(bootError)}</span><button className="button secondary" onClick={loadData}>{t('Erneut versuchen')}</button></>
      : <><LoaderCircle className="spin" size={20} /><span>{t('Deine Welten werden vorbereitet …')}</span></>}
  </div>;

  const activeJob = status.jobs.find(job => job.state === 'running');
  const instances = [...data.instances].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)
    || (b.lastPlayed || b.createdAt) - (a.lastPlayed || a.createdAt));
  const recent = instances.reduce((latest, item) => item.lastPlayed > (latest?.lastPlayed || 0) ? item : latest, null);
  const instance = instances.find(item => item.id === instanceId);
  const contextual = page === 'discover' && !!instanceId;
  const discoverState = contextual ? instanceDiscover[instanceId] || initialDiscover : globalDiscover;
  const discoverTarget = contextual ? instanceId : (instances.some(item => item.id === globalDiscoverTarget) ? globalDiscoverTarget : '');
  const navigate = (next, details) => setRoute({ page: next, ...details });
  const create = () => setModal({ type: 'create' });
  const importProfiles = () => setModal({ type: 'import' });
  const openInstance = item => {
    setModal(null);
    navigate('instance', { instanceId: item.id });
  };
  const launch = item => {
    if (!data.account) {
      setModal({ type: 'account' });
      return;
    }
    return run(async () => {
      setPending(item.id);
      try { await api.launch(item.id); }
      finally { setPending(null); }
    });
  };
  const openDiscovery = type => {
    setGlobalDiscover(current => ({ ...current, type, query: '', offset: 0 }));
    setGlobalDiscoverTarget('');
    navigate('discover');
  };
  const discoverForInstance = (id, type) => {
    setInstanceDiscover(all => {
      const current = all[id] || initialDiscover;
      const next = current.type === type ? current : { ...current, type, offset: 0, query: '' };
      return { ...all, [id]: next };
    });
    navigate('discover', { instanceId: id });
  };
  const changeDiscovery = next => {
    if (contextual) setInstanceDiscover(current => ({ ...current, [instanceId]: next }));
    else setGlobalDiscover(next);
  };
  const dropModpack = event => {
    event.preventDefault();
    setDragging(false);
    const file = [...event.dataTransfer.files].find(item => item.name.toLowerCase().endsWith('.mrpack'));
    if (!file) return notify('Bitte eine .mrpack-Datei hineinziehen.', true);
    return run(async () => setModal({ type: 'import', pack: await api.inspectDroppedModpack(file) }));
  };
  const cards = { account: data.account, status, pending, activeJob, onOpen: openInstance, onPlay: launch };
  const title = page === 'instance' ? instance?.name || t('Instanz')
    : page === 'settings' ? t('Einstellungen')
    : page === 'downloads' ? t('Downloads') : t(nav.find(item => item.id === page)?.name);

  return <div className="app-shell"
    onDragOver={event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={dropModpack}
  >
    {dragging && <div className="file-drop-overlay"><Download size={38} /><h2>{t('Modpack hier ablegen')}</h2><p>{t('.mrpack-Datei als neue Instanz importieren')}</p></div>}
    <aside className="sidebar">
      <div className="brand"><Carrot /><div><strong>carrot<span>client</span></strong><small>MINECRAFT LAUNCHER</small></div></div>
      <nav aria-label={t('Hauptnavigation')}>
        {nav.map(({ id, name, icon: Icon }) => {
          const current = page === id || (page === 'instance' && id === 'library');
          return <button key={id} className={`nav-item ${current ? 'active' : ''}`} aria-current={current ? 'page' : undefined}
            aria-label={t(name)} title={t(name)} onClick={() => navigate(id)}>
            <Icon size={19} /><span>{t(name)}</span>{id === 'library' && <small>{instances.length}</small>}
          </button>;
        })}
      </nav>
      <div className="sidebar-divider" />
      <div className="sidebar-section-title">
        <span className="sidebar-title">{t('Deine Instanzen')}</span>
        <button className="icon-button tiny" aria-label={t('Neue Instanz erstellen')} title={t('Neue Instanz erstellen')} onClick={create}><Plus size={17} /></button>
      </div>
      <div className="sidebar-instances">
        {instances.slice(0, 5).map(item => <button key={item.id} title={item.name} aria-label={item.name}
          aria-current={page === 'instance' && instanceId === item.id ? 'page' : undefined}
          className={`sidebar-instance ${page === 'instance' && instanceId === item.id ? 'selected' : ''}`} onClick={() => openInstance(item)}>
          <InstanceImage instance={item} className="instance-thumbnail" />
          <span>{item.name}<small>{item.version} · {loaderName(item.loader)}</small></span>
          {status.running.includes(item.id) && <i className="online-dot" />}
        </button>)}
      </div>
      <div className="sidebar-bottom">
        <button title={t('Downloads')} aria-label={t('Downloads')} aria-current={page === 'downloads' ? 'page' : undefined}
          className={`nav-item ${page === 'downloads' ? 'active' : ''}`} onClick={() => navigate('downloads')}>
          <Download size={19} /><span>{t('Downloads')}</span>{activeJob && <span className="download-dot" />}
        </button>
        <button title={t('Einstellungen')} aria-label={t('Einstellungen')} aria-current={page === 'settings' ? 'page' : undefined}
          className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}>
          <Settings size={19} /><span>{t('Einstellungen')}</span>
        </button>
        <button className="account-button" title={t('Dein Spielprofil')} aria-label={data.account?.name || t('Anmelden')} onClick={() => setModal({ type: 'account' })}>
          {data.account ? <div className="avatar"><span /><i /><b /></div> : <div className="account-placeholder"><UserRound size={20} /></div>}
          <span><strong>{data.account?.name || t('Anmelden')}</strong>
            <small>{data.account?.type === 'offline' ? 'Cracked / Offline' : data.account ? t('Microsoft-Konto') : t('Microsoft oder Offline')}</small>
          </span><ChevronDown size={15} />
        </button>
      </div>
    </aside>
    <main className="main-shell">
      <div className="titlebar">
        <div className="breadcrumb">Launcher <ChevronRight size={13} /><span title={title}>{title}</span></div>
        <label className="language-switch"><span>{t('Sprache')}</span><select aria-label={t('Sprache auswählen')} value={locale} disabled={savingLanguage} onChange={event => changeLanguage(event.target.value)}><option value="de">Deutsch</option><option value="en">English</option></select></label>
        <div className="window-controls">
          <button onClick={() => api.windowAction('minimize')} aria-label={t('Minimieren')}><Minus size={15} /></button>
          <button onClick={() => api.windowAction('maximize')} aria-label={t('Maximieren')}><Square size={12} /></button>
          <button className="close-window" onClick={() => api.windowAction('close')} aria-label={t('Fenster schließen')}><X size={17} /></button>
        </div>
      </div>
      <div className="page-content" ref={content}>
        {page !== 'settings' && <UpdateNotice state={updateState} open={() => navigate('settings', { section: 'updates' })} />}
        {page === 'home' && <HomePage instances={instances} recent={recent} {...cards}
          onCreate={create} onImport={importProfiles} onLibrary={() => navigate('library')} onDiscover={openDiscovery} onClientMods={() => navigate('mods')} />}
        {page === 'mods' && <ClientModsPage instances={instances} running={status.running} busy={!!pending || !!activeJob} notify={notify} onOpen={openInstance} refreshKey={data} />}
        {page === 'library' && <LibraryPage instances={instances} criteria={libraryCriteria} setCriteria={setLibraryCriteria}
          {...cards} onCreate={create} onImport={importProfiles} />}
        {page === 'discover' && <Discover key={instanceId || 'global'} contextual={contextual}
          state={discoverState} onState={changeDiscovery} refreshKey={data} onCreate={create}
          instances={instances} instanceId={discoverTarget} onInstanceChange={setGlobalDiscoverTarget}
          onReturn={() => {
            const target = instances.find(item => item.id === discoverTarget);
            if (target) openInstance(target);
            else navigate('library');
          }}
          onProject={project => setModal({ type: 'project', project, instanceId: project.project_type === 'modpack' ? '' : discoverTarget })}
        />}
        {page === 'downloads' && <DownloadsPage jobs={status.jobs} onCancel={() => run(() => api.cancelDownload())} onLibrary={() => navigate('library')} />}
        {page === 'instance' && instance && <InstancePage key={instance.id} Modal={Modal}
          initialTab={instanceTabs[instance.id] || 'mods'}
          onTabChange={tab => setInstanceTabs(tabs => ({ ...tabs, [instance.id]: tab }))}
          account={data.account} running={status.running.includes(instance.id)} instance={instance} versions={versions}
          busy={!!pending || !!activeJob} close={() => navigate('library')} launch={() => launch(instance)}
          archive={() => setModal({ type: 'archive', instance })}
          discover={(type = 'mod') => discoverForInstance(instance.id, type)}
          install={() => run(async () => {
            navigate('downloads');
            await api.install(instance.id);
          })}
          notify={notify}
        />}
        {page === 'settings' && <SettingsPage data={data} notify={notify} run={run}
          requestedSection={section} onAccount={() => setModal({ type: 'account' })}
          updateState={updateState} onUpdateState={setUpdateState}
          gameBusy={status.running.length > 0 || !!activeJob} onLanguage={changeLanguage}
        />}
      </div>
      {activeJob && <button className="download-strip" onClick={() => navigate('downloads')}>
        <LoaderCircle size={16} className="spin" /><span><strong>{activeJob.name}</strong> · {t(activeJob.stage)}</span>
        <div className="progress-track"><i style={{ width: `${activeJob.progress}%` }} /></div><b>{activeJob.progress}%</b><ChevronRight size={17} />
      </button>}
      <div className="statusbar">
        <span><span className={data.account ? 'online-dot' : 'offline-dot'} /> {data.account
          ? `${t(data.account.type === 'offline' ? 'Offline als' : 'Verbunden als')} ${data.account.name}`
          : t('Nicht angemeldet')}<span className="status-separator" />Minecraft: Java Edition</span>
        <span>{versions ? t('Aktuell: {0}', { 0: versions.latest.release }) : t('Versionen werden geladen')}
          <span className="status-separator" /><span className="status-brand">v{data.appVersion}</span></span>
      </div>
    </main>
    {modal?.type === 'create' && <CreateModal versions={versions} versionError={t(versionError)} retry={loadVersions} settings={data.settings} close={() => setModal(null)} onCreate={async value => {
      const created = await api.createInstance(value);
      await refresh();
      setModal(null);
      setLibraryCriteria(current => ({ ...initialLibrary, view: current.view }));
      navigate('library');
      notify(`„${created.name}“ ist bereit zum Installieren.`);
    }} />}
    {modal?.type === 'project' && <InstallProjectModal Modal={Modal} project={modal.project} instances={instances}
      initialInstanceId={modal.instanceId} onCreate={create} close={() => setModal(null)} runningIds={status.running}
      job={activeJob} notify={notify} onInstalled={async item => {
        await refresh();
        openInstance(item);
        notify(`„${item.name}“ wurde als eigene Instanz erstellt.`);
      }} />}
    {modal?.type === 'account' && <AccountModal Modal={Modal} data={data} close={() => {
      api.cancelLogin();
      setModal(null);
    }} notify={notify} />}
    {modal?.type === 'import' && <ImportModal Modal={Modal} versions={versions} initialPack={modal.pack} close={() => setModal(null)} onDone={async item => {
      await refresh();
      openInstance(item);
      notify(`„${item.name}“ wurde importiert.`);
    }} />}
    {modal?.type === 'archive' && <Modal title={t('Instanz archivieren?')} subtitle={modal.instance.name} close={() => setModal(null)} footer={
      <footer className="modal-footer">
        <button className="button secondary" onClick={() => setModal(null)}>{t('Abbrechen')}</button>
        <button className="button primary" onClick={() => run(async () => {
          await api.removeInstance(modal.instance.id);
          setModal(null);
          navigate('library');
          notify('Instanz archiviert. Deine Dateien sind sicher.');
        })}>{t('Archivieren')}</button>
      </footer>
    }><p className="modal-paragraph">{t('Die Instanz wird aus deiner Bibliothek entfernt. Deine Welten und Dateien bleiben im Archiv im Launcher-Ordner erhalten.')}</p></Modal>}
    {toast && <div key={toast.id} className={`toast ${toast.error ? 'error' : ''}`} role={toast.error ? 'alert' : 'status'}>
      {toast.error ? <CircleAlert size={20} /> : <CheckCircle2 size={20} />}<span>{t(toast.message)}</span>
      <button className="icon-button" aria-label={t('Hinweis schließen')} onClick={() => setToast(null)}><X size={17} /></button>
    </div>}
  </div>;
}

function CreateModal({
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
