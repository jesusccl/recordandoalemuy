// Lectura cómoda: el mismo texto, de corrido. Los párrafos que el impreso parte entre dos
// páginas se leen enteros y el número original queda anotado al margen.
import { originales, etiqueta, nombre } from './paginas.js';
import { vestir } from './fotos.js';

const acotar = (v, a, b) => Math.min(b, Math.max(a, v));

export class Comoda {
  /** @param {HTMLElement} caja @param {(lugar:{i:number,k:number,f:number})=>void} alMover */
  constructor(caja, alMover) {
    Object.assign(this, { caja, alMover, lista: false, activa: false, trozos: [] });
    let pide = 0;
    addEventListener('scroll', () => { if (this.activa && !pide) pide = requestAnimationFrame(() => { pide = 0; if (this.activa) this.alMover(this.lugar()); }); }, { passive: true });
  }

  corte(i, tag) {
    const c = document.createElement(tag);
    c.className = 'corte'; c.dataset.corte = i;
    if (/^\d+$/.test(nombre(i))) c.dataset.n = nombre(i);
    c.setAttribute('role', 'doc-pagebreak'); c.setAttribute('aria-label', etiqueta(i));
    return c;
  }

  armar() {
    if (this.lista) return;
    this.lista = true;
    const todo = document.createDocumentFragment();
    let flujo = null, abierto = null;
    originales.forEach((h, i) => {
      if (h.matches('.blanca')) return;
      const corrida = h.matches('.texto');
      if (!corrida || !flujo) {
        const s = document.createElement('section');
        s.className = h.className.replace(/\b(dos|con-cinta)\b/g, '').trim();
        if (!corrida) s.setAttribute('aria-label', etiqueta(i));
        todo.append(s);
        const c = document.createElement('div'); c.className = 'cuerpo'; s.append(c);
        flujo = c; abierto = null;
      }
      [...h.querySelector('.cuerpo').childNodes].filter(x => x.nodeType === 1).forEach((x, k) => {
        const e = x.cloneNode(true), sigue = e.matches('.sigue'), corta = e.matches('.corta');
        e.classList.remove('sigue', 'corta');
        if (!k && !(sigue && abierto)) flujo.append(this.corte(i, 'div'));
        if (sigue && abierto) {
          if (e.matches('ul')) { const li = [...e.children]; li[0].prepend(this.corte(i, 'span')); li[0].dataset.i = i; li[0].dataset.k = k; abierto.append(...li); }
          else { const t = document.createElement('span'); t.dataset.i = i; t.dataset.k = k; t.append(this.corte(i, 'span'), ...e.childNodes); abierto.append(t); }
          if (!corta) abierto = null;
          return;
        }
        e.dataset.i = i; e.dataset.k = k;
        flujo.append(e);
        if (corta) abierto = e;
      });
      const notas = h.querySelector('.notas');
      if (notas) flujo.append(notas.cloneNode(true));
      if (!corrida) flujo = null;
    });
    // En pantallas angostas cada fila de una tabla se lee como una ficha.
    todo.querySelectorAll('table').forEach(t => {
      const cab = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
      t.querySelectorAll('tbody tr').forEach(f => [...f.children].forEach((c, n) => { if (cab[n]) c.dataset.titulo = cab[n]; }));
    });
    vestir(todo);
    this.caja.append(todo);
    this.trozos = [...this.caja.querySelectorAll('[data-k]')];
  }

  /** Altura donde se considera que está leyendo la persona. */
  linea() { return parseFloat(getComputedStyle(this.caja).paddingTop) + 24; }

  lugar() {
    const y = this.linea() + 1, t = this.trozos;
    let a = 0, z = t.length - 1;
    while (a < z) { const m = (a + z + 1) >> 1; if (t[m].getBoundingClientRect().top <= y) a = m; else z = m - 1; }
    const r = t[a].getBoundingClientRect();
    return { i: +t[a].dataset.i, k: +t[a].dataset.k, f: +acotar((y - r.top) / Math.max(1, r.height), 0, 1).toFixed(4) };
  }

  /** Va a una página o al punto exacto { k, f } dentro de ella. */
  ir(i, k = 0, f = 0) {
    const t = this.trozos.find(x => +x.dataset.i === i && +x.dataset.k === k) || this.trozos.find(x => +x.dataset.i >= i) || this.trozos.at(-1);
    if (t === this.trozos[0] && !f) { scrollTo(0, 0); return; }
    const r = t.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top + f * r.height - this.linea(), behavior: 'instant' });
  }
  /** Cambia algo del aspecto sin perder el renglón. */
  sinMoverse(cambio) {
    if (!this.activa) return cambio();
    const l = this.lugar(); cambio(); this.ir(l.i, l.k, l.f);
  }
}
