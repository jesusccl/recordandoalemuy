// Visor de fotografías: ampliar, mover y pasar de una a otra. No aplica ningún filtro.
import { boton, cambiar } from './iconos.js';
import { catalogo, foto, datosDe } from '../reader/fotos.js';

const e = (tag, clase, texto) => { const x = document.createElement(tag); if (clase) x.className = clase; if (texto != null) x.textContent = texto; return x; };
const acotar = (v, a, b) => Math.min(b, Math.max(a, v));
const quieto = matchMedia('(prefers-reduced-motion: reduce)');

export class Visor {
  /** `origen(id)` da el elemento de la página o del archivo desde donde crece la foto. */
  constructor(caja, { origen, alCambiar, alCerrar, verEnLibro, compartir, pantalla }) {
    Object.assign(this, { caja, origen, alCambiar, alCerrar, abierto: false, id: null, ids: [], s: 1, x: 0, y: 0 });
    caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-label', 'Fotografía ampliada'); caja.tabIndex = -1;
    const def = (k, t, f) => boton(k, t, f, 'icono');
    this.cuenta = e('p', 'cuenta-fotos'); this.cuenta.setAttribute('aria-live', 'polite');
    this.B = {
      alejar: def('alejar', 'Alejar', () => this.zoom(this.s / 1.5)), acercar: def('acercar', 'Acercar', () => this.zoom(this.s * 1.5)), ajustar: def('ajustar', 'Restablecer tamaño', () => this.zoom(1)),
      completa: def('completa', 'Pantalla completa', pantalla), compartir: def('compartir', 'Compartir fotografía', () => compartir(this.id)), cerrar: def('cerrar', 'Cerrar', () => alCerrar()),
      anterior: def('anterior', 'Fotografía anterior', () => this.pasar(-1)), siguiente: def('siguiente', 'Fotografía siguiente', () => this.pasar(1)),
    };
    this.B.completa.hidden = !document.fullscreenEnabled;
    document.addEventListener('fullscreenchange', () => cambiar(this.B.completa, document.fullscreenElement ? 'salir' : 'completa', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'));
    const cab = e('header'), her = e('div', 'herramientas'), pie = e('footer'), texto = e('div');
    her.append(this.B.alejar, this.B.acercar, this.B.ajustar, this.B.completa, this.B.compartir, this.B.cerrar);
    cab.append(this.cuenta, her);
    this.escena = e('div', 'escena');
    this.B.anterior.classList.add('ant'); this.B.siguiente.classList.add('sig');
    this.titulo = e('h2'); this.datos = e('p', 'datos'); this.nota = e('p', 'nota');
    const ver = boton('ir', 'Ver en el libro', () => verEnLibro(this.id), 'ver-libro');
    texto.append(this.titulo, this.datos, this.nota); pie.append(texto, ver);
    caja.append(e('div', 'telon'), this.escena, cab, this.B.anterior, this.B.siguiente, pie);
    this.gestos(); this.teclas();
    new ResizeObserver(() => { if (this.abierto) { this.encajar(); this.pintar(); } }).observe(this.escena);
  }

  abrir(id, ids) {
    const ya = this.abierto;
    this.ids = ids?.includes(id) ? ids : catalogo.map(f => f.id);
    this.abierto = true; this.caja.hidden = false;
    this.mostrar(id);
    if (ya) return;
    this.caja.focus({ preventScroll: true });
    this.vuelo(false);
  }

  mostrar(id) {
    const f = foto(id), n = this.ids.indexOf(id);
    this.id = id; this.f = f;
    this.cuenta.textContent = `${n + 1} de ${this.ids.length}`;
    this.titulo.textContent = f.titulo; this.datos.textContent = datosDe(f);
    this.nota.textContent = f.descripcion || (f.pie ? '' : 'En el libro esta fotografía no lleva pie; se muestra el título del capítulo.');
    this.B.anterior.disabled = n <= 0; this.B.siguiente.disabled = n >= this.ids.length - 1;
    const img = this.img = e('img'), cerca = this.origen(id);
    img.alt = cerca?.closest('.foto, .obra')?.querySelector('img')?.alt || f.titulo; img.draggable = false;
    // Primero la copia que ya está en pantalla; la de mayor resolución llega después.
    img.src = cerca?.closest('.foto') ? f.imagen : f.miniatura;
    this.escena.replaceChildren(img);
    this.s = 1; this.x = this.y = 0; this.encajar(); this.pintar();
    this.caja.setAttribute('aria-busy', 'true');
    const grande = new Image(); grande.src = f.ampliada;
    grande.decode().then(() => { if (this.img === img) img.src = f.ampliada; }).catch(() => { /* sin conexión: queda la copia anterior */ })
      .finally(() => { if (this.img === img) this.caja.removeAttribute('aria-busy'); });
  }

  encajar() {
    const W = this.escena.clientWidth, H = this.escena.clientHeight, k = Math.min(W / this.f.ancho, H / this.f.alto);
    Object.assign(this, { W, H, w: this.f.ancho * k, h: this.f.alto * k, max: acotar((1.6 / k), 3, 8) });
    Object.assign(this.img.style, { width: `${this.w}px`, height: `${this.h}px`, left: `${(W - this.w) / 2}px`, top: `${(H - this.h) / 2}px` });
  }
  pintar(suave = false) {
    this.img.classList.toggle('suave', suave && !quieto.matches);
    const mx = Math.max(0, (this.w * this.s - this.W) / 2), my = Math.max(0, (this.h * this.s - this.H) / 2);
    if (this.s > 1) { this.x = acotar(this.x, -mx, mx); this.y = acotar(this.y, -my, my); }
    this.img.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`;
    this.caja.classList.toggle('con-zoom', this.s > 1);
    this.B.alejar.disabled = this.B.ajustar.disabled = this.s <= 1; this.B.acercar.disabled = this.s >= this.max;
  }
  /** Amplía dejando quieto el punto (px, py), medido desde el centro de la escena. */
  zoom(s, px = 0, py = 0, suave = true) {
    const antes = this.s; s = acotar(s, 1, this.max); if (s < 1.02) s = 1;
    if (s === 1) this.x = this.y = 0;
    else { this.x = px - ((px - this.x) * s) / antes; this.y = py - ((py - this.y) * s) / antes; }
    this.s = s; this.pintar(suave);
  }
  pasar(d) {
    const id = this.ids[this.ids.indexOf(this.id) + d];
    if (!id) { this.x = 0; this.pintar(true); return; }
    this.mostrar(id); this.alCambiar(id);
    if (!quieto.matches) this.img.animate([{ opacity: 0, translate: `${d * 36}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' });
    if (document.activeElement?.disabled || document.activeElement === document.body) this.caja.focus({ preventScroll: true });
  }

  /** La foto crece desde su lugar en la página, y vuelve a él al cerrar. */
  vuelo(vuelta) {
    const o = this.origen(this.id)?.getBoundingClientRect(), t = this.img.getBoundingClientRect();
    const visible = o && o.width && o.bottom > 0 && o.top < innerHeight && o.right > 0 && o.left < innerWidth;
    if (quieto.matches) return Promise.resolve();
    const lejos = visible ? { transform: `translate(${o.left + o.width / 2 - t.left - t.width / 2}px,${o.top + o.height / 2 - t.top - t.height / 2}px) scale(${o.width / this.w})` } : { opacity: 0, transform: 'scale(.96)' };
    const cerca = { transform: this.img.style.transform, opacity: 1 }, op = { duration: vuelta ? 200 : 280, easing: 'cubic-bezier(.3,.7,.2,1)', fill: vuelta ? 'forwards' : 'none' };
    if (visible && vuelta) lejos.transform = `translate(${this.x + o.left + o.width / 2 - t.left - t.width / 2}px,${this.y + o.top + o.height / 2 - t.top - t.height / 2}px) scale(${o.width / this.w})`;
    for (const x of this.caja.children) if (x !== this.escena) x.animate(vuelta ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: op.duration, fill: op.fill });
    return this.img.animate(vuelta ? [cerca, lejos] : [lejos, cerca], op).finished.catch(() => {});
  }
  async cerrar() {
    if (!this.abierto) return;
    this.abierto = false;
    await this.vuelo(true);
    if (this.abierto) return;
    this.caja.hidden = true; this.escena.replaceChildren();
    for (const x of this.caja.children) x.getAnimations().forEach(a => a.cancel());
  }

  gestos() {
    const c = this.escena, P = new Map();
    let g = null, ultimo = null;
    const centro = p => { const r = c.getBoundingClientRect(); return [p.x - r.left - r.width / 2, p.y - r.top - r.height / 2]; };
    const par = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    c.addEventListener('wheel', ev => { ev.preventDefault(); const [x, y] = centro({ x: ev.clientX, y: ev.clientY }); this.zoom(this.s * Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : ev.ctrlKey ? 0.01 : 0.002)), x, y, false); }, { passive: false });
    c.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      P.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      try { c.setPointerCapture(ev.pointerId); } catch { /* sin captura */ }
      if (P.size === 2) g = { pinza: par(), s: this.s, x: this.x, y: this.y, movido: true };
      else if (P.size === 1) g = { x0: ev.clientX, y0: ev.clientY, x: this.x, y: this.y, hora: ev.timeStamp, fuera: ev.target !== this.img, tipo: ev.pointerType, movido: false };
    });
    c.addEventListener('pointermove', ev => {
      if (!P.has(ev.pointerId) || !g) return;
      P.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (g.pinza && P.size === 2) {
        const q = par(), [ax, ay] = centro(g.pinza), [bx, by] = centro(q), s = acotar(g.s * q.d / g.pinza.d, 1, this.max);
        this.x = bx - ((ax - g.x) * s) / g.s; this.y = by - ((ay - g.y) * s) / g.s; this.s = s; if (s === 1) this.x = this.y = 0; this.pintar();
      } else if (!g.pinza) {
        const dx = ev.clientX - g.x0, dy = ev.clientY - g.y0;
        if (!g.movido && Math.hypot(dx, dy) < 8) return;
        g.movido = true;
        if (this.s > 1) { this.x = g.x + dx; this.y = g.y + dy; this.pintar(); } else if (g.tipo !== 'mouse') { this.x = dx; this.pintar(); }
      }
    });
    const suelta = ev => {
      if (!P.delete(ev.pointerId) || !g) return;
      const u = g;
      if (P.size) { // tras la pinza, el dedo que queda sigue moviendo la foto
        const [q] = P.values(); g = { x0: q.x, y0: q.y, x: this.x, y: this.y, hora: ev.timeStamp, movido: true, resto: true, tipo: ev.pointerType }; return;
      }
      g = null;
      if (u.pinza || ev.type === 'pointercancel') { if (this.s === 1) this.zoom(1); return; }
      if (u.movido) {
        if (this.s > 1 || u.tipo === 'mouse') return;
        const dx = ev.clientX - u.x0, rapido = Math.abs(dx) / Math.max(1, ev.timeStamp - u.hora) > 0.45;
        if (!u.resto && (Math.abs(dx) > this.W * 0.22 || (rapido && Math.abs(dx) > 30))) this.pasar(dx < 0 ? 1 : -1); else { this.x = 0; this.pintar(true); }
        return;
      }
      if (u.fuera) { ultimo = null; this.alCerrar(); return; }
      if (ultimo && ev.timeStamp - ultimo.t < 340 && Math.hypot(ev.clientX - ultimo.x, ev.clientY - ultimo.y) < 32) {
        ultimo = null; const [x, y] = centro({ x: ev.clientX, y: ev.clientY }); this.zoom(this.s > 1 ? 1 : 2.5, x, y);
      } else ultimo = { t: ev.timeStamp, x: ev.clientX, y: ev.clientY };
    };
    c.addEventListener('pointerup', suelta); c.addEventListener('pointercancel', suelta);
  }

  teclas() {
    this.caja.addEventListener('keydown', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'Tab') {
        const f = [...this.caja.querySelectorAll('button:not(:disabled):not([hidden])')], a = document.activeElement;
        const va = ev.shiftKey ? (a === f[0] || a === this.caja) && f.at(-1) : a === f.at(-1) && f[0];
        if (va) { ev.preventDefault(); va.focus(); }
        return;
      }
      const t = { Escape: () => this.alCerrar(), ArrowRight: () => this.pasar(1), ArrowLeft: () => this.pasar(-1), '+': () => this.zoom(this.s * 1.5), '-': () => this.zoom(this.s / 1.5), 0: () => this.zoom(1) }[ev.key];
      if (!t) return;
      ev.preventDefault(); ev.stopPropagation(); t();
    });
  }
}
