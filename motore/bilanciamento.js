// Tutti i numeri del primo ciclo. Tassi al secondo. Costo della copia n (da 0) = base * r^n.

export const RISORSE = ['soffritto', 'lamentele', 'pettegolezzi', 'verbali', 'quote', 'moccoli', 'cianfrusaglie'];
export const TETTI = { soffritto: 120, lamentele: 80, pettegolezzi: 60, verbali: 25, quote: 150, moccoli: 30, cianfrusaglie: 60 };

export const CONSUMO_SOFFRITTO = 0.05;
export const LAMENTELE_BASE = 0.012;
export const VERBALE_DOPO = 120; // secondi di assenza da cui spetta un verbale
export const ASSENZA_ORE = { base: 8, portineria: 12, veranda: 16 };

export const MESTIERI = {
  soffriggitore: { da: { soffritto: 0.45 } }, // chi non ha altro incarico soffrigge
  origliatore:   { da: { pettegolezzi: 0.030 } },
  verbalizzante: { usa: { lamentele: 0.06 }, da: { verbali: 0.010 } },
  sollecitatore: { da: { quote: 0.050 } },
  moccolaio:     { usa: { soffritto: 0.15 }, da: { moccoli: 0.012 } },
  cantiniere:    { usa: { moccoli: 0.004 }, da: { cianfrusaglie: 0.012 } },
};

export const STRUTTURE = {
  interno:       { base: { soffritto: 15 }, r: 1.17, max: 17 },
  fornello:      { base: { soffritto: 20 }, r: 1.15, resa: { soffritto: 0.10 } },
  dispensa:      { base: { soffritto: 60 }, r: 1.35, tetto: { soffritto: 1.45 } },
  zerbino:       { base: { soffritto: 40, pettegolezzi: 15 }, r: 1.35, tetto: { pettegolezzi: 1.45, lamentele: 1.3 } },
  bacheca:       { base: { pettegolezzi: 25, lamentele: 40 }, r: 1.35, tetto: { verbali: 1.45, lamentele: 1.2 } },
  cassetta:      { base: { quote: 60, verbali: 6 }, r: 1.35, tetto: { quote: 1.5 } },
  portaombrelli: { base: { quote: 80, cianfrusaglie: 15 }, r: 1.35, tetto: { cianfrusaglie: 1.5, moccoli: 1.35 } },
  ascensore:     { base: { quote: 200, cianfrusaglie: 20 }, r: 1.45, resa: { pettegolezzi: 0.12 } },
  sopralzo:      { base: { quote: 900, cianfrusaglie: 150, verbali: 40 }, r: 1.15, max: 4 },
};
export const SOPRALZO = { millesimi: 51, condomini: 3, primo: 21 }; // dall'interno 21 in su
export const SOGLIA_REVISIONE = 1200; // un quinto oltre i mille

export const CIVICO14 = {
  invidia: 50, ore: 3.5,
  dispetto: { base: { pettegolezzi: 45, cianfrusaglie: 14 }, r: 1.10, invidia: 25 },
  trattato: { base: { verbali: 60 }, r: 1.20, invidia: 50 },
  spia:     { base: { pettegolezzi: 25 }, r: 1.12, sconto: 0.30 },
  aiuto:    { base: { cianfrusaglie: 35 }, r: 1, minuti: 25 },
  baratto:  { base: { cianfrusaglie: 15 }, r: 1.10, quote: 60, giro: 7 },
};

export const CANTINA = {
  largo: 31, fondo: 26, muri: 0.24, passi: 3, corrente: { caso: 0.07, perde: 4 }, luce: 2,
  borsa: 12, rBorsa: 1.10, maxBorsa: 34,
  mucchi: 0.10, mucchio: 3, perProfondita: 0.35,
  reperti: [5, 8, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29], premio: 8,
};

