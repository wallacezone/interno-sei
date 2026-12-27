import * as B from '../motore/bilanciamento.js';
import * as E from '../motore/economia.js';
import * as Z from '../motore/azioni.js';
import * as S from '../motore/assemblea.js';
import * as C from '../motore/cantina.js';
import { h, monta } from './dom.js';
import { Diario, N } from './ambiente.js';
import * as F from './salvataggio.js';
import { alMinuto, carica, durata, esiste, grezzo, num, ora, t, tempo } from './testi.js';
import { VERSIONE } from './versione.js';

const radice = document.getElementById('gioco'), annunci = document.getElementById('annunci'), finestra = document.getElementById('finestra');
let g, ultimo, scheda = 'scala', fermo = false, puoSalvare = true;
let righe = [], letti = 0, coda = [], prossimaRiga = 0, luce = false, riga = 0, risale = null, collaudoRiga = 0;
let gruppo = 0, giaVisti = [], entrato = 0, ultimaTesta = '';
const viste = new Set(['scala']);

/* ---------- registro: le righe nuove escono una alla volta ---------- */
function raccogli() {
  const nuove = g.scritti - letti; if (nuove <= 0) return;
  gruppo++; for (const r of g.registro.slice(-nuove)) { coda.push({ ...r, gruppo }); Diario?.scrivi('TESTO', r.k); } // subito: la pagina può chiudersi prima che la riga compaia
  letti = g.scritti;
}
function mostra(ora) {
  while (coda.length && ora >= prossimaRiga) {
    const r = coda.shift(); if (r.k === 'apertura.accende') luce = true;
    const testo = t(r.k, r.p); righe.push({ n: ++riga, k: r.k, testo, gruppo: r.gruppo, nata: ora }); if (righe.length > 60) righe.shift();
    annunci.textContent = testo; const pausa = g.fase === 'buio' || r.k.startsWith('apertura.') ? 500 + testo.length * 16 : 260;
    prossimaRiga = ora + pausa;
  }
}
function ricostruisci() { // alla riapertura il registro è già lì
  righe = g.registro.filter(r => esiste(r.k)).slice(-30).map((r, i, tutte) => ({ n: ++riga, k: r.k, testo: t(r.k, r.p), gruppo: i === tutte.length - 1 ? gruppo : -1 })); letti = g.scritti; coda = [];
  luce = g.fase !== 'buio' || g.passo >= 9;
}
// Nell'ambiente di lavoro ogni frase ha accanto «copia»: negli appunti finiscono la sua chiave in it.json e il testo.
let copiata = '';
async function copiaRiga(b, id, k, testo) {
  const rif = `[${k}] ${testo.replace(/\s+/g, ' ')}`; let ok = true;
  try { await navigator.clipboard.writeText(rif); } catch { ok = copiaAMano(rif); }
  Diario.scrivi('COPIA', k); if (!ok) return apri(t('ui.diarioRiga'), h('p', null, t('ui.diarioMano')), h('textarea', { readonly: true, rows: 4, 'aria-label': rif }, rif), Bottone(t('assenza.firma'), chiudi));
  copiata = id; b.textContent = t('ui.diarioRigaCopiata'); b.focus({ preventScroll: true });
  setTimeout(() => { if (copiata === id) copiata = ''; b.textContent = t('ui.diarioRiga'); }, 1500);
}
function copiaAMano(testo) { // dove il browser nega gli appunti alla pagina
  const a = document.createElement('textarea'); a.value = testo; a.readOnly = true; a.className = 'nascosto'; (finestra.open ? finestra : document.body).append(a); a.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { a.remove(); }
}
function Frase(props, id, k, testo, figli = testo) {
  if (!Diario) return h('p', props, figli);
  return h('p', { ...props, class: (props.class || '') + ' citabile' }, h('span', { class: 'testo' }, figli), h('button', { type: 'button', class: 'cita', 'data-cita': k, 'aria-label': t('ui.diarioRigaNome', { k }), onclick: e => copiaRiga(e.currentTarget, id, k, testo) }, t(copiata === id ? 'ui.diarioRigaCopiata' : 'ui.diarioRiga')));
}
// La riga più recente sta sempre in alto, al buio e nel palazzo. Quelle uscite insieme restano in evidenza insieme.
const Riga = r => {
  const c = 'riga' + (performance.now() - r.nata < 900 ? ' nuova' : '') + (r.gruppo === righe.at(-1).gruppo ? '' : ' scorsa');
  return r.k === 'apertura.cartello' ? Frase({ key: r.n, class: c + ' cartello' }, 'r' + r.n, r.k, r.testo, [h('span', { class: 'targa' }, t('ui.targa')), r.testo]) : Frase({ key: r.n, class: c + (/^prima\./.test(r.k) ? ' prima' : '') }, 'r' + r.n, r.k, r.testo);
};
const Righe = () => righe.slice().reverse().map(Riga);

/* ---------- azioni ---------- */
function fai(f, ...a) { if (fermo) return; const prima = Diario && { ...g.r }, ok = f(g, ...a); Diario?.azione(f.name, a, ok, prima, g); if (ok) { raccogli(); mostra(performance.now()); salva(); N.salva(copia); const v = g.assemblea && !g.assemblea.esito && g.assemblea.verbale.at(-1); if (v) annunci.textContent = t(v.k, v.p); } disegna(); return ok; }
const copia = () => ({ stato: g, ultimo });
function salva() { if (!fermo) { const ok = F.salva(g, ultimo); if (!ok && puoSalvare && !N.disponibile()) { puoSalvare = false; avviso(t('ui.nonSalva')); } } }

/* ---------- pezzi ---------- */
const Bottone = (nome, fa, attivo = true, props = {}, ...sotto) => h('button', { type: 'button', ...props, 'aria-disabled': attivo ? null : 'true', onclick: attivo ? fa : null }, h('span', { class: 'nome' }, nome), sotto);
function Costo(c, flussi, tetti) {
  const voci = Object.entries(c), pieno = voci.find(([k, v]) => v > tetti[k]);
  let attesa = 0; for (const [k, v] of voci) if (g.r[k] < v) attesa = Math.max(attesa, flussi[k] > 0 ? (v - g.r[k]) / flussi[k] : Infinity);
  return h('span', { class: 'costo' }, voci.map(([k, v], i) => h('span', { class: g.r[k] < v ? 'manca' : null }, (i ? ' · ' : '') + num(v) + ' ' + t('risorse.' + k))),
    pieno ? h('span', { class: 'quando' }, ' ' + (DaCostruire(c) ? t('ui.spazioCon', { cosa: DaCostruire(c) }) : t('ui.spazio', { risorsa: t('risorse.' + pieno[0]) }))) : attesa > 0 && attesa < 172800 ? h('span', { class: 'quando' }, ' ' + t('ui.tra', { tempo: tempo(attesa) })) : null);
}
// «6 portaombrelli e 2 cassette delle quote»: che cosa costruire perché un costo ci stia. Vuoto se ci sta già.
const DaCostruire = c => Object.entries(Z.ampliare(g, c)).map(([k, n]) => t(`strutture.${k}.conta`, { n })).join(` ${t('ui.dove.e')} `);
const Voce = (chiave, nome, desc, c, fa, D, extra = true, n = null, nota = null) => {
  const ok = extra && (!c || Z.puo(g, c));
  return h('li', { key: chiave }, Bottone(nome, fa, ok, { 'data-azione': chiave, class: 'voce' }, n ? h('span', { class: 'quanti' }, num(n)) : null, h('span', { class: 'desc' }, desc), nota ? h('span', { class: 'quando' }, nota) : c && Costo(c, D.f, D.t)));
};

