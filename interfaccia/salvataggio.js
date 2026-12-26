// Salvataggi con numero di versione. Per cambiare formato: alzare VERSIONE nel motore e aggiungere qui il passaggio.
import { VERSIONE, nuovo } from '../motore/economia.js';

const CHIAVE = 'interno6.partita', PREFISSO = 'INTERNO6:';
const passaggi = { /* 1: s => { ...da 1 a 2... } */ };

export function valida(d) {
  const s = d?.stato;
  if (!s || typeof s !== 'object' || !Number.isInteger(s.versione) || s.versione < 1 || s.versione > VERSIONE) return null;
  while (s.versione < VERSIONE) { passaggi[s.versione](s); s.versione++; }
  const base = nuovo(1);
  for (const k in base) { // i campi mancanti prendono il valore iniziale, quelli del tipo sbagliato invalidano tutto
    if (s[k] === undefined) s[k] = base[k];
    else if (base[k] !== null && (typeof s[k] !== typeof base[k] || Array.isArray(s[k]) !== Array.isArray(base[k]) || s[k] === null)) return null;
  }
  for (const k in base.r) if (!Number.isFinite(s.r[k])) return null;
  if (!['buio', 'scala', 'collaudo'].includes(s.fase)) return null;
  return { stato: s, ultimo: Number.isFinite(d.ultimo) ? d.ultimo : Date.now() };
}
export function salva(stato, ultimo) { try { localStorage.setItem(CHIAVE, JSON.stringify({ stato, ultimo })); return true; } catch { return false; } }
export function leggi() {
  let grezzo = null; try { grezzo = localStorage.getItem(CHIAVE); if (!grezzo) return null; const v = valida(JSON.parse(grezzo)); if (v) return v; } catch { /* sotto */ }
  if (grezzo) try { localStorage.setItem(CHIAVE + '.illeggibile', grezzo); } catch { /* niente da fare */ } // non si butta via una partita che non si capisce
  return null;
}
export function cancella() { try { localStorage.removeItem(CHIAVE); } catch { /* niente da fare */ } }
export const esporta = (stato, ultimo) => PREFISSO + btoa(unescape(encodeURIComponent(JSON.stringify({ stato, ultimo }))));
export function importa(testo) {
  const t = testo.trim().replace(/\s+/g, ''); if (!t.startsWith(PREFISSO)) return null;
  try { return valida(JSON.parse(decodeURIComponent(escape(atob(t.slice(PREFISSO.length)))))); } catch { return null; }
}
export const seguiAltre = f => addEventListener('storage', e => { if (e.key === CHIAVE && e.newValue) f(); });
export const preferenza = { leggi: k => { try { return localStorage.getItem('interno6.' + k); } catch { return null; } }, scrivi: (k, v) => { try { localStorage.setItem('interno6.' + k, v); } catch { /* resta per questa sessione */ } } };
