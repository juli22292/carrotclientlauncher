import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, CircleAlert, Download, LoaderCircle, X } from 'lucide-react';
import Sidebar, { navigation } from './components/Sidebar.jsx';
import Titlebar from './components/Titlebar.jsx';
import Modal from './components/Modal.jsx';
import { UpdateNotice } from './components/Updates.jsx';
import HomePage from './pages/HomePage.jsx';
import LibraryPage from './pages/LibraryPage.jsx';
import DownloadsPage from './pages/DownloadsPage.jsx';
import Discover from './pages/Discover.jsx';
import InstancePage from './pages/InstancePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import SkinsPage from './pages/SkinsPage.jsx';
import ServersPage from './pages/ServersPage.jsx';
import ScreenshotsPage from './pages/ScreenshotsPage.jsx';
import ClientModsPage from './pages/ClientModsPage.jsx';
import { useSkin } from './components/Pixel.jsx';
import { AccountModal } from './modals/AccountModal.jsx';
import { ImportModal } from './modals/ImportModal.jsx';
import InstallProjectModal from './modals/InstallProjectModal.jsx';
import CreateInstanceModal from './modals/CreateInstanceModal.jsx';
import { t, useLocale, getLocale, setLocale } from './lib/i18n.js';
import { useUpdateInteraction } from './lib/update-interaction.js';
import { cleanError } from './lib/errors.js';
import { skinFace } from './lib/skin-face.js';

const api = window.carrot;
const Carrot = () => <img src="./carrot.svg" alt="" />;
const SELECTED_KEY = 'carrot.selectedInstance';