/* ---------- risorse ---------- */
function Risorse(D) {
  return h('section', { class: 'risorse', 'aria-label': t('ui.risorse') },
    h('dl', null, B.RISORSE.filter(k => g.viste.includes(k)).map(k => h('div', { key: k, class: g.r[k] >= D.t[k] ? 'pieno' : null, 'data-risorsa': k }, h('dt', null, h('button', { type: 'button', 'aria-haspopup': 'dialog', 'data-azione': 'dettaglio-' + k, onclick: () => apriRisorsa(k) }, t('risorse.' + k))),
      h('dd', null, h('b', null, num(g.r[k])), h('span', null, ' / ' + num(D.t[k]))), h('dd', { class: D.f[k] < -0.0008 ? 'ritmo giu' : 'ritmo' }, g.r[k] >= D.t[k] && D.f[k] >= 0 ? t('ui.pieno') : alMinuto(D.f[k]) + t('ui.alMinuto')))),
      h('div', { key: 'pop', class: 'conto' }, h('dt', null, t('ui.condomini')), h('dd', null, h('b', null, num(E.popolazione(g))))),
      g.convocazioni > 0 && h('div', { key: 'mill', class: 'conto' + (g.millesimi > 1000 ? ' oltre' : '') }, h('dt', null, t('ui.millesimi')), h('dd', null, h('b', null, num(g.millesimi)), h('span', null, ' / ' + num(1000))))));
}

// Toccando una risorsa: chi la produce, chi la consuma, a cosa serve. Si aggiorna mentre è aperta.
let dettaglio = null, toccata = !!F.preferenza.leggi('dettagli');
function apriRisorsa(k) { if (!toccata) { toccata = true; F.preferenza.scrivi('dettagli', '1'); } apri(t('risorse.' + k), ...CorpoRisorsa(k)); dettaglio = k; disegna(); }
function CorpoRisorsa(k) {
  const T = x => 'ui.dettaglio.' + x, voci = E.contributi(g)[k], tetto = E.tetti(g)[k], netto = E.flussi(g)[k], usi = Z.usi(g, k), spazi = Z.spazio(g, k), m = Math.round((E.rese(g)[k] - 1) * 100);
  const Riga = x => h('li', { key: x.id }, h('span', null, t(T('chi.' + x.id), { n: x.n }), x.resa < 0.995 ? h('span', { class: 'desc' }, ', ' + t(T('resa'), { p: Math.round(x.resa * 100), manca: t('risorse.' + x.manca) })) : null, x.fame ? h('span', { class: 'desc' }, ', ' + t(T('fame'))) : null), h('b', { class: x.v < 0 ? 'manca' : null }, alMinuto(x.v)));
  const su = voci.filter(x => x.v > 0), giu = voci.filter(x => x.v < 0), altre = Z.fonti(g, k), scoperti = Z.scoperti(g, k);
  return [h('p', { key: 'ora' }, t(T('adesso'), { ora: num(g.r[k]), tetto: num(tetto), ritmo: alMinuto(netto) })),
    h('div', { key: 'piena', class: 'spazi' }, g.r[k] >= tetto && h('p', null, t(T('piena'))), spazi.length > 0 && h('p', { class: 'nota' }, t(T('spazio'), { cosa: spazi.map(s => t(`strutture.${s}.nome`)).join(', ') }))),
    h('section', { key: 'su' }, h('h3', null, t(T('arriva'))), h('ul', { class: 'conti' }, su.map(Riga), altre.map(x => h('li', { key: 'f-' + x }, h('span', null, t(T('fonti.' + x)))))), !su.length && !altre.length && h('p', null, t(T('nessuno'))), scoperti.length > 0 && h('p', null, t(T('assegna'), { chi: scoperti.map(j => t(`mestieri.${j}.nome`)).join(', ') })), m !== 0 && su.length > 0 && h('p', { class: 'nota' }, t(T('bonus'), { p: (m > 0 ? '+' : '−') + Math.abs(m) }))),
    giu.length > 0 && h('section', { key: 'giu' }, h('h3', null, t(T('consuma'))), h('ul', { class: 'conti' }, giu.map(Riga))),
    h('section', { key: 'serve' }, h('h3', null, t(T('serve'))), usi.length ? h('ul', { class: 'usi' }, usi.map(x => h('li', { key: x }, t(T('usi.' + x))))) : h('p', null, t(T('niente')))),
    Bottone(t('assenza.firma'), chiudi, true, { key: 'via', 'data-azione': 'chiudiRisorsa' })];
}

/* ---------- scala A ---------- */
function Scala(D) {
  const strutture = Object.keys(B.STRUTTURE).filter(k => Z.strutturaNota(g, k)), lib = E.soffriggitori(g), u = Z.daIndagare(g);
  return [
    !toccata && h('p', { key: 'tocca', class: 'nota' }, t('ui.toccaRisorsa')),
    E.popolazione(g) < 12 && g.ciclo === 1 && h('div', { key: 'mano', class: 'mano' }, Bottone(t('pulsanti.chiediSoffritto'), () => fai(Z.chiediSoffritto), true, { 'data-azione': 'soffritto' })),
    g.aperti.length >= 3 && h('section', { key: 'inc' }, h('h2', null, t('ui.incarichi')), h('p', { class: 'nota' }, t('ui.incarichiNota')), h('ul', { class: 'incarichi' }, Object.keys(B.MESTIERI).filter(j => Z.mestiereNoto(g, j)).map(j => {
      const nome = t(`mestieri.${j}.nome`), n = j === 'soffriggitore' ? lib : g.lav[j] || 0;
      return h('li', { key: j }, h('span', { class: 'chi' }, h('b', null, nome), h('span', { class: 'desc' }, t(`mestieri.${j}.desc`))), j === 'soffriggitore' ? h('span', { class: 'fisso' }, num(n)) :
        h('span', { class: 'passo' }, h('button', { type: 'button', 'aria-label': t('ui.meno', { nome }), 'data-azione': 'meno-' + j, 'aria-disabled': n ? null : 'true', onclick: e => fai(Z.assegna, j, e.shiftKey ? -5 : -1) }, '−'), h('output', null, num(n)),
          h('button', { type: 'button', 'aria-label': t('ui.piu', { nome }), 'data-azione': 'piu-' + j, 'aria-disabled': lib ? null : 'true', onclick: e => fai(Z.assegna, j, e.shiftKey ? 5 : 1) }, '+')));
    }))),
    h('section', { key: 'lav' }, h('h2', null, t('ui.lavori')), h('ul', { class: 'voci' }, strutture.map(k => {
      const n = E.quanti(g, k), fine = n >= (B.STRUTTURE[k].max ?? Infinity) || (k === 'interno' && g.aperti.length >= B.APERTURE.length); if (fine && k === 'interno') return null;
      const permesso = k !== 'sopralzo' || Z.permessoSopralzo(g);
      return Voce(k, t(`strutture.${k}.nome`), k === 'sopralzo' && fine ? t('ui.pianiFiniti') : t(`strutture.${k}.desc`, k === 'sopralzo' ? { piano: t('ui.piani.' + n) } : undefined), fine ? null : Z.costoStruttura(g, k), () => fai(Z.costruisci, k), D, !fine && permesso, k === 'interno' ? null : n, fine ? t('ui.completo') : permesso ? null : t('ui.serve14'));
    }), u && g.aperti.length >= 6 && Voce('indaga', t('ui.fascicolo'), t('ui.fascicoloDesc', { u }), Z.costoFascicolo(g), () => fai(Z.indaga), D))),
  ];
}

