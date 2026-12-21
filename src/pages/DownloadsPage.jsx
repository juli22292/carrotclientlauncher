import React from 'react';
import { ArrowRight, CheckCircle2, CircleAlert, Clock, Download, LoaderCircle } from 'lucide-react';
import { getLocale, t } from '../lib/i18n.js';
import { Empty, PageHeader } from '../components/InstanceCards.jsx';

const jobLabels = { complete: 'Abgeschlossen', cancelled: 'Abgebrochen', error: 'Fehlgeschlagen', queued: 'In der Warteschlange' };

function DownloadRow({ job, onCancel }) {
  const running = job.state === 'running', queued = job.state === 'queued';
  const Icon = running ? LoaderCircle : queued ? Clock : job.state === 'complete' ? CheckCircle2 : CircleAlert;
  const bytes = Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(job.bytes / 1048576);
  return <article className={`download-row ${job.state}`}>
    <div className="download-icon"><Icon className={running ? 'spin' : ''} /></div>
    <div className="download-info">
      <div><h3>{job.name}</h3><span>{running ? `${job.progress}%` : t(jobLabels[job.state] || 'Fehlgeschlagen')}</span></div>
      <p>{t(job.stage)}</p>
      {running && <progress max={100} value={job.progress} aria-label={job.name} />}
      {job.bytes > 0 && <small>{bytes}{t(' MB heruntergeladen')}</small>}
    </div>
    {(running || queued) && onCancel && <button className="button secondary compact" onClick={() => onCancel(job)}>{t('Abbrechen')}</button>}
  </article>;
}

export default function DownloadsPage({ jobs, onCancel, onLibrary }) {
  const active = jobs.filter(job => job.state === 'running');
  const waiting = jobs.filter(job => job.state === 'queued').reverse();
  const history = jobs.filter(job => !['running', 'queued'].includes(job.state));
  return <section className="launcher-page downloads-page">
    <PageHeader title="Deine Downloads" />
    {!jobs.length && <Empty icon={Download} title="Keine Downloads vorhanden"
      text="Sobald du eine Instanz installierst oder zum ersten Mal startest, siehst du hier den Fortschritt.">
      <button className="button secondary" onClick={onLibrary}>{t('Zur Bibliothek')}<ArrowRight size={16} /></button>
    </Empty>}
    {active.length > 0 && <section className="download-group">
      <h2>{t('Laufende Vorgänge')}</h2>
      <div className="download-list">{active.map(job => <DownloadRow key={job.id} job={job} onCancel={onCancel} />)}</div>
    </section>}
    {waiting.length > 0 && <section className="download-group">
      <h2>{t('Warteschlange')}</h2>
      <div className="download-list">{waiting.map(job => <DownloadRow key={job.id} job={job} onCancel={onCancel} />)}</div>
    </section>}
    {history.length > 0 && <section className="download-group">
      <h2>{t('Verlauf')}</h2>
      <div className="download-list">{history.map(job => <DownloadRow key={job.id} job={job} />)}</div>
    </section>}
  </section>;
}
