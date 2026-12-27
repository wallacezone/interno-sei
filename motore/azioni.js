// Tutto ciò che il giocatore può fare fuori da assemblee e cantine. Ogni azione restituisce true se è avvenuta.
import * as B from './bilanciamento.js';
import { annota, nuovo, popolazione, quanti, soffriggitori, tetti } from './economia.js';

export const costo = (d, n) => Object.fromEntries(Object.entries(d.base).map(([k, v]) => [k, Math.ceil(v * d.r ** n)]));
export const puo = (g, c) => Object.entries(c).every(([k, v]) => g.r[k] >= v);
const paga = (g, c) => { for (const [k, v] of Object.entries(c)) g.r[k] -= v; };
const metti = (g, k, v) => { g.r[k] = Math.max(g.r[k], Math.min(tetti(g)[k], g.r[k] + v)); };
const passata = (g, id) => g.delibere.includes(id);

/* ---------- i primi cinque minuti ---------- */
export function pulsantiApertura(g) {
  const p = g.passo;
  if (p === 0) return ['suona6'];
  if (p <= 2) return ['suonaAncora'];
  if (p === 3) return ['suona7'];
  if (p === 4) return ['dico8', 'dicoLuce'];
  if (p === 5) return g.r.soffritto >= 5 ? ['lasciaPiatti', 'chiediSoffritto'] : ['chiediSoffritto'];
  if (p === 6) return ['chiediSoffritto', ...(g.clic < 3 ? ['grida' + (g.clic ? 'Ancora' : '')] : []), 'lampadina'];
  return [['svita'], ['avvita'], ['leggi']][p - 7] || [];
}
export const COSTO_APERTURA = { lasciaPiatti: 5, lampadina: 12 };
export function apertura(g, b) {
  if (g.fase !== 'buio' || !pulsantiApertura(g).includes(b)) return false;
  const c = COSTO_APERTURA[b]; if (c && g.r.soffritto < c) return false; if (c) g.r.soffritto -= c;
  const di = (...k) => k.forEach(x => annota(g, 'apertura.' + x));
  switch (b) {
    case 'suona6': if (g.ciclo > 1) { di('ritorno'); entra(g); return true; } di('tv'); g.passo = 1; break;
    case 'suonaAncora': di(g.passo === 1 ? 'tvAncora' : 'luceSotto'); g.passo++; break;
    case 'suona7': di('chiE'); g.passo = 4; break;
    case 'dico8': di('nonAbita', 'undiciGiorni', 'catena', 'piatto'); g.r.soffritto = 1; g.passo = 5; break;
    case 'dicoLuce': di('dal2009', 'catena', 'piatto'); g.r.soffritto = 1; g.passo = 5; break;
    case 'chiediSoffritto': { g.r.soffritto = Math.min(B.TETTI.soffritto, g.r.soffritto + 1); g.chiesti = (g.chiesti || 0) + 1; const t = { 1: 'altro', 2: 'cipolla', 4: 'nottata' }[g.chiesti]; if (t) di(t); break; }
    case 'lasciaPiatti': di('zerbino', 'cinquePaia', 'aderito', 'sfrigola'); g.aperti = [5]; g.passo = 6; g.clic = 0; break;
    case 'grida': case 'gridaAncora': di('grida' + (g.clic + 1)); g.clic++; break;
    case 'lampadina': di('dodiciPiatti', 'piattiSuoi'); g.passo = 7; break;
    case 'svita': di('etichetta'); g.passo = 8; break;
    case 'avvita': di('accende', 'megliPrima', 'siVedono'); g.passo = 9; break;
    case 'leggi': di('cartello', 'legge', 'nome'); entra(g); break;
  }
  return true;
}
function entra(g) { g.fase = 'scala'; g.novita = g.attivo; if (!g.viste.includes('soffritto')) g.viste.push('soffritto'); }
export function chiediSoffritto(g) { if (g.fase !== 'scala') return false; metti(g, 'soffritto', 2); return true; }

/* ---------- mestieri ---------- */
export function mestiereNoto(g, j) {
  return ({ soffriggitore: true, origliatore: g.aperti.length >= 3, verbalizzante: g.aperti.length >= 6, sollecitatore: passata(g, 'quote'), moccolaio: passata(g, 'cantine'), cantiniere: passata(g, 'cantinieri') })[j];
}
export function assegna(g, j, n) {
  if (j === 'soffriggitore' || !mestiereNoto(g, j)) return false;
  const ora = g.lav[j] || 0, d = Math.max(-ora, Math.min(soffriggitori(g), n)); if (!d) return false;
  g.lav[j] = ora + d; if (d > 0) annota(g, 'mestieri.' + j + '.primo', null, true); return true;
}

