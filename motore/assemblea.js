// Assemblee. Si vince con la maggioranza dei presenti e un terzo del valore (metà per le decisioni gravi), art. 1136.
import * as B from './bilanciamento.js';
import { annota, caso, occupato, quanti, sgombra } from './economia.js';

const A = B.ASSEMBLEA;
export const delibera = id => B.DELIBERE.find(d => d.id === id);
export const prossima = g => B.DELIBERE.find(d => !g.delibere.includes(d.id));
export function condizione(g, d) {
  if (!d.dopo) return true;
  const [k, v] = d.dopo;
  return (k === 'sopralzi' ? quanti(g, 'sopralzo') : g[k]) >= v;
}
// Il prezzo di una parola buona e di una busta dipende da cosa si sta votando.
export const prezzoConvincere = g => (g.assemblea ? delibera(g.assemblea.id) : prossima(g)).parola;
export const prezzoCorrompere = (g, x) => Math.max(A.corrompere.minimo, Math.ceil((delibera(g.assemblea.id).costo.quote || 0) * A.corrompere.quota * x.m / A.corrompere.su));

export function convoca(g, id) {
  const d = delibera(id);
  if (!d || occupato(g) || g.aperti.length < A.daCondomini || prossima(g) !== d || !condizione(g, d)) return false;
  if (!Object.entries(d.costo).every(([k, v]) => g.r[k] >= v)) return false;
  sgombra(g);
  for (const [k, v] of Object.entries(d.costo)) g.r[k] -= v;
  g.convocazioni++;
  annota(g, 'prima.' + (id === 'demolizione' ? id : g.convocazioni), null, true); // la prima convocazione va sempre deserta
  const umore = (d.umore || 0) - (g.ciclo > 1 ? 1 : 0) * (g.rancori > B.PRESTIGIO.troppiRancori ? 1 : 0);
  const siede = u => { const U = B.UNITA[u]; const s = u === 6 ? -3 : Math.max(-3, Math.min(2, U.s + umore + Math.floor(caso(g) * 3) - 1)); return { u, m: U.m, s, p: U.p + Math.floor(caso(g) * 3), noto: g.noti.includes(u), sentito: false }; };
  let dentro = g.aperti.filter(u => caso(g) < A.presenza || u === A.presidente);
  for (const u of g.aperti) if (dentro.length < A.minimo && !dentro.includes(u)) dentro.push(u);
  dentro.sort((a, b) => a - b);
  const presenti = [siede(6), ...dentro.map(siede)].sort((a, b) => a.u - b.u);
  for (let i = 0; i < g.eccedenti; i++) presenti.push({ u: 100 + i, m: B.SOPRALZO.millesimi / B.SOPRALZO.condomini, s: 1, p: 99, noto: false, sentito: true, eccede: true });
  g.assemblea = { id, soglia: d.soglia || A.soglia, turno: 0, presenti, verbale: [], usciti: 0, venuti: presenti.filter(x => !x.eccede).map(x => x.u) };
  return true;
}

export function conta(a) {
  const veri = a.presenti.filter(x => !x.eccede), ecc = a.presenti.filter(x => x.eccede).reduce((t, x) => t + x.m, 0);
  const som = f => veri.filter(f).reduce((t, x) => t + x.m, 0);
  const si = veri.filter(x => x.s > 0).length;
  const favore = som(x => x.s > 0) + ecc, contro = som(x => x.s < 0) + ecc, valore = som(() => true) + ecc;
  const valida = veri.length >= A.teste && valore >= A.soglia;
  const passa = valida && si > veri.length / 2 && favore >= a.soglia;
  return { teste: veri.length, si, favore: Math.round(favore), contro: Math.round(contro), valore: Math.round(valore), eccesso: Math.round(ecc), valida, passa, doppia: passa && ecc > 0 && contro >= A.respinta };
}

// Con i piani in più una delibera può uscire approvata e respinta insieme. Conta solo per quelle che hanno un effetto contrario:
// quanto danno da approvate (pieno) e quanto resta se escono in tutti e due i modi (netto), in percentuale.
export function rischioDoppia(g, id) {
  const e = B.EFFETTI[id]; if (!e?.contro || !g.eccedenti) return null; const pc = x => Math.round((x - 1) * 100), [k] = Object.keys(e.contro);
  return { m: g.eccedenti * B.SOPRALZO.millesimi / B.SOPRALZO.condomini, no: A.respinta, pieno: pc(e[k]), netto: pc(e[k] * e.contro[k]) };
}

// La demolizione chiude il ciclo e non dipende da chi vota: se c'è il numero legale, metà a favore e metà contro.
export const decisa = (g, id) => id === 'demolizione' ? { tutto: g.millesimi, meta: g.millesimi / 2 } : null;

const dice = (a, k, p) => { a.verbale.push(p ? { k, p } : { k }); };

