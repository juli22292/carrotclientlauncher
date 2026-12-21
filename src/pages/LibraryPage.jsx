import React from 'react';
import { Grid2X2, Library, List, Plus, Search, X } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';
import { loaders, loaderName } from '../lib/loaders.js';
import { Empty, InstanceActions, InstanceCards, PageHeader } from '../components/InstanceCards.jsx';

export default function LibraryPage({
  instances, criteria, setCriteria, onCreate, onImport, ...cards
}) {
  const { query, group, loader, sort, view } = criteria;
  const change = patch => setCriteria(current => ({ ...current, ...patch }));
  const queryText = query.trim().toLocaleLowerCase(getLocale());
  const entries = instances.filter(instance => {
    if (group === 'favorites' && !instance.favorite) return false;
    if (group === 'modpacks' && !instance.modpack) return false;
    if (loader !== 'all' && loader !== instance.loader) return false;
    return !queryText || [instance.name, instance.version, loaderName(instance.loader)]
      .some(value => value.toLocaleLowerCase(getLocale()).includes(queryText));
  });
  if (sort === 'name') entries.sort((a, b) => a.name.localeCompare(b.name, getLocale()));
  else if (sort === 'new') entries.sort((a, b) => b.createdAt - a.createdAt);
  else entries.sort((a, b) => (b.lastPlayed || b.createdAt) - (a.lastPlayed || a.createdAt));
  const groups = [
    ['all', 'Alle Instanzen'],
    ['favorites', 'Favoriten'],
    ['modpacks', 'Modpacks']
  ];
  return <section className="launcher-page library-page">
    <PageHeader title="Deine Bibliothek"><InstanceActions onCreate={onCreate} onImport={onImport} /></PageHeader>
    {!!instances.length && <div className="library-controls">
      <div className="library-groups" role="group" aria-label={t('Instanzen filtern')}>
        {groups.map(([id, label]) => <button key={id} onClick={() => change({ group: id })} aria-pressed={group === id}>
          {t(label)}{group === id && <span>{entries.length}</span>}
        </button>)}
      </div>
      <div className="library-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input aria-label={t('Instanzen suchen')} placeholder={t('Name, Minecraft-Version oder Loader …')} value={query} onChange={event => change({ query: event.target.value })} />
          {query && <button className="icon-button tiny" onClick={() => change({ query: '' })} aria-label={t('Suche löschen')}><X size={15} /></button>}
        </div>
        <select aria-label={t('Modloader filtern')} value={loader} onChange={event => change({ loader: event.target.value })}>
          <option value="all">{t('Alle Modloader')}</option>
          {loaders.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select aria-label={t('Instanzen sortieren')} value={sort} onChange={event => change({ sort: event.target.value })}>
          <option value="recent">{t('Zuletzt verwendet')}</option>
          <option value="name">{t('Name A–Z')}</option>
          <option value="new">{t('Neu hinzugefügt')}</option>
        </select>
        <div className="view-toggle">
          <button className={view === 'grid' ? 'selected' : ''} aria-label={t('Kachelansicht')} aria-pressed={view === 'grid'} onClick={() => change({ view: 'grid' })}><Grid2X2 size={18} /></button>
          <button className={view === 'list' ? 'selected' : ''} aria-label={t('Listenansicht')} aria-pressed={view === 'list'} onClick={() => change({ view: 'list' })}><List size={19} /></button>
        </div>
      </div>
    </div>}
    {entries.length ? <InstanceCards entries={entries} list={view === 'list'} {...cards} /> : <Empty
      icon={Library}
      title={instances.length ? 'Keine Instanz gefunden' : 'Noch keine Instanz vorhanden'}
      text={instances.length ? 'Versuche einen anderen Namen oder Modloader.' : 'Erstelle ein Spielprofil oder importiere ein vorhandenes Profil.'}
    >
      {instances.length
        ? <button className="button secondary" onClick={() => change({ query: '', group: 'all', loader: 'all' })}>{t('Filter zurücksetzen')}</button>
        : <button className="button primary" onClick={onCreate}><Plus size={17} />{t('Erste Instanz erstellen')}</button>}
    </Empty>}
  </section>;
}