/* ---------- interni: quello che si sa di chi ha aperto ---------- */
// Chi non ha un interno, con le frasi che lo riguardano: compare chi il giocatore ha già incontrato. Le frasi dell'apertura le hanno lette tutti.
const PERSONAGGI = {
  gina: ['delibere.portineria.testo', 'fuori.13', 'fuori.16', 'assenza.fatti.12', 'reperti.9'], cavagna: ['apertura.etichetta', 'fuori.16', 'delibere.civico14.testo'],
  cantiniere: ['mestieri.cantiniere.primo'], zio: ['quattordici.trattati.2'], geranio: ['apertura.siVedono', 'strutture.bacheca.testi.3', 'fuori.5', 'fuori.11'],
}, MIE = ['apertura.nonAbita', 'apertura.undiciGiorni', 'apertura.nome', 'reperti.10', 'assenza.fatti.8'];
const letta = k => k.startsWith('apertura.') || g.usati.includes(k.replace('assenza.fatti.', '·a'));
const Lette = (chi, chiavi) => chiavi.filter(letta).map(k => { const testo = t(k).replace(/^./, x => x.toUpperCase()); return Frase({ key: k }, chi + k, k, testo); });
function Interni() {
  const votato = g.convocazioni > 0, chi = [...g.aperti, 8, ...(votato ? [6] : [])].sort((a, b) => a - b), Se = (u, k) => esiste(k) && Frase({ key: k }, 'i' + k, k, t(k), senzaNumero(t(k), u));
  return [h('section', { key: 'int' }, h('h2', null, t('ui.schede.interni')), h('p', { class: 'nota' }, t('ui.interniQuanti', { n: g.aperti.length }), g.eccedenti > 0 && ' ' + t('ui.interniSopra', { n: g.eccedenti })),
    h('ul', { class: 'interni' }, chi.map(u => {
      if (u === 8) return h('li', { key: u, 'data-interno': u }, h('h3', null, h('span', { class: 'numero' }, t('ui.interno', { n: u })), ' ', h('span', { class: 'nome' }, t('ui.tu'))), Lette('io', MIE),
        votato && h('p', { class: 'nota' }, [t('ui.millesimiSuoi', { m: B.UNITA[u].m }), t('ui.tuoRuolo'), t('ui.tuoConto', { n: g.convocazioni, ok: g.delibere.length })].join(' ')));
      const v = g.sedute[u], nome = u === 6 ? t('ui.sconosciuto') : grezzo('condomini.' + u);
      const dati = [votato && t('ui.millesimiSuoi', { m: B.UNITA[u].m }), v && t('ui.votoSuo.' + (v.s === null ? 'via' : v.s > 0 ? 'si' : v.s < 0 ? 'no' : 'boh'), { u, id: v.id }), g.buste[u] > 0 && t('ui.busteSue', { b: g.buste[u] })].filter(Boolean);
      return h('li', { key: u, 'data-interno': u }, h('h3', null, h('span', { class: 'numero' }, t('ui.interno', { n: u })), ' ', h('span', { class: 'nome' }, nome)),
        u === 6 ? g.usati.includes('eventi.respinta.1') && Se(u, 'eventi.respinta.1') : Se(u, u === 5 ? 'apertura.aderito' : 'porte.' + u),
        u !== 6 && (g.noti.includes(u) ? Se(u, 'debolezze.' + u) : h('p', { class: 'nota' }, t('ui.deboleIgnoto'))),
        dati.length > 0 && h('p', { class: 'nota' }, dati.join(' ')));
    }), Array.from({ length: g.eccedenti }, (_, i) => { const u = B.SOPRALZO.primo + i; // chi abita nei piani in più
      return h('li', { key: u, 'data-interno': u }, h('h3', null, h('span', { class: 'numero' }, t('ui.interno', { n: u })), ' ', h('span', { class: 'nome' }, grezzo('condomini.' + u))), Se(u, 'porte.' + u),
        h('p', { class: 'nota' }, t('ui.pianoSuo', { piano: t('ui.piani.' + Math.floor(i / B.SOPRALZO.condomini)), m: B.SOPRALZO.millesimi / B.SOPRALZO.condomini }))); }))),
  h('section', { key: 'altri' }, h('h2', null, t('ui.senzaInterno')), h('ul', { class: 'interni' }, Object.entries(PERSONAGGI).filter(([, frasi]) => frasi.some(letta)).map(([id, frasi]) =>
    h('li', { key: id, 'data-personaggio': id }, h('h3', null, h('span', { class: 'numero' }, t(`personaggi.${id}.dove`)), ' ', h('span', { class: 'nome' }, t(`personaggi.${id}.nome`))), Lette(id, frasi)))))];
}
const senzaNumero = (testo, u) => { const n = t('ui.interno', { n: u }) + '. '; return testo.startsWith(n) ? testo.slice(n.length) : testo; }; // il numero è già nel titolo

const vai = s => { scheda = s; viste.add(s); disegna(); scrollTo(0, 0); };
// Un pulsante che adesso non può funzionare lo dice, e porta dove c'è qualcosa da finire.
const Occupato = () => { const o = E.occupato(g); return o && h('div', { key: 'occ' }, h('p', null, t('ui.occupato.' + o)), Bottone(t('ui.occupatoVai.' + o), () => vai(o), true, { 'data-azione': 'vaiOccupato' })); };

