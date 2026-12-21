import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Box, Check, CircleAlert, Download, Grid2X2,
  Layers3, List, LockKeyhole, Package, RefreshCw, Search, WandSparkles, X
} from 'lucide-react';
import { categoryName } from '../lib/categories.js';
import { getLocale, t } from '../lib/i18n.js';
import { loaderName } from '../lib/loaders.js';
import '../styles/discover-layout.css';

const api = window.carrot;
const types = [
  { id: 'mod', name: 'Mods', placeholder: 'Mods suchen …', path: 'mods', icon: Box },
  { id: 'modpack', name: 'Modpacks', placeholder: 'Modpacks suchen …', path: 'modpacks', icon: Layers3 },
  { id: 'resourcepack', name: 'Ressourcenpakete', placeholder: 'Ressourcenpakete suchen …', path: 'resourcepacks', icon: Package },
  { id: 'shader', name: 'Shader', placeholder: 'Shader suchen …', path: 'shaders', icon: WandSparkles }
];
const installedContentTypes = types.filter(type => type.id !== 'modpack');
const maxOffset = 100000;
const emptyInventory = [];
const number = value => new Intl.NumberFormat(getLocale(), {
  notation: 'compact', maximumFractionDigits: 1
}).format(value ?? 0);
const cleanError = error => error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');