// Chi perde un grado e non è più favorevole lo dice: altrimenti il conto cambia senza motivo apparente.
function vacilla(a, x) { x.s--; return x.s === 0 ? () => dice(a, 'assemblea.ripensa', { u: x.u }) : () => {}; }
function fineTurno(g, a, appena) { // chi ha appena detto sì non cambia idea nello stesso turno
  a.turno++;
  if (caso(g) < A.disturbo) {
    const v = a.presenti.filter(x => x.s > 0 && !x.eccede && x.u !== appena);
    if (v.length) { const x = v[Math.floor(caso(g) * v.length)], poi = vacilla(a, x); dice(a, 'assemblea.disturbo.' + ({ 5: 'scarpe', 12: 'bruno' }[x.u] || 1 + Math.floor(caso(g) * 8)), { u: x.u }); poi(); }
  }
  if (a.turno >= A.turni) { if (a.turno === A.turni) dice(a, 'assemblea.tardi'); stanca(a, 2); }
}
function stanca(a, n) {
  for (const x of a.presenti) x.p -= n;
  const via = a.presenti.filter(x => x.p <= 0); a.presenti = a.presenti.filter(x => x.p > 0); a.usciti += via.length;
  for (const x of via) dice(a, 'assemblea.esce.' + (1 + (a.usciti + x.u) % 6), { u: x.u });
}
const trova = (a, u) => a.presenti.find(x => x.u === u && !x.eccede);

// Con il punto debole si arriva sempre al sì. Senza, ci si avvicina di un grado, e può non bastare.
export const dopoConvinto = x => x.noto ? Math.max(1, x.s + 2) : x.s + 1;
export function convinci(g, u) {
  const a = g.assemblea, x = a && trova(a, u), c = prezzoConvincere(g);
  if (!x || x.sentito || x.s > 0 || u === 6 || g.r.pettegolezzi < c) return false;
  g.r.pettegolezzi -= c; x.sentito = true; x.s = dopoConvinto(x);
  dice(a, x.noto ? 'convinto.' + u : x.s > 0 ? 'assemblea.convinto' : 'assemblea.nonConvinto', { u }); fineTurno(g, a, u); return true;
}
export function corrompi(g, u) {
  const a = g.assemblea, x = a && trova(a, u); if (!x || x.s > 0 || u === 6) return false;
  const c = prezzoCorrompere(g, x); if (g.r.quote < c) return false;
  g.r.quote -= c; x.s = 3; g.rancori++; g.buste[u] = (g.buste[u] || 0) + 1;
  const v = a.presenti.filter(y => y !== x && !y.eccede && y.s > -3 && y.u !== 6);
  const w = v.length ? v[Math.floor(caso(g) * v.length)] : null, poi = w && vacilla(a, w);
  dice(a, 'assemblea.corrotto.' + (1 + Math.floor(caso(g) * 5)), { u }); if (w) { dice(a, 'assemblea.testimone', { u: w.u }); poi(); }
  fineTurno(g, a, u); return true;
}
export function sfinisci(g) {
  const a = g.assemblea; if (!a || g.r.verbali < A.sfinire) return false;
  g.r.verbali -= A.sfinire; a.letture = (a.letture || 0) + 1; dice(a, 'assemblea.lettura.' + Math.min(a.letture, 6)); stanca(a, A.noia); fineTurno(g, a); return true;
}

export function vota(g) {
  const a = g.assemblea; if (!a || a.esito) return false;
  const c = conta(a), d = delibera(a.id); let esito;
  if (!c.valida) esito = 'deserta';
  else if (a.id === 'demolizione') { esito = 'doppia'; c.favore = c.contro = decisa(g, a.id).meta; }
  else if (c.passa) esito = c.doppia ? 'doppia' : 'approvata';
  else esito = 'respinta';
  if (esito === 'respinta' || esito === 'deserta') {
    if (g.abusi.includes('vizio') && !g.vizioUsato && esito === 'respinta') { g.vizioUsato = true; esito = 'vizio'; }
    else { g.bocciate++; for (const [k, v] of Object.entries(d.costo)) g.r[k] += Math.floor(v / 2); }
  }
  a.esito = { tipo: esito, ...c };
  for (const u of a.venuti || a.presenti.filter(x => !x.eccede).map(x => x.u)) g.sedute[u] = { id: a.id, s: trova(a, u)?.s ?? null }; // null: è uscito prima del voto
  if (['approvata', 'doppia', 'vizio'].includes(esito)) {
    g.delibere.push(a.id); if (esito === 'doppia') g.doppie.push(a.id);
    annota(g, 'delibere.' + a.id + '.testo', null, true);
    if (esito === 'doppia' && a.id !== 'demolizione') annota(g, 'eventi.doppia', { id: a.id });
  } else annota(g, esito === 'deserta' ? 'eventi.deserta' : 'eventi.respinta.' + Math.min(g.bocciate, 5), null, true);
  return true;
}
export function chiudi(g) {
  const a = g.assemblea; if (!a || !a.esito) return false;
  g.assemblea = null; if (g.delibere.includes('demolizione')) { g.fase = 'collaudo'; }
  return true;
}
