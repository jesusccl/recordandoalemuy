// Motor de hojeado. La hoja que gira se arma con franjas verticales encadenadas:
// cada una dobla un poco más que la anterior y el papel se curva de verdad en 3D.
import { hoja, preparar, TOTAL, ANCHO, altoHoja } from './paginas.js';

const FRANJAS = 18;
// En celular la hoja gira más rápido y con menos piezas, para que no se sienta pesada.
const FRANJAS_MOVIL = 8;
const crea = (clase, padre) => { const e = document.createElement('div'); e.className = clase; padre?.append(e); return e; };
const acotar = (v, a, b) => Math.min(b, Math.max(a, v));

export class Hojeador {
  /** @param {HTMLElement} caja @param {(i:number)=>void} alCambiar */
  constructor(caja, alCambiar) {
    Object.assign(this, { caja, alCambiar, doble: true, i: 0, giro: null, libre: true });
    this.quieto = matchMedia('(prefers-reduced-motion: reduce)');
    this.sombra = crea('sombra-libro', caja);
    this.cantoI = crea('canto canto-i', caja);
    this.cantoD = crea('canto canto-d', caja);
    this.izq = crea('lado lado-i', caja);
    this.der = crea('lado lado-d', caja);
    this.lomo = crea('lomo', caja);
    this.velo = crea('velo', caja);
    this.gestos();
  }

  /* ---------- medidas y vista quieta ---------- */

  medir(anchoPagina, doble) {
    this.cancelar();
    this.doble = doble;
    this.w = anchoPagina;
    this.k = anchoPagina / ANCHO;
    this.h = altoHoja() * this.k;
    const c = this.caja;
    c.style.setProperty('--w', `${this.w}px`);
    document.documentElement.style.setProperty('--libro', `${this.w}px`);
    c.style.setProperty('--h', `${this.h}px`);
    c.style.setProperty('--k', this.k);
    c.classList.toggle('doble', doble);
    this.mostrar(this.i);
  }

  /** En doble página, la posición es la primera hoja visible de la abertura. */
  abertura(i) { return this.doble ? (i <= 0 ? 0 : i % 2 ? i : i - 1) : i; }
  visibles() {
    const a = this.abertura(this.i);
    return !this.doble || a === 0 || a === TOTAL - 1 ? [a] : [a, a + 1];
  }
  siguiente() { const a = this.abertura(this.i); return this.doble ? (a === 0 ? 1 : a + 2) : a + 1; }
  anterior() { const a = this.abertura(this.i); return this.doble ? (a <= 1 ? 0 : a - 2) : a - 1; }

  poner(lado, i) {
    const h = i == null ? null : hoja(i);
    if (lado.firstChild !== h || !h) lado.replaceChildren(...(h ? [h] : []));
    lado.classList.toggle('vacio', !h);
    lado.classList.toggle('con-tapa', !!h && h.classList.contains('tapa'));
  }
  lados(a) {
    if (!this.doble) return [null, a];
    return [a === 0 ? null : a, a === 0 ? 0 : a + 1 < TOTAL ? a + 1 : null];
  }
  /** Desplaza el libro para que cerrado también quede al centro. */
  centro(a) { return !this.doble ? 0 : a === 0 ? -this.w / 2 : a >= TOTAL - 1 ? this.w / 2 : 0; }

  mostrar(i) {
    this.i = this.abertura(acotar(i, 0, TOTAL - 1));
    const [iz, de] = this.lados(this.i);
    this.poner(this.izq, iz); this.poner(this.der, de);
    this.grosor(this.i, this.centro(this.i));
    preparar(Math.max(0, this.i - 2), Math.min(TOTAL - 1, this.i + 4));
    this.alCambiar(this.i);
  }

  grosor(pos, x) {
    const p = pos / (TOTAL - 1), max = Math.max(3, this.w * 0.022), dentro = pos > 0.5 && pos < TOTAL - 1.5;
    this.caja.style.setProperty('--x', `${x}px`);
    this.caja.style.setProperty('--gi', dentro && this.doble ? `${(1 + max * p).toFixed(1)}px` : '0px');
    this.caja.style.setProperty('--gd', dentro ? `${(1 + max * (1 - p)).toFixed(1)}px` : '0px');
    this.caja.classList.toggle('cerrado', !dentro);
    this.caja.classList.toggle('al-final', pos >= TOTAL - 1.5);
  }

  /* ---------- la hoja que gira ---------- */