export const DELIBERE = [
  { id: 'quote',           costo: { verbali: 5 }, parola: 3, umore: 2 },
  { id: 'cantine',         costo: { verbali: 12, quote: 60 }, parola: 6, umore: 1 },
  { id: 'riscaldamento',   costo: { verbali: 20, quote: 140 }, parola: 9,  dopo: ['reperti', 1], umore: 1 },
  { id: 'ascensore',       costo: { verbali: 26, quote: 220 }, parola: 11 },
  { id: 'silenzio',        costo: { verbali: 34, quote: 300 }, parola: 15,  dopo: ['reperti', 3] },
  { id: 'portineria',      costo: { verbali: 44, quote: 420 }, parola: 19,  umore: 1 },
  { id: 'civico14',        costo: { verbali: 56, quote: 560 }, parola: 24,  dopo: ['reperti', 5], umore: 1 },
  { id: 'cantinieri',      costo: { verbali: 70, quote: 720 }, parola: 30 },
  { id: 'sopraelevazione', costo: { verbali: 90, quote: 950 }, parola: 37,  dopo: ['piani14', 1], soglia: 500, umore: 1 },
  { id: 'spioncini',       costo: { verbali: 110, quote: 1200 }, parola: 46, dopo: ['sopralzi', 1] },
  { id: 'fondo',           costo: { verbali: 125, quote: 1400 }, parola: 51, dopo: ['sopralzi', 2] },
  { id: 'demolizione',     costo: { verbali: 150, quote: 1800 }, parola: 61, dopo: ['sopralzi', 4], soglia: 500, umore: 1 },
];
// "contro" si applica in più quando la delibera è approvata e respinta.
export const EFFETTI = {
  riscaldamento: { tutto: 1.20 },
  silenzio:      { verbali: 1.5 },
  spioncini:     { pettegolezzi: 1.5, contro: { pettegolezzi: 0.8 } },
  fondo:         { quote: 1.5, contro: { quote: 0.8 } },
};

// Scala A: 20 unità, 1000 millesimi. s = opinione di partenza, p = pazienza. L'8 è casa tua: non vota nessuno.
export const UNITA = {
  1:  { m: 38, s: 0,  p: 6 },  2:  { m: 66, s: 0,  p: 8 },  3:  { m: 47, s: -1, p: 7 },  4:  { m: 62, s: -3, p: 9 },
  5:  { m: 54, s: -1, p: 99 }, 6:  { m: 49, s: -3, p: 99 }, 7:  { m: 58, s: 0,  p: 12 }, 8:  { m: 41, s: 0,  p: 0 },
  9:  { m: 46, s: 0,  p: 8 },  10: { m: 52, s: -1, p: 5 },  11: { m: 44, s: -1, p: 6 },  12: { m: 14, s: 1,  p: 99 },
  13: { m: 43, s: 0,  p: 6 },  14: { m: 51, s: -1, p: 7 },  15: { m: 71, s: -1, p: 5 },  16: { m: 48, s: 1,  p: 5 },
  17: { m: 53, s: 0,  p: 6 },  18: { m: 45, s: 1,  p: 4 },  19: { m: 50, s: -1, p: 10 }, 20: { m: 68, s: -2, p: 6 },
};
// Il 9 apre per terzo perché allora arrivano gli origliatori, il 12 entro il nono perché Bruno presiede la prima assemblea.
export const APERTURE = [5, 7, 9, 4, 1, 2, 3, 11, 12, 10, 15, 13, 16, 14, 18, 17, 19, 20];

export const ASSEMBLEA = {
  daCondomini: 9, presidente: 12, teste: 7, soglia: 334, respinta: 400, turni: 14, presenza: 0.78, minimo: 8,
  corrompere: { quota: 0.12, su: 55, minimo: 15 }, sfinire: 2, noia: 2, disturbo: 0.35,
};
export const FASCICOLO = { base: { pettegolezzi: 15 }, r: 1.12 };

export const PRESTIGIO = {
  creditiOgni: 250, resaFondamenta: 0.10, resaRancori: 0.01, maxRancori: 40, troppiRancori: 20,
  abusi: { soppalco: { costo: 3, tetti: 1.25 }, vizio: { costo: 2 }, veranda: { costo: 3 }, silenzioAssenso: { costo: 2 } },
};

// Una frase aspetta che chi nomina sia entrato in scena: un interno aperto (numero), una delibera passata o una struttura costruita.
// Gina no: in portineria c'è sempre stata, anche prima che riaprisse. È la sua battuta.
export const PRIMA = {
  'eventi.lamentelePiene': 3, 'mestieri.origliatore.primo': 9,
  'fuori.6': 1, 'fuori.9': 11, 'fuori.11': 15, 'fuori.12': 16, 'fuori.13': 12, 'fuori.15': 4, 'fuori.17': 18, 'fuori.18': 2, 'fuori.20': 11, 'fuori.22': 'ascensore', 'fuori.23': 17,
  'assenza.fatti.0': 2, 'assenza.fatti.1': 12, 'assenza.fatti.2': 7, 'assenza.fatti.3': 4, 'assenza.fatti.5': 3, 'assenza.fatti.6': 18, 'assenza.fatti.7': 1, 'assenza.fatti.9': 19, 'assenza.fatti.11': 15,
  'assenza.fatti.13': 9, 'assenza.fatti.14': 14, 'assenza.fatti.15': 11, 'assenza.fatti.16': 'bacheca', 'assenza.fatti.17': 16, 'assenza.fatti.18': 'ascensore',
};

export const FUORI_PROGRAMMA = { quiete: 8 * 60, quanti: 24 };