const initialDiscover = { type: 'mod', query: '', offset: 0, index: 'downloads', limit: 20, view: 'list', hideInstalled: false };
const initialLibrary = { query: '', group: 'all', loader: 'all', sort: 'recent', view: 'grid' };
const titles = { instance: 'Instanz', downloads: 'Downloads', settings: 'Einstellungen', skins: 'Skins', servers: 'Server', screenshots: 'Screenshots', mods: 'Client-Mods' };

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
  const [pending, setPending] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [libraryCriteria, setLibraryCriteria] = useState(initialLibrary);
  const [globalDiscover, setGlobalDiscover] = useState(initialDiscover);
  const [globalDiscoverTarget, setGlobalDiscoverTarget] = useState('');
  const [instanceDiscover, setInstanceDiscover] = useState({});
  const [instanceTabs, setInstanceTabs] = useState({});
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(SELECTED_KEY) || '');
  const [skinProfile, setSkinProfile] = useState(null);
  const [skinLoading, setSkinLoading] = useState(false);
  const [face, setFace] = useState(null);
  const content = useRef(null);
  const refreshRequest = useRef(0);
  const { page, instanceId, section } = route;
  useUpdateInteraction(Boolean(pending.length || dragging || savingLanguage));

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

  // The account skin drives the home preview, the skins page and the sidebar avatar.
  const accountKey = data?.account ? data.account.type + ':' + data.account.name : '';
  useEffect(() => {
    if (!api) return undefined;
    let alive = true;
    setSkinProfile(null);
    if (!data?.account || data.account.type === 'offline') { setSkinLoading(false); return undefined; }
    setSkinLoading(true);
    api.getSkinProfile().then(profile => alive && setSkinProfile(profile)).catch(() => {}).finally(() => alive && setSkinLoading(false));
    return () => { alive = false; };
  }, [accountKey]);
  // Without a services profile (offline, or before it loads) the launcher falls back to the
  // account's public skin or Minecraft's default Steve, read from a downloaded client.
  const playerSkin = useSkin(data?.account);
  const shownSkin = skinProfile?.skin
    ? { texture: skinProfile.skin.texture, slim: skinProfile.skin.variant === 'slim', cape: skinProfile.capes?.find(c => c.active)?.texture }
    : playerSkin?.image ? { texture: playerSkin.image, slim: playerSkin.slim } : null;
  useEffect(() => { skinFace(shownSkin?.texture).then(setFace); }, [shownSkin?.texture]);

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
  // Downloads wait in a queue, so only the instance that is starting or downloading is blocked.
  const instanceBusy = id => !!id && (pending.includes(id) || activeJob?.instanceId === id || !!status.queued?.includes(id));
  const anyBusy = pending.length > 0 || !!activeJob;
  const instances = [...data.instances].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)
    || (b.lastPlayed || b.createdAt) - (a.lastPlayed || a.createdAt));
  const recent = instances.reduce((latest, item) => item.lastPlayed > (latest?.lastPlayed || 0) ? item : latest, null);
  const selected = instances.find(item => item.id === selectedId) || recent || instances[0] || null;
  const servers = data.servers || [];
  const instance = instances.find(item => item.id === instanceId);
  const contextual = page === 'discover' && !!instanceId;
  const discoverState = contextual ? instanceDiscover[instanceId] || initialDiscover : globalDiscover;
  const discoverTarget = contextual ? instanceId : (instances.some(item => item.id === globalDiscoverTarget) ? globalDiscoverTarget : '');
  const activeNav = page === 'instance' || contextual ? 'library' : page === 'discover' ? 'discover:' + globalDiscover.type : page;

  const navigate = (next, details) => setRoute({ page: next, ...details });
  const select = id => { setSelectedId(id); localStorage.setItem(SELECTED_KEY, id); };
  const create = () => setModal({ type: 'create' });
  const importProfiles = () => setModal({ type: 'import' });
  const openInstance = item => {
    setModal(null);
    navigate('instance', { instanceId: item.id });
  };
  const launch = (item, server) => {
    if (!item) return create();
    if (!data.account) {
      setModal({ type: 'account' });
      return;
    }
    select(item.id);
    return run(async () => {
      setPending(list => [...list, item.id]);
      try { await api.launch(item.id, server ? { server: server.address } : undefined); }
      finally { setPending(list => list.filter(id => id !== item.id)); }
    });
  };
  const openDiscovery = type => {
    setGlobalDiscover(current => ({ ...current, type, query: '', offset: 0 }));
    setGlobalDiscoverTarget('');
    navigate('discover');
  };
  const navigateTo = id => {
    if (!id.startsWith('discover:')) return navigate(id);
    const type = id.slice(9);
    if (type !== globalDiscover.type) return openDiscovery(type);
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
  const cards = { account: data.account, status, pending, instanceBusy, onOpen: openInstance, onPlay: launch };
  const navLabel = navigation.flatMap(group => group.items).find(item => item.id === activeNav)?.label;
  const title = page === 'instance' ? instance?.name || t('Instanz') : t(titles[page] || navLabel || 'Spielen');
  const home = page === 'home';

  return <div className="shell"
    onDragOver={event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={dropModpack}
  >
    {dragging && <div className="file-drop-overlay"><Download size={38} /><h2>{t('Modpack hier ablegen')}</h2><p>{t('.mrpack-Datei als neue Instanz importieren')}</p></div>}
    <Titlebar title={title} version={data.appVersion} locale={locale} savingLanguage={savingLanguage} onLanguage={changeLanguage}
      update={updateState} onUpdate={() => navigate('settings', { section: 'updates' })} />
    <div className="shell-body">
      <Sidebar active={activeNav} onNavigate={navigateTo} instanceCount={instances.length} downloading={!!activeJob}
        account={data.account} skinFace={face} onAccount={() => setModal({ type: 'account' })} />
      <main className={`shell-main ${home ? 'is-home' : ''}`}>
        <div className={`page-content ${home ? 'flush' : ''}`} ref={content}>
          {!home && page !== 'settings' && <UpdateNotice state={updateState} open={() => navigate('settings', { section: 'updates' })} />}
          {home && <div className="home-notice"><UpdateNotice state={updateState} open={() => navigate('settings', { section: 'updates' })} /></div>}
          {home && <HomePage instances={instances} selected={selected} onSelect={select} account={data.account}
            skin={shownSkin}
            status={status} pending={pending} instanceBusy={instanceBusy} servers={servers}
            onPlay={launch} onOpen={openInstance} onCreate={create} onImport={importProfiles} onDiscover={openDiscovery} onNavigate={navigateTo} />}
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
          {page === 'downloads' && <DownloadsPage jobs={status.jobs} onCancel={job => run(() => api.cancelDownload(job.id))} onLibrary={() => navigate('library')} />}
          {page === 'instance' && instance && <InstancePage key={instance.id} Modal={Modal}
            initialTab={instanceTabs[instance.id] || 'mods'}
            onTabChange={tab => setInstanceTabs(tabs => ({ ...tabs, [instance.id]: tab }))}
            account={data.account} running={status.running.includes(instance.id)} instance={instance} versions={versions}
            settings={data.settings} totalMemory={data.totalMemory}
            busy={anyBusy} close={() => navigate('library')} launch={() => launch(instance)}
            archive={() => setModal({ type: 'archive', instance })}
            discover={(type = 'mod') => discoverForInstance(instance.id, type)}
            install={() => run(async () => {
              navigate('downloads');
              await api.install(instance.id);
            })}
            notify={notify}
          />}
          {page === 'skins' && <SkinsPage account={data.account} profile={skinProfile} fallback={shownSkin} loading={skinLoading} onProfile={setSkinProfile}
            onAccount={() => setModal({ type: 'account' })} notify={notify} run={run} />}
          {page === 'servers' && <ServersPage servers={servers} instances={instances} selected={selected} onSelect={select}
            disabled={instanceBusy(selected?.id)} onJoin={server => launch(selected, server)} notify={notify} run={run} />}
          {page === 'mods' && <ClientModsPage instances={instances} running={status.running} busy={anyBusy} notify={notify} onOpen={openInstance} refreshKey={data} />}
          {page === 'screenshots' && <ScreenshotsPage instances={instances} notify={notify} run={run} />}
          {page === 'settings' && <SettingsPage data={data} notify={notify} run={run}
            requestedSection={section} onAccount={() => setModal({ type: 'account' })}
            updateState={updateState} onUpdateState={setUpdateState}
            gameBusy={status.running.length > 0 || !!activeJob} onLanguage={changeLanguage}
          />}
        </div>
        {activeJob && !home && <button className="download-strip" onClick={() => navigate('downloads')}>
          <LoaderCircle size={16} className="spin" /><span><strong>{activeJob.name}</strong> · {t(activeJob.stage)}</span>
          <div className="progress-track"><i style={{ width: `${activeJob.progress}%` }} /></div><b>{activeJob.progress}%</b><ChevronRight size={17} />
        </button>}
      </main>
    </div>
    {modal?.type === 'create' && <CreateInstanceModal versions={versions} versionError={t(versionError)} retry={loadVersions} settings={data.settings} close={() => setModal(null)} onCreate={async value => {
      const created = await api.createInstance(value);
      await refresh();
      setModal(null);
      select(created.id);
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
