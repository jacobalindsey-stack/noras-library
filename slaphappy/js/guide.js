// How to play (three pictures), and inviting family who are somewhere else.

import { t, lang } from './i18n.js';

const PIC = {
  listen: '<svg viewBox="0 0 80 60"><rect x="6" y="8" width="50" height="34" rx="6"/><path d="M16 20h30M16 29h20"/><path d="M63 18a10 10 0 0 1 0 16M69 12a18 18 0 0 1 0 28"/><path d="M24 52h14"/></svg>',
  lamps: '<svg viewBox="0 0 80 60"><circle cx="16" cy="18" r="8" class="r"/><circle cx="40" cy="18" r="8" class="r"/><circle cx="64" cy="18" r="8" class="r"/><path d="M18 52a22 18 0 0 1 44 0z" class="g"/><path d="M10 52h60"/></svg>',
  pick: '<svg viewBox="0 0 80 60"><rect x="8" y="6" width="64" height="13" rx="6"/><rect x="8" y="24" width="64" height="13" rx="6" class="g"/><rect x="8" y="42" width="64" height="13" rx="6"/><path d="M33 30l5 5 9-9" class="k"/></svg>',
};
export function howHTML(solo) {
  const steps = solo ? [['listen', 'how1'], ['pick', 'how_solo2'], ['lamps', 'how_solo3']] : [['listen', 'how1'], ['lamps', 'how2'], ['pick', 'how3']];
  if (solo) steps.pop();
  return `<h2>${t('how_title')}</h2><ol class="howsteps">${steps.map(([p, k]) => `<li>${PIC[p]}<div><b>${t(k)}</b><span>${t(k + 's')}</span></div></li>`).join('')}</ol>`;
}

// ---------- invites ----------
export const pageURL = () => location.origin + location.pathname.replace(/index\.html$/, '');
export function inviteURL(room, id) { return `${pageURL()}?room=${room}&lang=${id}`; }
function words(room, id) { return { text: t('inv_text', { room }, id), subject: t('inv_subject', null, id), url: inviteURL(room, id) }; }
export function inviteLinks(room, id) {
  const w = words(room, id), body = `${w.text}\n${w.url}`;
  return {
    sms: `sms:${/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(body)}`,
    mail: `mailto:?subject=${encodeURIComponent(w.subject)}&body=${encodeURIComponent(body)}`,
  };
}
export const canShare = () => typeof navigator.share === 'function';
export async function shareInvite(room, id) { const w = words(room, id); try { await navigator.share({ title: w.subject, text: w.text, url: w.url }); } catch (e) {} }
export async function copyInvite(room, id) {
  const w = words(room, id);
  try { await navigator.clipboard.writeText(w.url); return true; } catch (e) {}
  try { const a = document.createElement('textarea'); a.value = w.url; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; }
}
export const defaultInviteLang = () => lang();