/* ---------- assemblea ---------- */
// Approvata e respinta insieme: non si può immaginare, quindi si spiega prima di convocare, durante il voto e dopo.
function Doppia(id, breve = false) {
  const r = S.rischioDoppia(g, id); if (!r) return null; const p = { ...r, contro: t(`delibere.${id}.contro`).replace(/\.$/, '').replace(/^./, x => x.toLowerCase()) };
  return h('div', { key: 'doppia', class: 'doppia', 'data-doppia': id }, h('p', null, h('b', null, t('ui.doppia.titolo')), ' ', t(breve ? 'ui.doppia.breve' : 'ui.doppia.perche', p)), !breve && h('p', null, t('ui.doppia.costa', p)), h('p', null, t('ui.doppia.evita', p)));
}
function Assemblea(D) {
  const a = g.assemblea; if (a) return Seduta(a, D);
  const d = S.prossima(g);
  let corpo;
  if (g.aperti.length < B.ASSEMBLEA.daCondomini) corpo = h('p', null, t('ui.servono', { n: B.ASSEMBLEA.daCondomini }));
  else if (!d) corpo = h('p', null, t('ui.nienteAltro'));
  else { const ok = S.condizione(g, d), [k, v] = d.dopo || [], gia = S.decisa(g, d.id); corpo = [h('h3', null, t(`delibere.${d.id}.nome`)), ok && d.dopo && h('p', null, t(`delibere.${d.id}.perche`)), h('p', null, h('b', null, t('ui.effetto') + ': '), t(`delibere.${d.id}.desc`)), !(gia && ok) && h('p', { class: 'nota' }, t('ui.servonoVoti', { soglia: d.soglia || B.ASSEMBLEA.soglia })), d.soglia && !(gia && ok) && h('p', { class: 'nota' }, t('ui.grave', { soglia: d.soglia, solita: B.ASSEMBLEA.soglia })), ok && Doppia(d.id), ok && Decisa(d.id),
    ok ? [!gia && h('p', { class: 'nota' }, t('ui.prezzoParola', { n: num(d.parola) }) + ' ' + t('ui.costoSedia')), h('ul', { class: 'voci' }, Voce('convoca', t('ui.convoca'), '', d.costo, () => fai(S.convoca, d.id), D, !E.occupato(g))), Occupato()] : h('p', { class: 'attesa' }, t('ui.dopo.' + k, { v, ora: k === 'sopralzi' ? E.quanti(g, 'sopralzo') : g[k] })), !ok && k === 'piani14' && Bottone(t('ui.vai14'), () => vai('civico14'), true, { 'data-azione': 'vaiCivico14' })]; }
  return [h('section', { key: 'ordine', class: 'ordine' }, h('h2', null, t('ui.ordine')), corpo),
    g.delibere.length > 0 && h('section', { key: 'approvate' }, h('h2', null, t('ui.approvate')), h('ul', { class: 'elenco' }, g.delibere.map(id => h('li', { key: id }, h('b', null, t(`delibere.${id}.nome`)), ' ', t(`delibere.${id}.desc`), g.doppie.includes(id) && esiste(`delibere.${id}.contro`) ? ` ${t('ui.doppia.elenco')} ${t(`delibere.${id}.contro`)}` : '')))), Rancori()];
}
const mancava = (e, a) => e.tipo === 'deserta' ? '' : e.si <= e.teste / 2 ? t('ui.mancaTeste', { si: e.si, teste: e.teste }) : e.favore < a.soglia ? t('ui.mancaSoglia', { soglia: a.soglia }) : '';
// Le due condizioni per approvare, una barra ciascuna: la tacca è quanto serve.
// La demolizione esce sempre in tutti e due i modi: si dice, e si tolgono soglie e pulsanti che farebbero credere il contrario.
function Decisa(id) {
  const n = S.decisa(g, id); if (!n) return null; const p = { tutto: num(n.tutto), meta: num(n.meta) };
  return h('div', { key: 'decisa', class: 'doppia', 'data-decisa': id }, h('p', null, h('b', null, t('ui.decisa.titolo')), ' ', t('ui.decisa.perche', p)), h('p', null, t('ui.decisa.cosa')));
}
function Misura(nome, ora, serve, tutto, sotto = false, testo = null) { // sotto: la tacca non va raggiunta
  const ok = sotto ? ora < serve : ora >= serve, quanto = testo || t(sotto ? 'ui.doppia.conto' : 'ui.misura', { ora: num(ora), serve: num(serve) });
  return h('div', { class: 'misura' + (ok ? ' basta' : '') + (sotto ? ' contro' : '') }, h('p', null, h('b', null, nome), h('span', null, quanto)), h('div', { class: 'barra', 'aria-hidden': 'true' }, h('i', { class: 'si', style: `width:${Math.min(100, ora / tutto * 100)}%` }), h('i', { class: 'soglia', style: `left:${Math.min(99.5, serve / tutto * 100)}%` })));
}
function Seduta(a) {
  const c = S.conta(a), p = S.prezzoConvincere(g), rischio = S.rischioDoppia(g, a.id), gia = (a.esito || c.valida) && S.decisa(g, a.id);
  const testa = h('header', { key: 'testa' }, h('h2', null, t(`delibere.${a.id}.nome`)), h('p', { class: 'nota' }, t(g.convocazioni === 1 ? 'assemblea.apre' : 'assemblea.apre2')));
  if (a.esito) { const e = a.esito, id = a.id, passata = ['approvata', 'doppia', 'vizio'].includes(e.tipo); return [testa, h('section', { key: 'esito', class: 'esito ' + e.tipo }, h('p', { class: 'grande' }, t('assemblea.esiti.' + e.tipo)), h('p', null, t('ui.esitoVoto', { favore: num(e.favore), contro: num(e.contro) })), !passata && mancava(e, a) && h('p', null, mancava(e, a)),
    passata && h('p', null, h('b', null, t('ui.effetto') + ': '), t(`delibere.${id}.desc`)), e.tipo === 'doppia' && esiste(`delibere.${id}.contro`) && h('p', null, h('b', null, t('ui.controeffetto') + ': '), t(`delibere.${id}.contro`)), e.tipo === 'doppia' && rischio && h('p', null, t('ui.doppia.esito', { ...rischio, contro: num(e.contro) })), e.tipo === 'doppia' && gia && h('p', null, t('ui.decisa.esito')),
    Bottone(t('ui.chiudi'), () => { if (id === 'demolizione') { collaudoRiga = 0; prossimaRiga = performance.now() + 900; } fai(S.chiudi); }, true, { 'data-azione': 'chiudi' }))]; }
  const veri = a.presenti.filter(x => !x.eccede), quotePossibili = (B.DELIBERE.find(d => d.id === a.id).costo.quote || 0) > 0;
  return [testa,
    g.convocazioni <= 3 && h('p', { key: 'regola', class: 'nota' }, t('ui.servonoVoti', { soglia: a.soglia })),
    h('section', { key: 'conto', class: 'voto' }, gia ? ['ui.misuraMillesimi', 'ui.doppia.misura'].map(k => Misura(t(k), gia.meta, gia.meta, gia.tutto, false, t('ui.decisa.conto', { meta: num(gia.meta), tutto: num(gia.tutto) }))) : [Misura(t('ui.misuraMillesimi'), c.favore, a.soglia, Math.max(c.valore, a.soglia * 1.15)), Misura(t('ui.misuraTeste'), c.si, Math.floor(c.teste / 2) + 1, c.teste), rischio && Misura(t('ui.doppia.misura'), c.contro, rischio.no, Math.max(c.valore, rischio.no * 1.15), true)],
      h('p', { class: 'verdetto' }, rischio && c.doppia ? t('ui.doppia.verdetto', rischio) : gia ? t('ui.decisa.verdetto') : t('ui.verdetto.' + (!c.valida ? 'deserta' : c.passa ? 'passa' : 'respinta'), { teste: B.ASSEMBLEA.teste, soglia: B.ASSEMBLEA.soglia }))),
    h('div', { key: 'voti', class: 'fila' }, Bottone(t('ui.vota'), () => fai(S.vota), true, { 'data-azione': 'vota', class: (c.passa && !(rischio && c.doppia)) || (a.id === 'demolizione' && c.valida) ? 'pronto' : null }), !gia && Bottone(t('ui.sfinisci'), () => fai(S.sfinisci), g.r.verbali >= B.ASSEMBLEA.sfinire, { 'data-azione': 'sfinisci' }, h('span', { class: 'desc' }, t('ui.sfinisciDesc', { n: B.ASSEMBLEA.noia })), h('span', { class: 'costo' }, B.ASSEMBLEA.sfinire + ' ' + t('risorse.verbali')))),
    Doppia(a.id, true), gia && Decisa(a.id),
    h('section', { key: 'pres' }, h('h3', null, t('ui.presenti')), quotePossibili && !gia && h('p', { class: 'nota' }, t('ui.corrompiNota')), h('ul', { class: 'presenti' }, veri.map(x => { const nome = grezzo('condomini.' + x.u), prezzo = S.prezzoCorrompere(g, x);
      return h('li', { key: x.u, class: x.s > 0 ? 'si' : x.s < 0 ? 'no' : 'boh', 'data-unita': x.u }, h('span', { class: 'chi' }, h('b', null, nome), h('span', { class: 'desc' }, `${t('ui.vale', { u: x.u, m: x.m })}, ${t('ui.opinione.' + x.s, { u: x.u })}${x.p < 50 ? `, ${t('ui.pazienza')} ${x.p}` : ''}${x.noto && x.s <= 0 ? ', ' + t('ui.noto') : ''}`)),
        x.s <= 0 && x.u !== 6 && !gia && h('span', { class: 'fila' }, Bottone(x.sentito ? t('ui.sentito', { u: x.u }) : t('ui.convinci'), () => fai(S.convinci, x.u), !x.sentito && g.r.pettegolezzi >= p, { 'data-azione': 'convinci', 'aria-label': `${t('ui.convinci')} ${nome}, ${p} ${t('risorse.pettegolezzi')}` }, !x.sentito && h('span', { class: 'desc' }, t(S.dopoConvinto(x) > 0 ? 'ui.diventa' : 'ui.diventaPoco', { u: x.u, come: t('ui.opinione.' + S.dopoConvinto(x), { u: x.u }) })), !x.sentito && h('span', { class: 'costo' }, num(p) + ' ' + t('risorse.pettegolezzi'))),
          quotePossibili && Bottone(t('ui.corrompi'), () => fai(S.corrompi, x.u), g.r.quote >= prezzo, { 'data-azione': 'corrompi', 'aria-label': `${t('ui.corrompi')} ${nome}, ${prezzo} ${t('risorse.quote')}` }, h('span', { class: 'costo' }, num(prezzo) + ' ' + t('risorse.quote'))))); }),
      c.eccesso > 0 && h('li', { key: 'ecc', class: 'oltre' }, h('span', { class: 'chi' }, h('b', null, num(c.eccesso)), ' ' + t('ui.eccedenti')))))];
}