/* ---------- strutture ---------- */
export function strutturaNota(g, k) {
  if (quanti(g, k)) return true;
  return ({ interno: true, fornello: g.aperti.length >= 4, dispensa: g.aperti.length >= 6, zerbino: g.aperti.length >= 5 && g.r.pettegolezzi > 0, bacheca: g.r.verbali > 0 || g.convocazioni > 0,
    cassetta: passata(g, 'quote'), portaombrelli: g.discese > 0 || passata(g, 'cantinieri'), ascensore: passata(g, 'ascensore'), sopralzo: passata(g, 'sopraelevazione') })[k];
}
export const costoStruttura = (g, k) => costo(B.STRUTTURE[k], quanti(g, k));
export const permessoSopralzo = g => g.piani14 > quanti(g, 'sopralzo');
export function costruisci(g, k) {
  const S = B.STRUTTURE[k], c = costoStruttura(g, k);
  if (!S || g.fase !== 'scala' || !strutturaNota(g, k) || quanti(g, k) >= (S.max ?? Infinity) || !puo(g, c) || (k === 'sopralzo' && !permessoSopralzo(g))) return false;
  if (k === 'interno' && g.aperti.length >= B.APERTURE.length) return false;
  paga(g, c); g.s[k] = quanti(g, k) + 1;
  if (k === 'interno') { const u = B.APERTURE.find(x => !g.aperti.includes(x)); g.aperti.push(u); annota(g, 'porte.' + u, null, true); }
  else if (k === 'sopralzo') { g.eccedenti += B.SOPRALZO.condomini; g.millesimi += B.SOPRALZO.millesimi; annota(g, 'sopralzi.' + quanti(g, k), null, true); annota(g, 'nuovi.' + quanti(g, k), null, true); }
  else annota(g, 'strutture.' + k + '.testi.' + quanti(g, k), null, true);
  return true;
}

/* ---------- a cosa serve una risorsa: solo ciò che il giocatore conosce già ---------- */
export function usi(g, k) {
  const sale = g.aperti.length >= B.ASSEMBLEA.daCondomini, S14 = B.CIVICO14, si = [];
  for (const [s, d] of Object.entries(B.STRUTTURE)) if (d.base[k] && strutturaNota(g, s) && quanti(g, s) < (d.max ?? Infinity) && (s !== 'interno' || g.aperti.length < B.APERTURE.length)) si.push(s);
  for (const [j, M] of Object.entries(B.MESTIERI)) if (M.usa?.[k] && mestiereNoto(g, j)) si.push(j);
  if (k === 'pettegolezzi' && g.aperti.length >= 6 && daIndagare(g)) si.push('fascicolo');
  if (sale && (k === 'verbali' || (k === 'quote' && passata(g, 'quote')))) si.push('convocare');
  if (sale && k === 'pettegolezzi') si.push('parola'); if (sale && k === 'verbali') si.push('lettura'); if (sale && k === 'quote' && passata(g, 'quote')) si.push('busta');
  if (k === 'moccoli' && passata(g, 'cantine')) si.push('discesa');
  if (aperto14(g)) for (const x of ['dispetto', 'trattato', 'spia', 'aiuto', 'baratto']) if (S14[x].base[k]) si.push(x);
  return si;
}
export const fonti = (g, k) => [k === 'soffritto' && popolazione(g) < 12 && g.ciclo === 1 && 'mano', k === 'cianfrusaglie' && passata(g, 'cantine') && 'discesa', k === 'quote' && aperto14(g) && 'baratto'].filter(Boolean);
export const scoperti = (g, k) => Object.keys(B.MESTIERI).filter(j => j !== 'soffriggitore' && B.MESTIERI[j].da[k] && mestiereNoto(g, j) && !g.lav[j]);
export const spazio = (g, k) => Object.keys(B.STRUTTURE).filter(s => B.STRUTTURE[s].tetto?.[k] && strutturaNota(g, s));

// Quando un costo supera il tetto: quali strutture mancano, e quante, per poterlo mettere da parte.
export function ampliare(g, c) {
  const s = { ...g.s }, mancano = {};
  for (const [k, v] of Object.entries(c)) {
    const x = spazio(g, k)[0]; if (!x) { if (tetti({ ...g, s })[k] < v) return {}; continue; }
    while (tetti({ ...g, s })[k] < v && (mancano[x] || 0) < 50) { s[x] = (s[x] || 0) + 1; mancano[x] = (mancano[x] || 0) + 1; }
  }
  return mancano;
}

/* ---------- fascicoli: i punti deboli ---------- */
export const costoFascicolo = g => costo(B.FASCICOLO, g.noti.length);
export const daIndagare = g => g.aperti.find(u => !g.noti.includes(u));
export function indaga(g) {
  const u = daIndagare(g), c = costoFascicolo(g); if (!u || g.aperti.length < 6 || !puo(g, c)) return false;
  paga(g, c); g.noti.push(u); annota(g, 'debolezze.' + u, null, true); return true;
}

