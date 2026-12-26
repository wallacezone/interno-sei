let T = {};
export async function carica(lingua = 'it') { const r = await fetch(new URL(`../testi/${lingua}.json`, import.meta.url)); if (!r.ok) throw new Error('testi ' + r.status); usa(await r.json()); }
export const usa = x => { T = x; };
export const grezzo = k => k.split('.').reduce((o, x) => o?.[x], T);
export const esiste = k => typeof grezzo(k) === 'string';
const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
// Accordi. {cambia|cambiano} e {contrario|contraria|contrari|contrarie} seguono il condomino; {n:credito|crediti} segue il numero n.
function accorda(s, p) {
  const forma = grezzo('accordo.' + p.u) || 'ms';
  return s.replace(/\{(?:(\w+):)?([^{}]*\|[^{}]*)\}/g, (_, n, scelte) => { const v = scelte.split('|'), piu = n ? String(p[n]) !== '1' : forma[1] === 'p';
    return v.length === 4 ? v[(piu ? 2 : 0) + (forma[0] === 'f' ? 1 : 0)] : v[piu ? 1 : 0]; });
}
export function t(k, p) {
  let s = grezzo(k); if (typeof s !== 'string') return '';
  if (p) { p = { ...p }; if (p.u !== undefined) { p.nome = grezzo('condomini.' + p.u) || ''; p.di = grezzo('diCondomini.' + p.u) || ''; } if (p.id) p.delibera = grezzo(`delibere.${p.id}.nome`);
    s = accorda(s, p).replace(/\{(\w+)\}/g, (_, x) => x === 'Nome' ? maiuscola(p.nome) : p[x] ?? ''); }
  return s;
}
export function num(n) {
  n = Math.floor(n + 1e-6);
  if (n < 5e4) return n.toLocaleString('it-IT', { useGrouping: true });
  if (n < 1e6) return Math.floor(n / 1e3) + ' mila';
  return (Math.floor(n / 1e5) / 10).toLocaleString('it-IT') + ' mln';
}
export const alMinuto = f => { const m = f * 60; return Math.abs(m) < 0.05 ? '0' : (m > 0 ? '+' : '−') + Math.abs(m).toLocaleString('it-IT', { maximumFractionDigits: Math.abs(m) < 10 ? 1 : 0 }); };
export function tempo(s) { if (s < 60) return t('ui.secondi', { n: Math.max(1, Math.ceil(s)) }); if (s < 5400) return t('ui.minuti', { n: Math.ceil(s / 60) }); return t('ui.ore', { n: (Math.round(s / 360) / 10).toLocaleString('it-IT') }); }
export function durata(s) { const o = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return o ? (m ? t('ui.oreMinuti', { o, m }) : o === 1 ? t('ui.unOra') : t('ui.ore', { n: o })) : m === 1 ? t('ui.unMinuto') : t('ui.soliMinuti', { m }); }
export const ora = d => d.toLocaleTimeString('it-IT', { hour: 'numeric', minute: '2-digit' });