/* ---------- cantine ---------- */
function Direzione(i) { if (!i) return null; const p = []; if (i.y) p.push(t('ui.dove.' + (i.y > 0 ? 'giu' : 'su'))); if (i.x) p.push(t('ui.dove.' + (i.x > 0 ? 'destra' : 'sinistra'))); return t('cantina.indizio', { dove: i.lontano <= 2 ? t('ui.dove.qui') : p.join(` ${t('ui.dove.e')} `) }); }
function Cantine(D) {
  const c = g.cantina, dove = Direzione(C.indizio(g));
  if (!c) { const n = Math.min(C.borsa(g), Math.floor(g.r.moccoli)); return [h('section', { key: 'su' }, h('h2', null, t('ui.schede.cantine')), h('p', null, t('cantina.ingresso')), h('p', { class: 'nota' }, t('ui.regolaCantina', { n: B.CANTINA.passi })), h('p', { class: 'nota' }, dove || t('cantina.finiti')),
    Bottone(t('ui.scendi', { n: Math.max(6, n) }), () => { fai(C.scendi); }, n >= 6 && !E.occupato(g), { 'data-azione': 'scendi', class: 'pronto' }), Occupato(), h('p', { class: 'nota' }, t(C.borsa(g) < B.CANTINA.maxBorsa ? 'ui.tasche' : 'ui.taschePiene', { n: C.borsa(g), poi: C.borsa({ discese: g.discese + 1 }) })), n < 6 && h('p', { class: 'nota' }, t('ui.servonoMoccoli'))),
    g.reperti > 0 && h('p', { key: 'rep' }, t('ui.trovati', { cosa: Array.from({ length: g.reperti }, (_, i) => t('repertiBrevi.' + (i + 1))).join(', ') }))]; }
  if (c.esito) return h('section', { key: 'esito', class: 'esito' }, h('p', { class: 'grande' }, t('cantina.' + c.esito)), c.esito === 'salvo' && h('p', null, t('ui.portati', { n: num(c.sacco) })), Bottone(t('ui.torna'), () => fai(C.lascia), true, { 'data-azione': 'torna' }));
  const righeMappa = [], y0 = Math.max(0, Math.min(B.CANTINA.fondo - 15, c.y - 7));
  for (let y = y0; y < y0 + 15; y++) { let s = ''; for (let x = 0; x < B.CANTINA.largo; x++) s += C.cella(g, x, y); righeMappa.push(s); }
  const d = C.distanza(g), va = (x, y) => () => { if (!risale) fai(C.muovi, x, y); }, ultimoTesto = c.testi.at(-1);
  return h('section', { key: 'giu', class: 'sotto' }, h('p', { class: 'luci' + (c.luce <= d + 4 ? ' poca' : '') }, h('b', null, t('ui.luce', { n: Math.max(0, c.luce) })), ' · ' + t('ui.uscita', { n: d })),
    h('pre', { class: 'mappa', role: 'img', 'aria-label': t('ui.mappa') }, righeMappa.map((r, i) => [...r].map(x => x === '@' || x === '?' || x === '*' ? h('b', { class: { '@': 'tu', '?': 'cosa', '*': 'roba' }[x] }, x) : x).concat(i < 14 ? '\n' : ''))),
    h('p', { class: 'nota', 'aria-live': 'polite' }, ultimoTesto ? t(ultimoTesto) : dove || ''), ultimoTesto && dove && h('p', { class: 'nota' }, dove), h('p', null, t('ui.sacco', { n: num(c.sacco) })),
    h('div', { class: 'croce' }, [['nord', 0, -1, '↑'], ['ovest', -1, 0, '←'], ['est', 1, 0, '→'], ['sud', 0, 1, '↓']].map(([k, x, y, f]) => h('button', { key: k, type: 'button', class: k, 'aria-label': t('ui.' + k), 'data-azione': k, onclick: va(x, y) }, f)),
      h('button', { key: 'ris', type: 'button', class: 'risali', 'data-azione': 'risali', onclick: risali }, t('ui.risali'))), h('p', { class: 'nota legenda' }, t('ui.legenda')), h('p', { class: 'nota' }, t('ui.frecce')));
}
function risali() { if (risale) return; risale = setInterval(() => { if (!g.cantina || g.cantina.esito) { clearInterval(risale); risale = null; return disegna(); } fai(C.risali); }, 70); }

/* ---------- civico 14 ---------- */
let come14 = null; // aperta o chiusa a mano: finché non c'è il primo sopralzo la spiegazione resta aperta
// La prossima mossa per salire di un piano: far alzare il 14, votare, costruire.
function Adesso14() {
  const nostri = E.quanti(g, 'sopralzo'), d = S.prossima(g);
  if (nostri >= B.STRUTTURE.sopralzo.max) return ['fine', 'assemblea'];
  if (Z.permessoSopralzo(g)) return g.delibere.includes('sopraelevazione') ? ['costruisci', 'scala'] : d?.id === 'sopraelevazione' ? ['voto', 'assemblea'] : ['altro', 'assemblea'];
  return [g.cantiere ? 'cantiere' : g.invidia * 2 >= B.CIVICO14.invidia ? 'manca' : 'provoca'];
}
function Civico(D) {
  const fermi = g.piani14 >= B.STRUTTURE.sopralzo.max && !g.cantiere, p = Z.provocabile(g), nostri = E.quanti(g, 'sopralzo'), spiega = come14 ?? nostri === 0, [ora, dove] = Adesso14(), d = S.prossima(g);
  return [
    h('section', { key: 'ora14', class: 'adesso' }, h('h2', null, t('ui.viaAdesso')), h('p', { class: 'grande' }, t('ui.ora14.' + ora, { tempo: tempo(g.cantiere), nome: d ? t(`delibere.${d.id}.nome`) : '' })), h('p', { class: 'nota' }, t('ui.altezza', { noi: 5 + nostri, loro: 5 + g.piani14 })),
      g.cantiere > 0 && ora !== 'cantiere' && h('p', { key: 'c', class: 'nota' }, t('ui.ora14.cantiere', { tempo: tempo(g.cantiere) })), dove && Bottone(t(dove === 'scala' ? 'ui.vaiScala' : 'ui.viaVai'), () => vai(dove), true, { 'data-azione': 'vai14', class: 'pronto' })),
    h('section', { key: 'come14', class: 'come' }, h('h2', null, t('ui.come14')), spiega && h('ol', null, grezzo('ui.passi14').map((x, i) => h('li', { key: i }, x))), spiega && h('p', { class: 'nota' }, t('ui.perche14')), spiega && Bottone(t('ui.viaNascondi'), () => { come14 = false; disegna(); }, true, { 'data-azione': 'come14' }), Rileggi('civico14')),
    !fermi && h('section', { key: 'alza14', class: 'alza14' }, h('h2', null, t(g.cantiere ? 'ui.mentre14' : 'ui.alza14')), h('ul', { class: 'voci' }, g.cantiere ? Voce('aiuta', t('ui.aiuta'), t('ui.aiutaDesc'), Z.costo(B.CIVICO14.aiuto, 0), () => fai(Z.aiuta), D) : null,
      p && Voce('dispetto', t('ui.dispetto'), t('ui.dispettoDesc'), Z.costoDispetto(g), () => fai(Z.dispetto), D, true, g.dispetti), p && Voce('trattato', t('ui.trattato'), t('ui.trattatoDesc'), Z.costoTrattato(g), () => fai(Z.trattato), D, true, g.trattati),
      !g.spiato && Voce('spia', t('ui.spia'), t('ui.spiaDesc'), Z.costoSpia(g), () => fai(Z.spia), D)), D.f.cianfrusaglie <= 0 && g.r.cianfrusaglie < (g.cantiere ? B.CIVICO14.aiuto.base : Z.costoDispetto(g)).cianfrusaglie && h('p', { key: 'q' }, t('ui.roba14')), g.spiato && h('p', { key: 's', class: 'nota' }, t('ui.spiato14')), p && h('p', { key: 'r', class: 'nota' }, t('ui.conto14'))),
    Baratto(D),
  ];
}

/* ---------- abusi ---------- */
function Baratto(D) {
  const n = Z.premioBaratto(g), posto = Math.max(0, Math.floor(D.t.quote - g.r.quote));
  return h('section', { key: 'baratto', 'data-baratto': '' }, h('h2', null, t('ui.spiega.baratto.titolo')), h('ul', { class: 'voci' }, Voce('baratta', t('ui.baratta'), t('ui.barattaDesc', { n }), Z.costoBaratto(g), () => fai(Z.baratta), D, posto > 0, null, posto ? null : t('ui.barattaPieno'))),
    posto > 0 && posto < n && h('p', { key: 'poco' }, t('ui.barattaPoco', { n: posto })), h('p', { key: 'come', class: 'rileggi' }, Bottone(t('ui.barattaCome'), () => Spiega('baratto'), true, { 'data-azione': 'spiega-baratto' })));
}