/* ---------- civico 14 ---------- */
const aperto14 = g => passata(g, 'civico14');
export const costoDispetto = g => { const c = costo(B.CIVICO14.dispetto, g.dispetti); if (g.spiato) for (const k in c) c[k] = Math.ceil(c[k] * (1 - B.CIVICO14.spia.sconto)); return c; };
export const costoTrattato = g => costo(B.CIVICO14.trattato, g.trattati);
export const costoSpia = g => costo(B.CIVICO14.spia, g.spie);
export const costoBaratto = g => costo(B.CIVICO14.baratto, Math.min(g.baratti, 14));
export const premioBaratto = g => Math.round(B.CIVICO14.baratto.quote * B.CIVICO14.baratto.r ** Math.min(g.baratti, 14));
export const provocabile = g => aperto14(g) && !g.cantiere && g.piani14 < B.STRUTTURE.sopralzo.max;
function offendi(g, n) {
  g.invidia += n;
  if (g.invidia >= B.CIVICO14.invidia) { g.invidia -= B.CIVICO14.invidia; g.cantiere = B.CIVICO14.ore * 3600; annota(g, 'quattordici.ponteggio.' + (g.piani14 + 1), null, true); }
}
export function dispetto(g) { const c = costoDispetto(g); if (!provocabile(g) || !puo(g, c)) return false; paga(g, c); g.spiato = false; g.dispetti++; annota(g, 'quattordici.dispetti.' + g.dispetti, null, true); offendi(g, B.CIVICO14.dispetto.invidia); return true; }
export function trattato(g) { const c = costoTrattato(g); if (!provocabile(g) || !puo(g, c)) return false; paga(g, c); g.trattati++; annota(g, 'quattordici.trattati.' + g.trattati, null, true); offendi(g, B.CIVICO14.trattato.invidia); return true; }
export function spia(g) { const c = costoSpia(g); if (!aperto14(g) || g.spiato || !puo(g, c)) return false; paga(g, c); g.spie++; g.spiato = true; annota(g, 'quattordici.spie.' + g.spie, null, true); return true; }
export function aiuta(g) { const c = costo(B.CIVICO14.aiuto, 0); if (!g.cantiere || !puo(g, c)) return false; paga(g, c); g.aiuti++; annota(g, 'quattordici.aiuti.' + g.aiuti, null, true); g.cantiere = Math.max(1, g.cantiere - B.CIVICO14.aiuto.minuti * 60); return true; }
export function baratta(g) {
  const c = costoBaratto(g); if (!aperto14(g) || !puo(g, c)) return false;
  paga(g, c); metti(g, 'quote', premioBaratto(g)); g.baratti++; annota(g, 'quattordici.baratti.' + g.baratti, null, true);
  if (g.baratti === B.CIVICO14.baratto.giro) g.crediti++; return true;
}

/* ---------- ristrutturazione ---------- */
// Al 14 se lo ricordano: chi ha fatto più dispetti che trattati si porta dietro un rancore in più.
export function lascito(g) { return { fondamenta: Math.floor((g.millesimi - 1000) / B.SOPRALZO.millesimi), crediti: Math.floor(Math.sqrt(g.incassate / B.PRESTIGIO.creditiOgni)), rancori: g.rancori + (g.dispetti > g.trattati * 2 ? 1 : 0) }; }
export function ristruttura(g) {
  if (g.fase !== 'collaudo') return false;
  const l = lascito(g), n = nuovo(g.seme);
  Object.assign(n, { ciclo: g.ciclo + 1, tempo: g.tempo, attivo: g.attivo, novita: g.attivo, fondamenta: g.fondamenta + l.fondamenta, crediti: g.crediti + l.crediti, rancori: l.rancori,
    abusi: g.abusi, usati: g.usati, viste: ['soffritto'], fuori: g.fuori, noti: g.noti, seminato: g.seminato });
  n.aperti = B.APERTURE.slice(0, 7); n.s = { interno: 3 }; n.r.soffritto = 60; // ormai ti conoscono: aprono da soli
  for (const k of Object.keys(g)) delete g[k]; Object.assign(g, n); return true;
}
export function compraAbuso(g, k) {
  const a = B.PRESTIGIO.abusi[k]; if (!a || g.ciclo < 2 || g.fase !== 'scala' || g.abusi.includes(k) || g.crediti < a.costo) return false;
  g.crediti -= a.costo; g.abusi.push(k); if (k === 'silenzioAssenso' && !passata(g, 'quote')) { g.delibere.push('quote'); g.convocazioni++; }
  annota(g, 'abusi.' + k + '.testo', null, true); return true;
}
export { popolazione };
