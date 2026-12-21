import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, Copy, History, Search, TerminalSquare, X } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';

const api = window.carrot;
const MAX_LINES = 3000;
const level = line => /\b(ERROR|FATAL|Exception|Caused by)\b/.test(line) ? 'error' : /\bWARN\b/.test(line) ? 'warn' : '';

// Live output of the running game and the logs of earlier starts.
export default function GameConsole({ instance, running, notify }) {
  const [lines, setLines] = useState([]);
  const [active, setActive] = useState(false);
  const [filter, setFilter] = useState('');
  const [follow, setFollow] = useState(true);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState('');
  const [archived, setArchived] = useState('');
  const box = useRef(null);

  useEffect(() => {
    let alive = true;
    api.getLiveLog(instance.id).then(value => { if (alive) { setLines(value.lines); setActive(value.running); } }).catch(() => {});
    const stop = api.on('log', event => {
      if (event.id !== instance.id) return;
      if (event.lines.length) setLines(current => { const next = current.concat(event.lines); return next.length > MAX_LINES ? next.slice(-MAX_LINES) : next; });
      setActive(!event.ended);
      if (event.ended) api.listGameLogs(instance.id).then(setHistory).catch(() => {});
    });
    return () => { alive = false; stop(); };
  }, [instance.id]);
  useEffect(() => { if (running) setActive(true); }, [running]);
  useEffect(() => { api.listGameLogs(instance.id).then(setHistory).catch(() => {}); }, [instance.id]);
  // Without live output the console shows the log of the last start.
  const file = selected || (!active && !lines.length ? 'launcher-game.log' : '');
  useEffect(() => {
    if (!file) { setArchived(''); return; }
    let alive = true;
    api.readGameLog(instance.id, file).then(text => alive && setArchived(text)).catch(error => notify(error.message, true));
    return () => { alive = false; };
  }, [file, instance.id]);

  const source = file ? archived.split(/\r?\n/).filter((line, index, all) => line || index < all.length - 1) : lines;
  const needle = filter.trim().toLocaleLowerCase(getLocale());
  const shown = needle ? source.filter(line => line.toLocaleLowerCase(getLocale()).includes(needle)) : source;
  useEffect(() => { if (follow && box.current) box.current.scrollTop = box.current.scrollHeight; }, [shown.length, follow, selected]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(shown.join('\n')); notify('Ausgabe kopiert.'); }
    catch { notify('Die Ausgabe konnte nicht kopiert werden.', true); }
  };
  const date = value => new Date(value).toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' });

  return <section className="instance-settings-card game-console">
    <div className="game-console-head">
      <h2><TerminalSquare size={17} />{t('Spielkonsole')}</h2>
      <span className={`console-state ${active && !selected ? 'live' : ''}`}>{selected ? t('Älterer Start') : active ? t('Live') : t('Letzter Start')}</span>
      <select aria-label={t('Protokoll auswählen')} value={selected} onChange={event => { setSelected(event.target.value); setFollow(true); }}>
        <option value="">{t('Aktueller Start')}</option>
        {history.map(log => <option key={log.name} value={log.name}>{date(log.date)}</option>)}
      </select>
    </div>
    <div className="game-console-tools">
      <div className="search-field">
        <Search size={16} />
        <input aria-label={t('Ausgabe durchsuchen')} value={filter} onChange={event => setFilter(event.target.value)} placeholder={t('Ausgabe durchsuchen …')} />
        {filter && <button className="icon-button tiny" aria-label={t('Suche löschen')} onClick={() => setFilter('')}><X size={14} /></button>}
      </div>
      <button className={`icon-button ${follow ? 'selected' : ''}`} aria-pressed={follow} title={t('Automatisch nach unten scrollen')} aria-label={t('Automatisch nach unten scrollen')} onClick={() => setFollow(value => !value)}><ArrowDown size={16} /></button>
      <button className="icon-button" title={t('Ausgabe kopieren')} aria-label={t('Ausgabe kopieren')} disabled={!shown.length} onClick={copy}><Copy size={16} /></button>
    </div>
    <div className="console-output" ref={box} tabIndex={0} role="log" aria-live="off" aria-label={t('Spielkonsole')}
      onScroll={event => { const el = event.currentTarget; const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30; if (bottom !== follow) setFollow(bottom); }}>
      {shown.length ? shown.map((line, index) => <div key={index} className={level(line)}>{line || ' '}</div>)
        : <p className="console-empty"><History size={16} />{selected ? t('Dieses Protokoll ist leer.') : t('Starte das Spiel, um hier die Ausgabe live zu sehen.')}</p>}
    </div>
  </section>;
}