const quantoRancore = n => Math.round(Math.min(n, B.PRESTIGIO.maxRancori) * B.PRESTIGIO.resaRancori * 100);
const SogliaRancori = n => t(n > B.PRESTIGIO.troppiRancori ? 'ui.rancoriTroppi' : 'ui.rancoriPochi', { max: B.PRESTIGIO.troppiRancori }), EffettoRancori = () => t('ui.rancoriEffetto', { p: quantoRancore(g.rancori) }) + ' ' + SogliaRancori(g.rancori);
const Rancori = () => g.rancori > 0 && h('section', { key: 'ranc', 'data-rancori': g.rancori }, h('p', { class: 'nota' }, t('ui.rancoriPalazzo', { n: g.rancori }) + (g.ciclo > 1 ? ' ' + EffettoRancori() : '')), Bottone(t('ui.spiega.rancori.titolo'), () => Spiega('rancori'), true, { 'data-azione': 'spiega-rancori' }));
function Abusi() {
  return h('section', { key: 'ab' }, h('h2', null, t('ui.schede.abusi')), h('p', null, t('ui.crediti', { n: g.crediti })), h('p', null, t('ui.fondamenta', { n: g.fondamenta, p: g.fondamenta * 10 })), h('p', null, t('ui.rancori', { n: g.rancori }) + (g.rancori ? '. ' + EffettoRancori() : '')), h('p', { class: 'nota' }, t('ui.abusiDesc')),
    h('ul', { class: 'voci' }, Object.entries(B.PRESTIGIO.abusi).map(([k, a]) => { const mio = g.abusi.includes(k); return h('li', { key: k }, Bottone(t(`abusi.${k}.nome`), () => fai(Z.compraAbuso, k), !mio && g.crediti >= a.costo, { 'data-azione': 'abuso-' + k, class: 'voce' }, h('span', { class: 'desc' }, t(`abusi.${k}.desc`)), h('span', { class: 'costo' }, mio ? t('ui.fatto') : t('ui.costa', { n: a.costo })))); })));
}

/* ---------- schermate ---------- */
function Buio() {
  const pronti = !coda.length && performance.now() >= prossimaRiga - 250, tutti = Z.pulsantiApertura(g); if (pronti) giaVisti = tutti;
  return h('main', { key: 'buio', class: 'scena' }, h('div', { class: 'racconto recente' }, Righe(), Frase({ key: 'inizio', class: 'riga' + (righe.length ? ' scorsa' : '') }, 'inizio', 'apertura.inizio', t('apertura.inizio'))),
    g.viste.includes('soffritto') || g.r.soffritto > 0 || g.aperti.length ? h('p', { key: 'piatti', class: 'piatti', 'data-risorsa': 'soffritto' }, t('risorse.soffritto') + ' ', h('b', null, num(g.r.soffritto)), g.aperti.length ? ` · ${g.r.soffritto >= E.tetti(g).soffritto ? t('ui.pieno') : alMinuto(E.flussi(g).soffritto) + t('ui.alMinutoEsteso')} · ${t('ui.condomini')} ${g.aperti.length}` : '') : null,
    h('div', { key: 'puls', class: 'pulsanti' }, tutti.filter(b => giaVisti.includes(b)).map(b => { const c = Z.COSTO_APERTURA[b]; return h('span', { key: b }, Bottone(t('pulsanti.' + b), () => { if (b === 'avvita') prossimaRiga = performance.now() + 2000; const ciclo2 = g.ciclo > 1; if (fai(Z.apertura, b) && ciclo2) { luce = true; setTimeout(fineCiclo, 2600); } }, !c || g.r.soffritto >= c, { 'data-azione': b }, c ? h('span', { class: 'costo' }, c + ' ' + t('risorse.soffritto')) : null)); })));
}
function Collaudo() {
  const l = Z.lascito(g), tutte = [...grezzo('collaudo.righe'), t('collaudo.fondamenta', { n: l.fondamenta, p: l.fondamenta * 10 }), t('collaudo.crediti', { n: l.crediti }), l.rancori ? t('collaudo.rancori', { n: l.rancori }) : t('collaudo.nessunRancore')];
  if (collaudoRiga < tutte.length && performance.now() >= prossimaRiga) { annunci.textContent = tutte[collaudoRiga]; prossimaRiga = performance.now() + 900 + tutte[collaudoRiga].length * 22; collaudoRiga++; }
  return h('main', { key: 'coll', class: 'scena' }, h('div', { class: 'racconto recente' }, tutte.slice(0, collaudoRiga).map((r, i) => h('p', { key: i, class: 'riga nuova' + (i >= tutte.length - 3 ? ' lascito' : i < collaudoRiga - 1 ? ' scorsa' : '') }, r, i === tutte.length - 1 && l.rancori > 0 && h('span', { class: 'nota perche' }, [t('collaudo.rancoriDa', { piu: l.rancori > g.rancori ? t('collaudo.rancoriPiu') : '' }), t('collaudo.rancoriFanno', { p: quantoRancore(l.rancori) }), SogliaRancori(l.rancori)].join(' ')))).reverse()),
    h('div', { class: 'pulsanti' }, collaudoRiga >= tutte.length && Bottone(t('collaudo.firma'), () => { Z.ristruttura(g); Diario?.partita(g, 'ristrutturata'); righe = []; coda = []; giaVisti = []; letti = g.scritti; luce = false; scheda = 'scala'; salva(); disegna(); scrollTo(0, 0); }, true, { 'data-azione': 'firma' })));
}
function schedeAperte() { return ['scala', g.aperti.length >= 3 && 'interni', g.aperti.length >= 6 && 'assemblea', g.delibere.includes('cantine') && 'cantine', g.delibere.includes('civico14') && 'civico14', g.ciclo > 1 && 'abusi'].filter(Boolean); }
function Palazzo() {
  const D = { f: E.flussi(g), t: E.tetti(g) }, aperte = schedeAperte(), verbale = scheda === 'assemblea' && g.assemblea ? g.assemblea.verbale : []; if (!aperte.includes(scheda)) scheda = 'scala';
  const vista = { scala: Scala, interni: Interni, assemblea: Assemblea, cantine: Cantine, civico14: Civico, abusi: Abusi }[scheda](D);
  return h('div', { key: 'palazzo', class: 'palazzo' + (performance.now() - entrato < 1500 ? ' entra' : '') + (g.aperti.length < 3 ? ' ampio' : '') + (scheda === 'cantine' && g.cantina && !g.cantina.esito ? ' in-cantina' : scheda === 'assemblea' && g.assemblea && !g.assemblea.esito ? ' in-seduta' : '') }, h('header', { key: 'capo', class: 'capo' }, h('h1', null, t('ui.titolo')), h('p', { class: 'sintesi' }, `${num(E.popolazione(g))} ${t(E.popolazione(g) === 1 ? 'ui.condomino' : 'ui.condomini')}`, g.convocazioni > 0 ? `, ${num(g.millesimi)} ${t('ui.millesimi')}` : ''), aperte.length > 1 && h('nav', { class: aperte.length > 4 ? 'fitta' : null }, aperte.map(s => h('button', { key: s, type: 'button', 'aria-current': s === scheda ? 'page' : null, 'data-scheda': s, onclick: () => { scheda = s; viste.add(s); disegna(); scrollTo(0, 0); } }, t('ui.schede.' + s), !viste.has(s) && h('span', { class: 'punto', 'aria-label': t('ui.novita') }))))),
    Risorse(D), h('main', { key: 'm-' + scheda, class: 'vista' }, vista, !g.assemblea && !g.cantina && (scheda === 'scala' ? g.aperti.length >= 3 && g.ciclo === 1 && Rileggi('interni') : scheda !== 'civico14' && NOVITA.includes(scheda) && Rileggi(scheda))),
    h('aside', { key: 'reg', class: 'registro', 'aria-label': t('ui.registro') }, verbale.map((r, i) => Frase({ key: 'v' + i, class: 'riga nuova' + (i < verbale.length - 1 ? ' scorsa' : '') }, 'v' + i, r.k, t(r.k, r.p))).reverse(), Righe()),
    h('footer', { key: 'piede' }, h('button', { type: 'button', 'data-azione': 'luce', onclick: spegni }, t(document.body.classList.contains('notte') ? 'ui.accendi' : 'ui.spegni')), h('button', { type: 'button', 'data-azione': 'opzioni', onclick: opzioni }, t('ui.opzioni'))));
}
function disegna() {
  if (!g) return; document.body.classList.toggle('buio', !luce);
  const apre = g.fase === 'buio' || (g.fase === 'scala' && coda.some(r => r.k.startsWith('apertura.')));
  if (!apre && g.fase === 'scala' && radice.querySelector('.recente')) { entrato = performance.now(); scrollTo(0, 0); }
  const testa = riga + '/' + (g.assemblea?.verbale.length || 0), muovi = testa !== ultimaTesta && !calmo.matches; ultimaTesta = testa;
  const prima = muovi ? [...radice.querySelectorAll('.recente > *, .registro > *, .piatti, .pulsanti')].slice(0, 24).map(el => [el, el.getBoundingClientRect().top]) : [];
  monta(radice, apre ? Buio() : g.fase === 'collaudo' ? Collaudo() : Palazzo());
  if (dettaglio && finestra.open) Finestra(t('risorse.' + dettaglio), CorpoRisorsa(dettaglio));
  scivola(prima); stringi();
}
// Sul telefono lo spazio dei testi si stringe quanto si è scorso oltre l'intestazione.
function stringi() { const c = radice.querySelector('.capo'); if (c) radice.style.setProperty('--giu', Math.max(0, Math.round(-c.getBoundingClientRect().bottom - 16)) + 'px'); }
addEventListener('scroll', stringi, { passive: true });
// Arriva una riga in alto: quelle già scritte scendono dal posto dov'erano, senza essere riscritte.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
function scivola(prima) {
  for (const [el] of prima) { el._moto?.cancel(); el._moto = null; }
  const salti = prima.filter(([el]) => el.isConnected).map(([el, su]) => [el, su - el.getBoundingClientRect().top]);
  for (const [el, d] of salti) if (Math.abs(d) >= 1 && Math.abs(d) < 400) el._moto = el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .7, .3, 1)' });
}