  /** dir 1: hacia adelante; -1: hacia atrás. p va de 0 (derecha) a 1 (izquierda). */
  levantar(dir, destino, toma = 0.5) {
    this.cancelar();
    if (destino < 0 || destino > TOTAL - 1) return null;
    const a = dir > 0 ? this.i : destino, b = dir > 0 ? destino : this.i;
    const [ai, ad] = this.lados(a), [bi, bd] = this.lados(b);
    const tapa = this.doble && (a === 0 || b === TOTAL - 1);
    this.poner(this.izq, ai); this.poner(this.der, bd);
    const n = tapa || hoja(ad)?.classList.contains('tapa') ? 1 : this.doble ? FRANJAS : FRANJAS_MOVIL, ancho = this.w / n;
    const eje = crea('eje', this.caja), franjas = [];
    eje.setAttribute('aria-hidden', 'true');
    let padre = eje;
    for (let f = 0; f < n; f++) {
      const s = crea('franja', padre);
      s.style.width = `${ancho}px`; s.style.left = f ? `${ancho}px` : 0;
      const caras = [[ad, 'cara', -f * ancho], [bi, 'cara dorso', -(n - 1 - f) * ancho]].map(([i, clase, x]) => {
        const c = crea(clase, s), h = i == null ? null : hoja(i, true);
        if (h) { h.style.marginLeft = `${x}px`; c.append(h); } else c.classList.add('papel');
        c.append(crea('tinte'));
        return c.lastChild;
      });
      franjas.push({ s, caras });
      padre = s;
    }
    this.giro = { dir, destino, a, b, eje, franjas, n, inclina: (0.5 - toma) * 7, p: dir > 0 ? 0 : 1 };
    this.dibujar(this.giro.p);
    return this.giro;
  }

  dibujar(p) {
    const g = this.giro; g.p = p;
    const curva = g.n > 1 ? Math.sin(Math.PI * p) : 0, dobla = curva * 82;
    let ang = 180 * p - dobla * 0.55;
    g.franjas.forEach(({ s, caras }, f) => {
      const d = f ? dobla / (g.n - 1) : ang;
      if (f) ang += d;
      const sesgo = (g.inclina * curva) / g.n;
      s.style.transform = `rotateY(${(-d).toFixed(3)}deg) skewY(${sesgo.toFixed(3)}deg)`;
      // Sombra continua: cada franja va del tono de su borde al de la siguiente.
      const tono = (a, k) => acotar(k * (1 - Math.cos((a * Math.PI) / 180)), 0, 0.46).toFixed(3), paso = dobla / Math.max(1, g.n - 1) / 2;
      caras[0].style.background = `linear-gradient(90deg,rgba(42,31,16,${tono(ang - paso, 0.42)}),rgba(42,31,16,${tono(ang + paso, 0.42)}))`;
      caras[1].style.background = `linear-gradient(270deg,rgba(42,31,16,${tono(180 - ang + paso, 0.34)}),rgba(42,31,16,${tono(180 - ang - paso, 0.34)}))`;
    });
    const vuelo = Math.sin(Math.PI * p);
    this.velo.style.opacity = vuelo;
    this.velo.style.setProperty('--sd', acotar(1.15 - p * 1.5, 0, 1).toFixed(3));
    this.velo.style.setProperty('--si', acotar(p * 1.5 - 0.35, 0, 1).toFixed(3));
    const u = p * p * (3 - 2 * p);
    this.grosor(g.a + (g.b - g.a) * p, this.centro(g.a) + (this.centro(g.b) - this.centro(g.a)) * u);
  }

  soltar(completa, rapidez = 1) {
    const g = this.giro; if (!g) return;
    const fin = completa === g.dir > 0 ? 1 : 0, ini = g.p, tramo = Math.abs(fin - ini);
    const dura = Math.max(150, (this.doble ? (g.n === 1 ? 1050 : 880) : g.n === 1 ? 600 : 440) * Math.sqrt(tramo) * rapidez), t0 = performance.now();
    g.suelta = true;
    const paso = t => {
      if (this.giro !== g) return;
      const u = acotar((t - t0) / dura, 0, 1), v = this.doble && (ini === 0 || ini === 1) ? (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2) : 1 - (1 - u) ** (this.doble ? 3 : 2);
      this.dibujar(ini + (fin - ini) * v);
      if (u < 1) requestAnimationFrame(paso); else this.terminar(completa);
    };
    requestAnimationFrame(paso);
  }
  terminar(completa) {
    const g = this.giro; if (!g) return;
    this.giro = null;
    this.mostrar(completa ? g.destino : g.dir > 0 ? g.a : g.b);
    g.eje.remove(); this.velo.style.opacity = 0;
  }
  cancelar() { if (this.giro) this.terminar(this.giro.suelta && !this.giro.asoma); }

  ir(i, animar = true) {
    if (this.giro) this.cancelar();
    const d = this.abertura(acotar(i, 0, TOTAL - 1));
    if (d === this.i) return;
    if (!animar || this.quieto.matches) return this.mostrar(d);
    if (this.levantar(d > this.i ? 1 : -1, d, 0.75)) this.soltar(true);
  }
  avanzar() { this.ir(this.siguiente()); }
  retroceder() { this.ir(this.anterior()); }

