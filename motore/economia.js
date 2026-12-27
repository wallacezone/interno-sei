// Stato, produzione e scorrere del tempo. Nessun riferimento allo schermo né ai testi.
import * as B from './bilanciamento.js';

export const VERSIONE = 1;

export function caso(g) { // generatore riproducibile: il seme vive nel salvataggio
  g.seme = (Math.imul(g.seme, 1664525) + 1013904223) >>> 0;
  return ((g.seme ^ (g.seme >>> 15)) >>> 0) / 2 ** 32;
}

export function nuovo(seme = 1) {
  return {
    versione: VERSIONE, seme: seme >>> 0, ciclo: 1, fase: 'buio', passo: 0, clic: 0,
    tempo: 0, attivo: 0, novita: 0,
    r: Object.fromEntries(B.RISORSE.map(k => [k, 0])), viste: [], persi: {}, incassate: 0,
    aperti: [], eccedenti: 0, millesimi: 1000, s: {}, lav: {},
    delibere: [], doppie: [], convocazioni: 0, bocciate: 0, vizioUsato: false,
    noti: [], assemblea: null, sedute: {}, buste: {}, // sedute: ultimo voto di ogni interno; buste: quante ne ha accettate
    cantina: null, seminato: 0, reperti: 0, discese: 0,
    piani14: 0, invidia: 0, cantiere: 0, dispetti: 0, trattati: 0, spie: 0, spiato: false, aiuti: 0, baratti: 0,
    rancori: 0, fondamenta: 0, crediti: 0, abusi: [],
    registro: [], scritti: 0, usati: [], fuori: 0,
  };
}

export const quanti = (g, k) => g.s[k] || 0;
export const popolazione = g => g.aperti.length + g.eccedenti;
export const occupati = g => Object.values(g.lav).reduce((a, b) => a + b, 0);
export const soffriggitori = g => Math.max(0, popolazione(g) - occupati(g));

// Chi carica i testi dice al motore quali chiavi esistono: senza testo non c'è novità, e il registro tace.
export const testi = { esiste: () => true };

export const pronta = (g, k) => [B.PRIMA[k] ?? []].flat().every(x => typeof x === 'number' ? g.aperti.includes(x) : g.delibere.includes(x) || (x === 'bacheca' && quanti(g, x) > 0));
// unico = true: il testo esce una volta sola in tutta la partita, anche dopo la ristrutturazione
export function annota(g, k, p, unico = false) {
  if (!testi.esiste(k) || !pronta(g, k)) return false;
  if (unico) { if (g.usati.includes(k)) return false; g.usati.push(k); g.novita = g.attivo; }
  g.registro.push(p ? { k, p } : { k }); g.scritti++;
  if (g.registro.length > 80) g.registro.splice(0, g.registro.length - 80);
  return true;
}

export function tetti(g) {
  const t = { ...B.TETTI };
  for (const [k, v] of Object.entries(B.STRUTTURE)) if (v.tetto) for (const [r, f] of Object.entries(v.tetto)) t[r] *= f ** quanti(g, k);
  if (g.abusi.includes('soppalco')) for (const k in t) t[k] *= B.PRESTIGIO.abusi.soppalco.tetti;
  for (const k in t) t[k] = Math.floor(t[k]);
  return t;
}

export function rese(g) {
  const m = Object.fromEntries(B.RISORSE.map(k => [k, 1 + B.PRESTIGIO.resaFondamenta * g.fondamenta]));
  const applica = e => { for (const [k, v] of Object.entries(e)) if (k === 'tutto') B.RISORSE.forEach(r => { m[r] *= v; }); else if (k !== 'contro') m[k] *= v; };
  for (const id of g.delibere) if (B.EFFETTI[id]) { applica(B.EFFETTI[id]); if (g.doppie.includes(id)) applica(B.EFFETTI[id].contro || {}); }
  for (const [k, v] of Object.entries(B.STRUTTURE)) if (v.resa) for (const [r, f] of Object.entries(v.resa)) m[r] *= 1 + f * quanti(g, k);
  m.quote *= g.millesimi / 1000;
  const ranc = 1 + B.PRESTIGIO.resaRancori * Math.min(g.ciclo > 1 ? g.rancori : 0, B.PRESTIGIO.maxRancori);
  m.lamentele *= ranc; m.verbali *= ranc;
  return m;
}

export function cantiere(g, secondi) {
  if (g.cantiere <= 0) return;
  g.cantiere -= secondi;
  if (g.cantiere <= 0) { g.cantiere = 0; g.piani14++; annota(g, 'quattordici.piano.' + g.piani14, null, true); }
}

const inizio = {};
function passo(g, t, m) {
  const r = g.r, pop = popolazione(g);
  for (const k of B.RISORSE) inizio[k] = r[k];
  const metti = (k, v) => {
    r[k] = Math.max(0, r[k] + v);
  };
  metti('soffritto', soffriggitori(g) * B.MESTIERI.soffriggitore.da.soffritto * m.soffritto - pop * B.CONSUMO_SOFFRITTO);
  const fame = r.soffritto <= 0 && pop > 1 ? 0.5 : 1;
  metti('lamentele', pop * B.LAMENTELE_BASE * m.lamentele);
  for (const j in g.lav) {
    const q = g.lav[j]; if (!q) continue;
    const M = B.MESTIERI[j]; let f = 1;
    if (M.usa) for (const k in M.usa) f = Math.min(f, r[k] / (M.usa[k] * q));
    if (f <= 0) continue;
    if (M.usa) for (const k in M.usa) metti(k, -M.usa[k] * q * f);
    for (const k in M.da) metti(k, M.da[k] * q * m[k] * f * fame);
  }
  // Il tetto si applica alla fine: chi consuma non deve lasciare la risorsa un soffio sotto il pieno per sempre.
  for (const k of B.RISORSE) {
    const y = Math.max(t[k], inizio[k]); if (r[k] > y) { g.persi[k] = (g.persi[k] || 0) + r[k] - y; r[k] = y; }
    if (k === 'quote' && r[k] > inizio[k]) g.incassate += r[k] - inizio[k];
  }
  cantiere(g, 1);
  g.tempo++;
}