/* ---------- finestre ---------- */
const Finestra = (titolo, corpo) => monta(finestra, [h('h2', { id: 'finestra-titolo', tabindex: '-1' }, titolo), ...corpo]);
function apri(titolo, ...corpo) { dettaglio = null; Diario?.scrivi('FINESTRA', titolo); Finestra(titolo, corpo); if (!finestra.open) finestra.showModal(); finestra.firstElementChild.focus(); finestra.scrollTop = 0; }
const chiudi = () => finestra.close();
const avviso = testo => apri(t('ui.titolo'), h('p', null, testo), Bottone(t('assenza.firma'), chiudi));
// Ogni meccanica nuova si presenta una volta: prima perché esiste, nella storia, poi come funziona. Si rilegge dalla sua scheda.
const NOVITA = ['interni', 'assemblea', 'cantine', 'civico14', 'rancori', 'abusi', 'baratto'], PASSI = { civico14: 'ui.passi14' }, NOTE = { civico14: 'ui.perche14' }, detta = k => g.usati.includes('·s:' + k);
const comparsa = k => g.fase === 'scala' && (k === 'rancori' ? g.rancori > 0 && (g.ciclo === 1 || detta('abusi')) : k === 'abusi' ? g.ciclo > 1 && g.usati.includes('·fine') : k === 'baratto' ? scheda === 'civico14' && Z.puo(g, Z.costoBaratto(g)) : schedeAperte().includes(k));
let chiusaAlle = 0; finestra.addEventListener('close', () => { chiusaAlle = performance.now(); });
function presenta() {
  const ora = performance.now(); if (finestra.open || document.hidden || g.fase !== 'scala' || g.assemblea || g.cantina || coda.length || !radice.querySelector('.palazzo') || ora < prossimaRiga + 600 || ora < chiusaAlle + 600) return;
  const k = NOVITA.find(k => comparsa(k) && !detta(k)); if (k) { g.usati.push('·s:' + k); salva(); Spiega(k); }
}
function giaSpiegate() { // partite cominciate prima dei riquadri: quello che è già aperto non si ripresenta tutto insieme
  if (g.usati.includes('·spiega')) return; g.usati.push('·spiega'); const vecchie = g.ciclo > 1 || g.fase === 'collaudo' ? NOVITA.slice(0, 4) : []; for (const k of NOVITA) if ((comparsa(k) || vecchie.includes(k) || (k === 'rancori' && g.rancori > 0)) && !detta(k)) g.usati.push('·s:' + k);
}
function Spiega(k) {
  const K = 'ui.spiega.' + k + (['rancori', 'baratto'].includes(k) && g.ciclo > 1 ? '2.' : '.'), va = esiste(K + 'vai');
  apri(t('ui.spiega.' + k + '.titolo'), h('p', { class: 'riga' }, t(K + 'storia')), h('h3', null, t('ui.spiega.come')), h('ol', { class: 'passi' }, grezzo(PASSI[k] || K + 'passi').map((x, i) => h('li', { key: i }, x))), NOTE[k] && h('p', { class: 'nota' }, t(NOTE[k])),
    h('div', { class: 'fila' }, va && Bottone(t(K + 'vai'), () => { chiudi(); vai(k === 'interni' ? 'scala' : k); }, true, { 'data-azione': 'spiegaVai', class: 'pronto' }), Bottone(t('ui.spiega.capito'), chiudi, true, { 'data-azione': 'capito', class: va ? null : 'pronto' })));
}
const Rileggi = k => h('p', { key: 'rileggi-' + k, class: 'rileggi' }, Bottone(t('ui.spiega.rileggi'), () => Spiega(k), true, { 'data-azione': 'spiega-' + k }));
function spegni() { const n = document.body.classList.toggle('notte'); F.preferenza.scrivi('notte', n ? '1' : ''); disegna(); }
function fineCiclo() { if (g.ciclo !== 2 || g.usati.includes('·fine')) return; g.usati.push('·fine'); apri(t('fine.titolo'), h('p', { class: 'riga' }, t('fine.testo')), Bottone(t('fine.continua'), chiudi, true, { 'data-azione': 'continua' })); salva(); }
function opzioni() {
  apri(t('ui.opzioni'), h('p', { class: 'nota' }, t(N.collegata() ? 'ui.doveNuvola' : 'ui.doveBrowser') + ' ' + t('ui.versione', { v: VERSIONE })), h('div', { class: 'pila' },
    Bottone(t('ui.salva'), async () => { const s = F.esporta(g, ultimo); try { await navigator.clipboard.writeText(s); apri(t('ui.opzioni'), h('p', null, t('ui.salvato')), Bottone(t('assenza.firma'), chiudi)); } catch { apri(t('ui.opzioni'), h('p', null, t('ui.salvataggioManuale')), h('textarea', { readonly: true, rows: 6, 'aria-label': t('ui.salvataggioManuale') }, s), Bottone(t('assenza.firma'), chiudi)); } }, true, { 'data-azione': 'esporta' }),
    Bottone(t('ui.carica'), () => caricaTesto(), true, { 'data-azione': 'importa' }),
    Diario && Bottone(t('ui.diario'), leggiDiario, true, { 'data-azione': 'diario' }),
    Bottone(t('ui.ricomincia'), () => apri(t('ui.ricomincia'), h('p', null, t('ui.ricominciaSicuro')), h('div', { class: 'fila' }, Bottone(t('ui.annulla'), chiudi), Bottone(t('ui.ricominciaSi'), () => { chiudi(); F.cancella(); adotta({ stato: E.nuovo(seme()), ultimo: adesso() }, 'ricominciata'); N.salva(copia, true); }, true, { class: 'pericolo', 'data-azione': 'cancella' }))), true, { 'data-azione': 'ricomincia' }),
    Bottone(t('ui.annulla'), chiudi)));
}
async function leggiDiario() {
  apri(t('ui.diario'), h('p', null, t('ui.diarioCerca'))); const d = await Diario.tutto(); if (!finestra.open) return;
  const area = h('textarea', { readonly: true, rows: 12, 'aria-label': t('ui.diario') }, d.testo.split('\n').slice(-150).join('\n')), esito = testo => { finestra.querySelector('[role=status]').textContent = testo; };
  apri(t('ui.diario'), h('p', null, t('ui.diarioCosa') + ' ' + t(N.collegata() ? 'ui.diarioNuvola' : 'ui.diarioBrowser')), h('p', { class: 'nota' }, t('ui.diarioQuanto', { righe: num(d.righe), aperture: num(d.aperture) }) + (d.completo ? '' : ' ' + t('ui.diarioParziale'))), area,
    h('div', { class: 'fila' }, Bottone(t('ui.diarioCopia'), async () => { try { await navigator.clipboard.writeText(d.testo); esito(t('ui.diarioCopiato')); } catch { const a = finestra.querySelector('textarea'); a.value = d.testo; a.focus(); a.select(); esito(t('ui.diarioMano')); } }, true, { 'data-azione': 'copiaDiario' }), Bottone(t('assenza.firma'), chiudi)), h('p', { role: 'status', class: 'nota' }));
  const a = finestra.querySelector('textarea'); a.scrollTop = a.scrollHeight;
}
function caricaTesto(errore) {
  apri(t('ui.carica'), h('textarea', { rows: 6, 'aria-label': t('ui.caricaTesto'), placeholder: t('ui.caricaTesto') }), errore && h('p', { class: 'manca', role: 'alert' }, t('ui.caricaErrore')),
    h('div', { class: 'fila' }, Bottone(t('ui.annulla'), chiudi), Bottone(t('ui.caricaFatto'), () => { const d = F.importa(finestra.querySelector('textarea').value); if (!d) return caricaTesto(true); chiudi(); adotta(d, 'incollata'); N.salva(copia); }, true, { 'data-azione': 'caricaFatto' })));
}
function verbaleAssenza(r) {
  const fine = new Date(ultimo * 1000), inizio = new Date(fine - r.secondi * 1000), fatti = [];
  const liberi = grezzo('assenza.fatti').map((x, i) => [i, x]).filter(([i]) => !g.usati.includes('·a' + i) && E.pronta(g, 'assenza.fatti.' + i)).sort(() => Math.random() - 0.5).slice(0, r.secondi < 600 ? 0 : Math.min(3, 1 + Math.floor(r.secondi / 7200))); // i fatti sono pochi: le assenze brevi non li consumano
  for (const [i, x] of liberi) { g.usati.push('·a' + i); fatti.push([new Date(+inizio + Math.random() * (fine - inizio)), x, 'assenza.fatti.' + i]); }
  fatti.forEach(f => { f[1] = t('ui.alle', { ora: ora(f[0]), fatto: f[1] }); });
  const quattro = new Date(inizio); quattro.setHours(4, 0, 0, 0); if (quattro < inizio) quattro.setDate(quattro.getDate() + 1);
  if (quattro <= fine) { const q = grezzo('assenza.quattro'), n = g.usati.filter(x => x.startsWith('·q')).length; if (n < q.length) { g.usati.push('·q' + n); fatti.push([quattro, q[n], 'assenza.quattro.' + n]); } }
  fatti.sort((a, b) => a[0] - b[0]);
  const lista = o => Object.entries(o).map(([k, v]) => `${num(Math.abs(v))} ${t((Math.floor(Math.abs(v)) === 1 ? 'risorseUna.' : 'risorse.') + k)}`).join(', '), piu = Object.fromEntries(Object.entries(r.raccolti).filter(([, v]) => v > 0)), meno = Object.fromEntries(Object.entries(r.raccolti).filter(([, v]) => v < 0));
  const voce = (k, o) => Object.keys(o).length > 0 && h('p', null, h('b', null, t('assenza.' + k) + ': '), lista(o) + '.');
  apri(t('assenza.titolo'), h('p', null, t('assenza.apre', { anno: fine.getFullYear(), giorno: fine.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) })), h('p', null, t('assenza.durata', { durata: durata(r.secondi) }), r.utili < r.secondi ? ' ' + t('assenza.oltre', { ore: r.utili / 3600 }) : ''),
    Object.keys(piu).length ? voce('raccolti', piu) : h('p', null, t('assenza.nulla')), voce('consumati', meno), voce('persi', r.persi), fatti.map((f, i) => Frase({ key: 'f' + i, class: 'fatto' }, 'f' + i, f[2], f[1])), h('p', null, t('assenza.chiude', { ora: ora(fine) })), Bottone(t('assenza.firma'), chiudi, true, { 'data-azione': 'prendiAtto' }));
}

