import { getLocale, t } from './i18n.js';

export function formatPlaytime(seconds) {
  if (!seconds || seconds < 60) return t('{0} Min.', { 0: 0 });
  if (seconds < 3600) return t('{0} Min.', { 0: Math.floor(seconds / 60) });
  return t('{0} Std.', { 0: Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(seconds / 3600) });
}
export const formatNumber = value => Intl.NumberFormat(getLocale()).format(value || 0);
export const formatDate = value => Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(value);
