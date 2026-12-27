// Cantine: una mappa per ciclo, un moccolo ogni tre passi, correnti d'aria anche al ritorno.
import * as B from './bilanciamento.js';
import { annota, caso, occupato, sgombra, tetti } from './economia.js';

const C = B.CANTINA, ID = (x, y) => y * C.largo + x;
export const INGRESSO = { x: C.largo >> 1, y: 0 };
const VICINI = [[0, 1], [0, -1], [1, 0], [-1, 0]];

const memoria = new Map();
export function mappa(seme) { // ricostruita dal seme: nel salvataggio non serve
  if (memoria.has(seme)) return memoria.get(seme);
  const z = { seme: seme >>> 0 }, muro = [], dist = new Array(C.largo * C.fondo).fill(-1);
  for (let i = 0; i < C.largo * C.fondo; i++) muro.push(caso(z) < C.muri);
  muro[ID(INGRESSO.x, 0)] = muro[ID(INGRESSO.x, 1)] = false;
  const coda = [ID(INGRESSO.x, 0)]; dist[coda[0]] = 0;
  for (let q = 0; q < coda.length; q++) { const i = coda[q], x = i % C.largo, y = (i / C.largo) | 0;
    for (const [dx, dy] of VICINI) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= C.largo || b >= C.fondo) continue; const j = ID(a, b); if (!muro[j] && dist[j] < 0) { dist[j] = dist[i] + 1; coda.push(j); } } }
  if (coda.length < C.largo * C.fondo * 0.5 || Math.max(...dist) < C.reperti.at(-1)) { const m = mappa(seme + 1); memoria.set(seme, m); return m; }
  const reperti = [], mucchi = new Set();
  for (const d of C.reperti) { let v = coda.filter(i => dist[i] === d && !reperti.includes(i)); reperti.push(v[Math.floor(caso(z) * v.length)]); }
  for (const i of coda) if (dist[i] > 1 && !reperti.includes(i) && caso(z) < C.mucchi) mucchi.add(i);
  const m = { dist, reperti, mucchi }; memoria.set(seme, m); return m;
}
export const semeMappa = g => 7001 + g.ciclo * 131 + g.seminato;
export const borsa = g => Math.min(C.maxBorsa, Math.round(C.borsa * C.rBorsa ** g.discese));

export function scendi(g) {
  if (occupato(g) || !g.delibere.includes('cantine')) return false;
  const n = Math.min(borsa(g), Math.floor(g.r.moccoli)); if (n < 6) return false;
  sgombra(g);
  g.r.moccoli -= n;
  g.cantina = { ...INGRESSO, luce: n * C.passi, sacco: 0, presi: [], visti: [], trovato: 0, testi: [], esito: null };
  guarda(g); return true;
}
function guarda(g) { const c = g.cantina, L = C.luce;
  for (let y = c.y - L; y <= c.y + L; y++) for (let x = c.x - L; x <= c.x + L; x++) if (x >= 0 && y >= 0 && x < C.largo && y < C.fondo && Math.abs(x - c.x) + Math.abs(y - c.y) <= L + 1) { const i = ID(x, y); if (!c.visti.includes(i)) c.visti.push(i); } }

export function muovi(g, dx, dy) {
  const c = g.cantina; if (!c || c.esito) return false;
  const x = c.x + dx, y = c.y + dy, m = mappa(semeMappa(g));
  if (Math.abs(dx) + Math.abs(dy) !== 1 || x < 0 || y < 0 || x >= C.largo || y >= C.fondo || m.dist[ID(x, y)] < 0) return false;
  c.x = x; c.y = y; c.luce--; const i = ID(x, y), d = m.dist[i];
  if (caso(g) < C.corrente.caso) { c.luce -= C.corrente.perde; c.testi.push('cantina.corrente.' + (1 + Math.floor(caso(g) * 4))); }
  if (m.mucchi.has(i) && !c.presi.includes(i)) { c.presi.push(i); c.sacco += C.mucchio + d * C.perProfondita; c.testi.push('cantina.mucchio'); }
  if (i === m.reperti[g.reperti + c.trovato]) { c.trovato++; c.sacco += C.premio; c.testi.push('reperti.' + (g.reperti + c.trovato)); }
  guarda(g);
  if (i === ID(INGRESSO.x, 0)) return esce(g, true);
  if (c.luce <= 0) return esce(g, false);
  return true;
}
function esce(g, salvo) {
  const c = g.cantina;
  if (salvo) {
    const t = tetti(g); c.sacco = Math.floor(c.sacco);
    g.r.cianfrusaglie = Math.max(g.r.cianfrusaglie, Math.min(t.cianfrusaglie, g.r.cianfrusaglie + c.sacco));
    g.r.moccoli = Math.max(g.r.moccoli, Math.min(t.moccoli, g.r.moccoli + Math.floor(Math.max(0, c.luce) / C.passi)));
    for (let i = 1; i <= c.trovato; i++) annota(g, 'reperti.' + (g.reperti + i), null, true);
    g.reperti += c.trovato; if (c.sacco > 0) g.discese++; // entrare e uscire a mani vuote non allarga le tasche
     c.esito = 'salvo';
  } else { c.esito = 'buio'; c.sacco = 0; c.trovato = 0; annota(g, 'eventi.buio', null, true); }
  return true;
}
// un passo verso l'uscita, per la strada più corta
export function risali(g) {
  const c = g.cantina; if (!c || c.esito) return false; const m = mappa(semeMappa(g)), d = m.dist[ID(c.x, c.y)];
  const v = VICINI.find(([dx, dy]) => { const x = c.x + dx, y = c.y + dy; return x >= 0 && y >= 0 && x < C.largo && y < C.fondo && m.dist[ID(x, y)] === d - 1; });
  return v ? muovi(g, ...v) : esce(g, true);
}
export function distanza(g) { const c = g.cantina; return mappa(semeMappa(g)).dist[ID(c.x, c.y)]; }
export function indizio(g) { // da che parte sta il prossimo reperto
  const i = mappa(semeMappa(g)).reperti[g.reperti + (g.cantina?.trovato || 0)]; if (i === undefined) return null;
  const x = i % C.largo, y = (i / C.largo) | 0, da = g.cantina || INGRESSO; return { x: Math.sign(x - da.x), y: Math.sign(y - da.y), lontano: Math.abs(x - da.x) + Math.abs(y - da.y) };
}
export function lascia(g) { if (!g.cantina?.esito) return false; g.cantina = null; return true; }
export const cella = (g, x, y) => { // cosa disegnare in una casella
  const c = g.cantina, i = ID(x, y), m = mappa(semeMappa(g));
  if (c.x === x && c.y === y) return '@'; if (!c.visti.includes(i)) return ' '; if (x === INGRESSO.x && y === 0) return 'A';
  if (m.dist[i] < 0) return '#'; const n = m.reperti.indexOf(i); if (n === g.reperti + c.trovato) return '?';
  return m.mucchi.has(i) && !c.presi.includes(i) ? '*' : '.';
};