  /* ---------- ratón y dedos ---------- */

  /** ¿El punto está en el borde que pasa la página? */
  enBorde(x) {
    const r = this.caja.getBoundingClientRect(), u = (x - r.left) / r.width, zona = this.doble ? 0.07 : 0.14;
    return u < zona || u > 1 - zona;
  }

  gestos() {
    const c = this.caja;
    let t = null;
    const lugar = e => {
      const r = c.getBoundingClientRect(), total = this.doble ? 2 * this.w : this.w;
      const x = e.clientX - r.left - (this.doble ? this.centro(this.i) : 0), y = (e.clientY - r.top) / this.h;
      return { x, y, u: x / total, dentro: x >= 0 && x <= total && y >= 0 && y <= 1 };
    };
    // Con el ratón se toma la hoja por el borde de afuera; el centro queda libre para seleccionar texto.
    const borde = q => {
      if (!q.dentro) return 0;
      if (this.i === 0) return this.doble && q.u < 0.5 ? 0 : 1;
      if (this.doble && this.i === TOTAL - 1) return q.u < 0.5 ? -1 : 0;
      const zona = this.doble ? 0.07 : 0.14;
      return q.u > 1 - zona ? 1 : q.u < zona ? -1 : 0;
    };
    const p = (e, g) => {
      const q = lugar(e);
      return this.doble ? acotar(1 - q.u, 0, 1) : acotar(g.dir > 0 ? (t.u - q.u) * 1.15 : 1 - (q.u - t.u) * 1.15, 0, 1);
    };
    const destino = d => (d > 0 ? this.siguiente() : this.anterior());

    c.addEventListener('pointerdown', e => {
      if (e.button || !e.isPrimary || (this.giro && !this.giro.asoma)) return;
      const q = lugar(e), b = borde(q);
      if (e.pointerType === 'mouse' && !b) return;
      if (e.pointerType !== 'mouse' && !this.libre) return;
      t = { ...q, b, cx: e.clientX, cy: e.clientY, hora: e.timeStamp, id: e.pointerId, enlace: e.target.closest('a, .ampliar') };
      if (e.pointerType === 'mouse') e.preventDefault();
    });
    window.addEventListener('pointermove', e => {
      if (!t) return this.asomar(e, lugar, borde, destino);
      if (e.pointerId !== t.id) return;
      const dx = e.clientX - t.cx, dy = e.clientY - t.cy;
      if (!t.mueve) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return;
        const dir = t.b && e.pointerType === 'mouse' ? t.b : dx < 0 ? 1 : -1;
        if (!this.levantar(dir, destino(dir), t.y)) { t = null; return; }
        t.mueve = true;
        try { c.setPointerCapture(t.id); } catch { /* sin captura */ }
      }
      if (this.giro) this.dibujar(p(e, this.giro));
    });
    const suelta = e => {
      if (!t || e.pointerId !== t.id) return;
      const u = t; t = null;
      if (u.mueve) {
        const g = this.giro; if (!g) return;
        const hecho = g.dir > 0 ? g.p : 1 - g.p, v = Math.abs(e.clientX - u.cx) / Math.max(1, e.timeStamp - u.hora);
        this.soltar(e.type !== 'pointercancel' && (hecho > 0.42 || (v > 0.35 && hecho > 0.04)), 0.8);
      } else if (e.type === 'pointerup' && u.b && !u.enlace && Math.hypot(e.clientX - u.cx, e.clientY - u.cy) < 8) {
        if (u.b > 0) this.avanzar(); else this.retroceder();
      }
    };
    window.addEventListener('pointerup', suelta);
    window.addEventListener('pointercancel', suelta);
  }

  /** La esquina se levanta un poco cuando el ratón se acerca. */
  asomar(e, lugar, borde, destino) {
    if (e.pointerType !== 'mouse' || this.quieto.matches || (this.giro && !this.giro.asoma)) return;
    const q = this.caja.contains(e.target) ? lugar(e) : { dentro: false }, b = borde(q);
    const esquina = b && (q.y > 0.82 || q.y < 0.18) && Math.abs(q.u - 0.5) > (this.doble ? 0.43 : 0.36) && this.i > 0 && this.i < TOTAL - 1;
    this.caja.style.cursor = b ? 'grab' : '';
    if (esquina && !this.giro) {
      const g = this.levantar(b, destino(b), q.y);
      if (g && g.n > 1) { g.asoma = true; this.dibujar(b > 0 ? 0.045 : 0.955); } else if (g) this.terminar(false);
    } else if (!esquina && this.giro?.asoma) this.terminar(false);
  }
}