export default function Discover({
  instances, instanceId, onInstanceChange, onReturn, onProject,
  state, onState, refreshKey, onCreate, contextual = false
}) {
  const {
    type = 'mod', query = '', offset = 0, index = 'downloads',
    limit = 20, view = 'list', hideInstalled = false
  } = state;
  const [inventoryResponse, setInventoryResponse] = useState(null);
  const [searchResponse, setSearchResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const search = useRef(null);
  const tabsRef = useRef(null);
  const visibleTypes = contextual ? installedContentTypes : types;
  const currentType = visibleTypes.find(item => item.id === type) ?? visibleTypes[0];
  const searchingPack = currentType.id === 'modpack';
  const instance = searchingPack ? null : instances.find(item => item.id === instanceId);
  const targetId = instance?.id ?? '';
  const currentInventory = inventoryResponse?.id === targetId && inventoryResponse.refreshKey === refreshKey
    && inventoryResponse.retry === retry ? inventoryResponse : null;
  const inventory = currentInventory?.items ?? emptyInventory;
  const inventoryError = currentInventory?.error;
  const inventoryLoading = Boolean(targetId && !currentInventory);

  const installed = new Map();
  for (const item of inventory) {
    if (item.projectId) installed.set(item.projectId, Boolean(item.enabled || installed.get(item.projectId)));
  }
  const exclusions = hideInstalled ? [...installed.keys()].sort().slice(0, 2000).join(',') : '';
  const waitForInventory = hideInstalled && inventoryLoading;
  const searchKey = JSON.stringify([query, currentType.id, offset, index, limit, targetId, exclusions, retry]);
  const currentSearch = !waitForInventory && searchResponse?.key === searchKey ? searchResponse : null;
  const loading = !currentSearch;
  const results = currentSearch?.results;
  const error = currentSearch?.error;

  function change(patch) {
    onState({ ...state, ...patch });
    if (patch.offset !== undefined && patch.offset !== offset) {
      document.querySelector('.page-content')?.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  useEffect(() => {
    if (!targetId) return;
    let active = true;
    const request = { id: targetId, refreshKey, retry };
    api.getContent(targetId).then(items => {
      if (active) setInventoryResponse({ ...request, items });
    }).catch(error => {
      if (active) setInventoryResponse({ ...request, error: cleanError(error) });
    });
    return () => { active = false; };
  }, [targetId, refreshKey, retry]);

  useEffect(() => {
    if (waitForInventory) return;
    let active = true;
    const timer = setTimeout(() => {
      api.searchProjects({
        query, type: currentType.id, offset, index, limit, instanceId: targetId,
        exclude: exclusions ? exclusions.split(',') : []
      }).then(results => {
        if (active) setSearchResponse({ key: searchKey, results });
      }).catch(error => {
        if (active) setSearchResponse({ key: searchKey, error: cleanError(error) });
      });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchKey, waitForInventory, query, currentType.id, offset, index, limit, targetId, exclusions]);

  useEffect(() => {
    function focusSearch(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f'
        && !document.querySelector('[role="dialog"]')) {
        event.preventDefault();
        search.current?.focus();
      }
    }
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  function handleTabKey(event, position) {
    const last = visibleTypes.length - 1;
    let next;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      case 'ArrowLeft': next = position === 0 ? last : position - 1; break;
      case 'ArrowRight': next = position === last ? 0 : position + 1; break;
      default: return;
    }
    event.preventDefault();
    change({ type: visibleTypes[next].id, offset: 0 });
    tabsRef.current?.children[next]?.focus();
  }

  function selectTarget(event) {
    onInstanceChange(event.target.value);
    change({ offset: 0 });
  }

  const page = Math.floor(offset / limit) + 1;
  const lastPage = Math.max(1, Math.min(
    Math.ceil((results?.total_hits ?? 0) / limit),
    Math.floor(maxOffset / limit) + 1
  ));
  let resultLabel = t('{0} Projekte', { 0: number(results?.total_hits) });
  if (results?.total_hits === 1) resultLabel = t('1 Projekt');
  if (loading) resultLabel = t('Projekte werden geladen …');
  if (error) resultLabel = t('Suche fehlgeschlagen');

  let emptyMessage = t('Versuche einen anderen Suchbegriff oder einen anderen Inhaltstyp.');
  if (hideInstalled && instance) emptyMessage = t('Ändere den Suchbegriff oder blende installierte Inhalte wieder ein.');
  else if (instance?.loader === 'vanilla' && currentType.id === 'mod') {
    emptyMessage = t('Diese Instanz nutzt Vanilla. Wähle in ihren Einstellungen einen Modloader oder suche nach Ressourcenpaketen.');
  }

  return (
    <section className="discovery-workspace discover-workbench" aria-label={t('Inhalte entdecken')}>
      <header className="discover-heading">
        <h1>{t('Inhalte entdecken')}</h1>
        <div className="discover-heading-actions">
          {contextual && instance && (
            <button type="button" className="text-button" onClick={onReturn}>
              <ArrowLeft size={16} /> {t('Zurück zur Instanz')}
            </button>
          )}
          <button type="button" className="text-button"
            onClick={() => api.openExternal('https://modrinth.com/' + currentType.path).catch(() => {})}>
            {t('Modrinth im Browser')} <ArrowUpRight size={15} />
          </button>
        </div>
      </header>

      <div className="discover-controls">
        <div className="discover-tabs" role="tablist" aria-label={t('Projekttyp')} ref={tabsRef}>
          {visibleTypes.map(({ id, name, icon: Icon }, position) => (
            <button type="button" role="tab" id={`discover-tab-${id}`} key={id}
              aria-controls="discover-results-panel" aria-selected={currentType.id === id}
              tabIndex={currentType.id === id ? 0 : -1}
              className={currentType.id === id ? 'active' : ''}
              onClick={() => change({ type: id, offset: 0 })}
              onKeyDown={event => handleTabKey(event, position)}>
              <Icon size={17} />{t(name)}
            </button>
          ))}
        </div>
        <div className="discover-search-row">
          <div className="search-field discovery-search">
            <Search size={19} />
            <input ref={search} maxLength={200} aria-label={t('Modrinth durchsuchen')}
              placeholder={t(currentType.placeholder)} value={query}
              onChange={event => change({ query: event.target.value, offset: 0 })} />
            {query ? (
              <button type="button" className="icon-button tiny" aria-label={t('Suche löschen')}
                onClick={() => { change({ query: '', offset: 0 }); search.current?.focus(); }}>
                <X size={16} />
              </button>
            ) : <kbd aria-hidden="true">{t('Strg F')}</kbd>}
          </div>
          {searchingPack ? (
            <p className="discover-pack-note"><Layers3 size={17} /> {t('Ein Modpack wird eine neue Instanz')}</p>
          ) : contextual && instance ? (
            <div className="discovery-fixed-target discover-destination" aria-label={t('Aktive Zielinstanz')}>
              <img src={instance.icon || instance.cover || './instance-landscape.webp'} alt="" />
              <div><strong>{instance.name}</strong><span>Minecraft {instance.version} · {loaderName(instance.loader)}</span></div>
              <LockKeyhole size={15} aria-hidden="true" />
            </div>
          ) : (
            <div className="discover-target-picker">
              <label>
                <span>{t('Installieren für')}</span>
                <select aria-label={t('Entdecken für Instanz')} value={targetId} onChange={selectTarget}>
                  <option value="">{t('Ohne Zielinstanz stöbern')}</option>
                  {instances.map(item => (
                    <option key={item.id} value={item.id}>{item.name} · {item.version} / {loaderName(item.loader)}</option>
                  ))}
                </select>
              </label>
              {!instances.length && (
                <button type="button" className="text-button" onClick={onCreate}>
                  {t('Instanz erstellen')} <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
        </div>
        <div className="discovery-sort" role="group" aria-label={t('Suchfilter')}>
          <label>
            {t('Sortieren')}
            <select aria-label={t('Suchergebnisse sortieren')} value={index}
              onChange={event => change({ index: event.target.value, offset: 0 })}>
              <option value="downloads">{t('Downloads')}</option>
              <option value="relevance">{t('Relevanz')}</option>
              <option value="updated">{t('Zuletzt aktualisiert')}</option>
              <option value="newest">{t('Neu hinzugefügt')}</option>
              <option value="follows">{t('Beliebt')}</option>
            </select>
          </label>
          <label>
            {t('Pro Seite')}
            <select aria-label={t('Ergebnisse pro Seite')} value={limit}
              onChange={event => change({ limit: Number(event.target.value), offset: 0 })}>
              <option value={20}>20</option>
              <option value={40}>40</option>
            </select>
          </label>
          {instance && (
            <label className="checkbox-label hide-installed">
              <input type="checkbox" checked={hideInstalled} disabled={inventoryLoading || Boolean(inventoryError)}
                onChange={event => change({ hideInstalled: event.target.checked, offset: 0 })} />
              {t('Installierte Inhalte ausblenden')}
            </label>
          )}
          <div className="view-toggle">
            <button type="button" className={view === 'list' ? 'selected' : ''}
              aria-label={t('Ergebnisse als Liste')} aria-pressed={view === 'list'} onClick={() => change({ view: 'list' })}>
              <List size={18} />
            </button>
            <button type="button" className={view === 'grid' ? 'selected' : ''}
              aria-label={t('Ergebnisse als Kacheln')} aria-pressed={view === 'grid'} onClick={() => change({ view: 'grid' })}>
              <Grid2X2 size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="discovery-main" id="discover-results-panel" role="tabpanel"
        aria-labelledby={`discover-tab-${currentType.id}`}>
        <div className="results-heading" role="status">{resultLabel}</div>
        {inventoryError && (
          <div className="form-error discover-error" role="alert">
            <p>{t('Installierte Inhalte konnten nicht gelesen werden. ')}{t(inventoryError)}</p>
            <button type="button" className="text-button" onClick={() => setRetry(value => value + 1)}>{t('Erneut lesen')}</button>
          </div>
        )}
        {error ? (
          <div className="content-empty">
            <CircleAlert size={30} />
            <h3>{t('Modrinth ist gerade nicht erreichbar')}</h3>
            <p>{t(error)}</p>
            <button type="button" className="button secondary compact" onClick={() => setRetry(value => value + 1)}>
              <RefreshCw size={16} /> {t('Erneut versuchen')}
            </button>
          </div>
        ) : loading ? (
          <div className={`discovery-results ${view}`} aria-busy="true">
            {[0, 1, 2, 3].map(key => <div className="discovery-skeleton skeleton" key={key}><i /><span /></div>)}
          </div>
        ) : results.hits.length ? (
          <>
            <div className={`discovery-results ${view}`}>
              {results.hits.map(project => (
                <DiscoverCard key={project.project_id} project={project} instance={instance}
                  installed={installed.get(project.project_id)} searchingPack={searchingPack}
                  onProject={onProject} onReturn={onReturn} />
              ))}
            </div>
            {lastPage > 1 && (
              <div className="pagination">
                <button type="button" className="button secondary compact" disabled={page === 1}
                  onClick={() => change({ offset: Math.max(0, offset - limit) })}>
                  <ArrowLeft size={15} /> {t('Zurück')}
                </button>
                <span>{t('Seite {0} von {1}', { 0: page.toLocaleString(getLocale()), 1: lastPage.toLocaleString(getLocale()) })}</span>
                <button type="button" className="button secondary compact" disabled={page >= lastPage}
                  onClick={() => change({ offset: offset + limit })}>
                  {t('Weiter')} <ArrowRight size={15} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="content-empty">
            <Search size={30} />
            <h3>{t('Keine passenden Projekte')}</h3>
            <p>{emptyMessage}</p>
            <button type="button" className="button secondary compact"
              onClick={() => change({ query: '', hideInstalled: false, offset: 0 })}>{t('Suche zurücksetzen')}</button>
          </div>
        )}
      </div>
    </section>
  );
}

function DiscoverCard({ project, instance, installed, searchingPack, onProject, onReturn }) {
  const titleId = `discover-project-${project.project_id}`;
  const canInstall = Boolean(instance && !searchingPack);
  let action = t('Details');
  if (searchingPack) action = t('Modpack erstellen');
  else if (canInstall) action = t('Installieren');

  return (
    <article className={`project-card discover-result ${searchingPack ? 'modpack-result' : ''}`}>
      <button type="button" className="discovery-project-main" onClick={() => onProject(project)} aria-labelledby={titleId}>
        <ProjectImage project={project} />
        <div>
          <h3 id={titleId}>{project.title}</h3>
          <span className="project-author">{t('von ')}{project.author}</span>
          {project.description && <p>{project.description}</p>}
          {!!project.display_categories?.length && (
            <div className="project-tags">
              {project.display_categories.slice(0, 3).map(category => <span key={category}>{categoryName(category)}</span>)}
            </div>
          )}
        </div>
      </button>
      <div className="discovery-project-actions">
        {typeof installed === 'boolean' ? (
          <>
            <span className="installed-badge"><Check size={14} />{installed ? t('Installiert') : t('Deaktiviert')}</span>
            <button type="button" className="text-button" onClick={onReturn}>{t('Verwalten')} <ArrowRight size={13} /></button>
          </>
        ) : (
          <button type="button" className="button secondary compact" onClick={() => onProject(project)}>
            {canInstall && <Download size={15} />}{action}
          </button>
        )}
        <span className="discover-download-count" title={t('Downloads')}>
          <Download size={13} aria-label={t('Downloads')} />{number(project.downloads)}
        </span>
      </div>
    </article>
  );
}

function ProjectImage({ project }) {
  const [failed, setFailed] = useState(false);
  if (failed || !project.icon_url?.startsWith('https://cdn.modrinth.com/')) {
    return <div className="project-icon fallback-icon"><Package size={25} aria-hidden="true" /></div>;
  }
  return <img className="project-icon" src={project.icon_url} loading="lazy" alt="" onError={() => setFailed(true)} />;
}