// Avanza di n secondi, uno alla volta. È la stessa funzione a pagina aperta, in assenza e nel simulatore.
export function avanza(g, n) {
  if (g.fase !== 'scala') { if (g.aperti.length) for (let i = 0; i < n; i++) passo(g, B.TETTI, rese(g)); return; }
  const t = tetti(g), m = rese(g);
  for (let i = 0; i < n; i++) passo(g, t, m);
  if (g.r.soffritto <= 0 && popolazione(g) > 1) annota(g, 'eventi.senzaSoffritto', null, true);
  if (g.r.lamentele >= t.lamentele) annota(g, 'eventi.lamentelePiene', null, true);
  for (const k of B.RISORSE) if (g.r[k] > 0 && !g.viste.includes(k)) { g.viste.push(k); if (k === 'lamentele') annota(g, 'eventi.primaLamentela', null, true); }
}

// Da chiamare solo con il giocatore presente: conta l'attenzione e riempie i silenzi troppo lunghi.
export function presente(g, n = 1) {
  g.attivo += n;
  if (g.fase !== 'scala' || occupato(g) || g.attivo - g.novita < B.FUORI_PROGRAMMA.quiete) return;
  const eccede = g.millesimi > 1000;
  for (let i = 1; i <= B.FUORI_PROGRAMMA.quanti; i++) {
    if (i <= 3 && !eccede) continue; // i primi tre parlano dei millesimi eccedenti
    if (annota(g, 'fuori.' + i, null, true)) { g.fuori++; return; }
  }
}

export const tettoAssenza = g => 3600 * (g.abusi.includes('veranda') ? B.ASSENZA_ORE.veranda : g.delibere.includes('portineria') ? B.ASSENZA_ORE.portineria : B.ASSENZA_ORE.base);

// Rientro dopo un'assenza. I lavori del 14 non rispettano il tetto: non siamo noi a pagarli.
export function assenza(g, secondi) {
  const s = Math.max(0, Math.floor(secondi)), utili = Math.min(s, tettoAssenza(g));
  const prima = { ...g.r }, piani = g.piani14; g.persi = {};
  avanza(g, utili);
  cantiere(g, s - utili);
  const raccolti = {}; for (const k of B.RISORSE) { const d = g.r[k] - prima[k]; if (Math.abs(d) >= 1) raccolti[k] = Math.trunc(d); }
  const persi = {}; for (const k in g.persi) if (g.persi[k] >= 1) persi[k] = Math.floor(g.persi[k]);
  return { secondi: s, utili, raccolti, persi, piano14: g.piani14 > piani };
}

// Chi produce e chi consuma, al secondo, risorsa per risorsa: è quello che si legge toccando una risorsa.
export function contributi(g) {
  const m = rese(g), pop = popolazione(g), sof = soffriggitori(g), c = Object.fromEntries(B.RISORSE.map(k => [k, []]));
  const metti = (k, id, n, v, altro) => { if (v) c[k].push({ id, n, v, ...altro }); }, netto = k => c[k].reduce((a, x) => a + x.v, 0);
  metti('soffritto', 'soffriggitore', sof, sof * B.MESTIERI.soffriggitore.da.soffritto * m.soffritto);
  metti('soffritto', 'mangia', pop, -pop * B.CONSUMO_SOFFRITTO);
  metti('lamentele', 'lamenta', pop, pop * B.LAMENTELE_BASE * m.lamentele);
  const fame = g.r.soffritto <= 0 && netto('soffritto') <= 0 && pop > 1;
  for (const [j, q] of Object.entries(g.lav)) {
    if (!q) continue; const M = B.MESTIERI[j]; let f = 1, manca = null;
    for (const k in M.usa || {}) if (g.r[k] < M.usa[k] * q) { const x = Math.max(0, k === 'lamentele' ? netto('lamentele') / (M.usa[k] * q) : g.r[k] / (M.usa[k] * q)); if (x < f) { f = x; manca = k; } }
    for (const k in M.usa || {}) metti(k, j, q, -M.usa[k] * q * f, { resa: f, manca });
    for (const k in M.da) metti(k, j, q, M.da[k] * q * m[k] * f * (fame ? 0.5 : 1), { resa: f, manca, fame });
  }
  return c;
}
// Flusso netto al secondo, lontano dai tetti.
export const flussi = g => Object.fromEntries(Object.entries(contributi(g)).map(([k, v]) => [k, v.reduce((a, x) => a + x.v, 0)]));
// Che cosa tiene occupato il giocatore, con il nome della scheda. Una discesa già finita non conta:
// resta sullo schermo finché non la si chiude, ma non deve impedire di fare altro.
export const occupato = g => g.assemblea ? 'assemblea' : g.cantina && !g.cantina.esito ? 'cantine' : null;
export function sgombra(g) { if (g.cantina?.esito) g.cantina = null; }