/* ---------- tempo ---------- */
const seme = () => (Date.now() ^ (Math.random() * 2 ** 31)) >>> 0;
function adotta(d, motivo) { // sostituisce la partita in corso
  fermo = false; if (risale) { clearInterval(risale); risale = null; } g = d.stato; ultimo = d.ultimo; collaudoRiga = 0; giaSpiegate(); Diario?.partita(g, motivo); viste.clear(); viste.add('scala'); schedeAperte().forEach(s => viste.add(s));
  scheda = g.cantina ? 'cantine' : g.assemblea ? 'assemblea' : 'scala'; rientra(); scrollTo(0, 0);
}
const adesso = () => Date.now() / 1000;
function rientra() { // dopo un caricamento o una lunga pausa del browser
  const via = Math.floor(adesso() - ultimo); if (via < 0) ultimo = adesso();
  ricostruisci();
  if (via >= 1) { ultimo += via; if (g.fase === 'scala' && via >= B.VERBALE_DOPO) { const r = E.assenza(g, via); Diario?.scrivi('ASSENZA', `${r.secondi} s, utili ${r.utili}; raccolti ${JSON.stringify(r.raccolti)}; persi ${JSON.stringify(r.persi)}${r.piano14 ? '; il 14 ha alzato un piano' : ''}`); raccogli(); verbaleAssenza(r); N.salva(copia); } else if (g.fase === 'scala') E.avanza(g, Math.min(via, E.tettoAssenza(g))); }
  raccogli(); salva(); disegna();
}
let daSalvare = 0;
function battito() {
  if (fermo) return; const via = Math.floor(adesso() - ultimo);
  if (via < -5) ultimo = adesso(); else if (via >= B.VERBALE_DOPO) return rientra();
  else if (via >= 1) { ultimo += via; if (g.fase !== 'collaudo') E.avanza(g, via); if (!document.hidden) { E.presente(g, via); Diario?.secondo(g, via, scheda); } raccogli(); if ((daSalvare += via) >= 10) { daSalvare = 0; salva(); } }
  mostra(performance.now()); disegna(); presenta();
}

addEventListener('keydown', e => {
  if (!g?.cantina || g.cantina.esito || scheda !== 'cantine' || finestra.open || e.ctrlKey || e.metaKey || e.altKey || risale) return;
  const d = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (d) { e.preventDefault(); fai(C.muovi, ...d); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { salva(); if (!fermo) N.salva(copia, true); } else if (altrove) { const d = altrove; altrove = null; finestra.close(); adotta(d, 'da un altro dispositivo'); } else battito();
});
addEventListener('pagehide', salva);
let altrove = null; // partita più recente, salvata da un altro dispositivo mentre questa pagina era ferma
function cediIl(testo, prendi) { fermo = true; N.dimentica(); apri(t('ui.titolo'), h('p', null, t(testo)), Bottone(t('ui.riprendi'), () => { const d = prendi(); altrove = null; chiudi(); adotta(d || copia(), 'ripresa qui'); N.salva(copia, true); }, true, { 'data-azione': 'riprendi' })); }
F.seguiAltre(() => { if (!fermo) cediIl('ui.altrove', F.leggi); });
finestra.addEventListener('close', () => { dettaglio = null; Diario?.scrivi('FINESTRA CHIUSA'); });
finestra.addEventListener('cancel', e => { if (fermo) e.preventDefault(); });

try {
  Diario?.avvia(); await carica('it'); E.testi.esiste = esiste;
  if (F.preferenza.leggi('notte')) document.body.classList.add('notte');
  let d = F.leggi(), partito = false; const mio = d?.ultimo ?? 0;
  // La copia nell'account vince solo se è più recente di quella di questo browser.
  const primaRisposta = new Promise(ok => { N.collega((p, prima) => {
    if (prima) { const vince = p && p.ultimo > mio; if (!partito) { if (vince) d = p; } else if (vince) { finestra.close(); adotta(p, 'dall’account, in ritardo'); } if (!vince && partito) N.salva(copia); return ok(); }
    if (!p) return; if (p.ultimo <= mio) return N.salva(copia); // scrittura arrivata in ritardo da una pagina già chiusa di questo stesso browser
    altrove = p; if (document.hidden) { fermo = true; N.dimentica(); } else cediIl('ui.altroDispositivo', () => altrove);
  }).then(() => { if (!N.disponibile()) ok(); }); setTimeout(ok, 4000); });
  await primaRisposta; partito = true;
  adotta(d || { stato: E.nuovo(seme()), ultimo: adesso() }, !d ? 'nuova' : d.ultimo > mio ? 'dall’account' : 'dal browser'); if (d) N.salva(copia); setInterval(battito, 200);
} catch (e) { console.error(e); radice.textContent = 'Il gioco non si è caricato. Ricarica la pagina.'; }
