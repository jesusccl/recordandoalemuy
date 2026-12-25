// Archivo fotográfico: todas las fotografías del libro, con buscador y categorías.
import { boton } from './iconos.js';
import { catalogo, categorias, buscarFotos, datosDe } from '../reader/fotos.js';

const e = (tag, clase, texto) => { const x = document.createElement(tag); if (clase) x.className = clase; if (texto != null) x.textContent = texto; return x; };

export class Archivo {
  constructor(caja, { abrirFoto, alCerrar }) {
    Object.assign(this, { caja, abrirFoto, alCerrar, abierto: false, frase: '', categoria: '', alto: 0, ids: [], lista: false });
    caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-label', 'Archivo fotográfico'); caja.tabIndex = -1;
    caja.addEventListener('scroll', () => { if (this.abierto) this.alto = caja.scrollTop; }, { passive: true });
    caja.addEventListener('keydown', k => {
      if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); this.alCerrar(); }
      if (k.key !== 'Tab') return;
      const f = [...caja.querySelectorAll('button, input')], a = document.activeElement, va = k.shiftKey ? (a === f[0] || a === caja) && f.at(-1) : a === f.at(-1) && f[0];
      if (va) { k.preventDefault(); va.focus(); }
    });
  }
  armar() {
    if (this.lista) return;
    this.lista = true;
    const cab = e('header'), sala = e('div', 'sala'), tit = e('div', 'titulo');
    cab.append(boton('libro', 'Volver al libro', () => this.alCerrar(), 'volver-libro'));
    tit.append(e('h2', '', 'Archivo fotográfico'), e('p', '', `Las ${catalogo.length} fotografías del libro, en el orden de sus páginas`));
    const f = e('form', 'busca-fotos'), q = this.q = e('input');
    f.setAttribute('role', 'search');
    Object.assign(q, { type: 'search', placeholder: 'Persona, localidad, descripción o página', autocomplete: 'off' }); q.setAttribute('aria-label', 'Buscar fotografías por persona, localidad, descripción o número de página');
    f.append(q);
    let espera;
    q.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(() => { this.frase = q.value; this.pintar(); }, 160); });
    f.addEventListener('submit', ev => { ev.preventDefault(); clearTimeout(espera); this.frase = q.value; this.pintar(); q.blur(); });
    this.filtros = e('div', 'filtros'); this.filtros.setAttribute('role', 'group'); this.filtros.setAttribute('aria-label', 'Categorías');
    for (const [c, n] of [['', catalogo.length], ...categorias()]) {
      const b = e('button', '', c || 'Todas'); b.type = 'button'; b.dataset.c = c; b.append(' ', e('small', '', n));
      b.addEventListener('click', () => { this.categoria = c; this.pintar(); }); this.filtros.append(b);
    }
    this.cuenta = e('p', 'cuenta'); this.cuenta.setAttribute('role', 'status');
    this.muro = e('div', 'muro');
    sala.append(tit, f, this.filtros, this.cuenta, this.muro);
    this.caja.append(cab, sala);
    this.pintar();
  }
  obra(f) {
    const li = e('li'), b = e('button', 'obra'), m = e('img'), p = e('span', 'pared');
    b.type = 'button'; b.dataset.foto = f.id;
    Object.assign(m, { loading: 'lazy', decoding: 'async', src: f.miniatura, alt: '', width: f.ancho, height: f.alto });
    p.append(m); b.append(p, e('strong', '', f.titulo), e('span', 'datos', datosDe(f)));
    b.addEventListener('click', () => this.abrirFoto(f.id, this.ids)); li.append(b); return li;
  }
  pintar() {
    const { directas, cercanas } = buscarFotos(this.frase, this.categoria), todas = [...directas, ...cercanas], n = todas.length;
    this.ids = todas.map(f => f.id);
    this.filtros.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === this.categoria));
    this.cuenta.textContent = !n ? 'No hay fotografías con esa búsqueda. Prueba con otra palabra o elige Todas.' : this.frase.trim() || this.categoria ? `${n} ${n === 1 ? 'fotografía' : 'fotografías'}` : '';
    const lista = fs => { const u = e('ul'); u.append(...fs.map(f => this.obra(f))); return u; };
    this.muro.replaceChildren();
    if (directas.length) this.muro.append(lista(directas));
    if (cercanas.length) this.muro.append(e('p', 'cercanas', `«${this.frase.trim()}» se nombra en el texto de la misma página; no significa que aparezca en la fotografía.`), lista(cercanas));
  }
  abrir(foco = true) {
    this.armar();
    if (this.abierto) return;
    this.caja.hidden = false; this.caja.scrollTop = this.alto; this.abierto = true;
    if (foco) this.caja.focus({ preventScroll: true });
  }
  cerrar() { if (!this.abierto) return; this.abierto = false; this.caja.hidden = true; }
}
