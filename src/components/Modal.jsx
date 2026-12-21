import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { t } from '../lib/i18n.js';
import { useUpdateInteraction } from '../lib/update-interaction.js';

export default function Modal({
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
