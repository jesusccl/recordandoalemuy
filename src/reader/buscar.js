// Buscador sin distinguir tildes ni mayúsculas, con la frase resaltada en la página.
import { originales } from './paginas.js';

const plano = c => c.normalize('NFD')[0].toLowerCase()[0] || c;
export const llano = t => [...t].map(c => (/\s/.test(c) ? ' ' : plano(c))).join('');

/** Texto corrido de una hoja y de qué nodo sale cada carácter. */
function corrido(raiz) {
  const nodos = [], w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let texto = '', bloque = null;
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const p = n.parentElement;
    if (p.closest('.cabeza, .folio, .oculto')) continue;
    const b = p.closest('p, li, h2, h3, td, th, figcaption');
    if (b !== bloque && texto && !texto.endsWith(' ')) texto += ' ';
    bloque = b;
    if (!n.data.trim()) continue;
    nodos.push({ n, desde: texto.length });
    texto += n.data.replace(/\s/g, ' ');
  }
  return { texto, nodos };
}

let indice = null;
const crear = () => originales.map((h, i) => {
  const { texto } = corrido(h);
  return { i, texto, llano: llano(texto), salta: h.matches('.indice') };
});

export function buscar(frase) {
  const q = llano(frase.trim().replace(/\s+/g, ' '));
  if (q.length < 2) return null;
  indice ??= crear();
  const hallazgos = [];
  for (const h of indice) {
    if (h.salta) continue;
    for (let j = h.llano.indexOf(q); j >= 0; j = h.llano.indexOf(q, j + q.length)) {
      const a = Math.max(0, j - 42), z = Math.min(h.texto.length, j + q.length + 60);
      hallazgos.push({ i: h.i, antes: (a ? '…' : '') + h.texto.slice(a, j), medio: h.texto.slice(j, j + q.length), despues: h.texto.slice(j + q.length, z) + (z < h.texto.length ? '…' : '') });
    }
  }
  return hallazgos;
}

export function limpiar(raiz) {
  raiz.querySelectorAll('mark').forEach(m => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
}

export function resaltar(raiz, frase) {
  limpiar(raiz);
  const q = llano(frase.trim().replace(/\s+/g, ' '));
  if (q.length < 2) return;
  const { texto, nodos } = corrido(raiz), t = llano(texto), tramos = [];
  for (let j = t.indexOf(q); j >= 0; j = t.indexOf(q, j + q.length)) tramos.push([j, j + q.length]);
  for (const { n, desde } of nodos.reverse()) {
    const fin = desde + n.data.length;
    for (const [a, z] of [...tramos].reverse()) {
      const x = Math.max(a, desde) - desde, y = Math.min(z, fin) - desde;
      if (x >= y) continue;
      const r = document.createRange(), m = document.createElement('mark');
      r.setStart(n, x); r.setEnd(n, y); r.surroundContents(m);
    }
  }
}
