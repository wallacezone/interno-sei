// Disegno senza librerie: si descrive cosa deve esserci e si aggiornano solo le differenze, senza perdere il fuoco.
export const h = (tag, props, ...figli) => ({ tag, props: props || {}, figli: figli.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false && x !== '') });

function scrivi(el, props) {
  const vecchi = el._p || {};
  for (const k in vecchi) if (!(k in props)) { if (k.startsWith('on')) el[k] = null; else el.removeAttribute(k); }
  for (const k in props) {
    const v = props[k]; if (k === 'key') continue;
    if (k.startsWith('on')) { el[k] = v; continue; }
    if (vecchi[k] === v) continue;
    if (v === false || v === null || v === undefined) el.removeAttribute(k); else el.setAttribute(k, v === true ? '' : v);
  }
  el._p = props;
}
export function monta(padre, nodi) {
  nodi = [nodi].flat(Infinity).filter(x => x !== null && x !== undefined && x !== false && x !== '');
  const chiavi = new Map(), liberi = []; for (const n of padre.childNodes) n._k !== undefined ? chiavi.set(n._k, n) : liberi.push(n);
  const tenuti = new Set();
  for (const v of nodi) {
    let el; const testo = typeof v !== 'object', k = testo ? undefined : v.props.key;
    if (k !== undefined) { el = chiavi.get(k); if (el && el.localName !== v.tag) el = null; }
    else { const i = liberi.findIndex(n => testo ? n.nodeType === 3 : n.localName === v.tag); if (i >= 0) el = liberi.splice(i, 1)[0]; }
    if (testo) { if (!el) el = document.createTextNode(''); if (el.data !== String(v)) el.data = String(v); }
    else { if (!el) { el = document.createElement(v.tag); if (k !== undefined) el._k = k; } scrivi(el, v.props); monta(el, v.figli); }
    tenuti.add(el);
  }
  // Prima si toglie chi esce, poi si mette in ordine: chi resta non viene staccato, e la sua dissolvenza non riparte.
  for (const n of [...padre.childNodes]) if (!tenuti.has(n)) n.remove();
  let pos = 0; for (const el of tenuti) { if (padre.childNodes[pos] !== el) padre.insertBefore(el, padre.childNodes[pos] || null); pos++; }
}
