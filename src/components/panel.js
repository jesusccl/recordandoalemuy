// Panel lateral: índice, miniaturas, buscador y marcadores.
import indice from '../content/indice.json';
import { boton } from './iconos.js';
import { buscar } from '../reader/buscar.js';
import { catalogo } from '../reader/fotos.js';
import { estado, guardar } from '../reader/estado.js';
import { etiqueta, titulo, nombre, posicion, hoja, TOTAL, ANCHO, altoHoja } from '../reader/paginas.js';

const e = (tag, clase, texto) => { const x = document.createElement(tag); if (clase) x.className = clase; if (texto != null) x.textContent = texto; return x; };

export class Panel {
  constructor(caja, { ir, actual, alBuscar, alMarcar, alCambiar, verArchivo }) {
    Object.assign(this, { caja, ir, actual, alBuscar, alMarcar, alCambiar, verArchivo, cual: null, frase: '' });
    addEventListener('keydown', k => { if (k.key === 'Escape' && this.cual && !k.defaultPrevented) this.cerrar(); });
  }
  alternar(cual, origen) { if (this.cual === cual) this.cerrar(); else this.abrir(cual, origen); }
  abrir(cual, origen) {
    this.cual = cual; this.origen = origen || this.origen;
    const t = { indice: 'Índice', miniaturas: 'Páginas', buscar: 'Buscar en el libro', marcadores: 'Marcadores' }[cual];
    const cab = e('header'), cont = e('div', `contenido ${cual}`);
    cab.append(e('h2', '', t), boton('cerrar', 'Cerrar', () => this.cerrar(), 'icono'));
    const pest = e('nav', 'pestanas');
    for (const [k, x] of [['indice', 'Índice'], ['miniaturas', 'Páginas'], ['buscar', 'Buscar'], ['marcadores', 'Marcadores']]) {
      const b = e('button', '', x); b.type = 'button'; b.setAttribute('aria-pressed', k === cual);
      b.addEventListener('click', () => this.abrir(k)); pest.append(b);
    }
    // Las fotografías tienen su propio lugar, distinto de las miniaturas de páginas.
    const fotos = boton('fotos', 'Archivo fotográfico', () => { if (innerWidth < 820) this.cerrar(); this.verArchivo(); }, 'a-fotos');
    fotos.append(e('small', '', `${catalogo.length} fotografías`));
    const fijo = e('div', 'fijo'); fijo.append(cab, pest, fotos);
    this.caja.replaceChildren(fijo, cont);
    this.caja.setAttribute('aria-label', t);
    this.caja.hidden = false;
    this[cual](cont);
    this.alCambiar(cual);
    (cont.querySelector('input') || cont.querySelector('[aria-current]') || cab.querySelector('button')).focus({ preventScroll: true });
    cont.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  }
  cerrar() {
    if (!this.cual) return;
    this.cual = null; this.caja.hidden = true; this.caja.replaceChildren();
    this.alCambiar(null); this.origen?.focus({ preventScroll: true });
  }
  elegir(i, opciones) { if (innerWidth < 820) this.cerrar(); this.ir(i, opciones); }

  fila(i, texto, num, clase) {
    const b = e('button', `fila ${clase || ''}`); b.type = 'button';
    b.append(e('span', '', texto), e('b', '', num));
    b.addEventListener('click', () => this.elegir(i));
    return b;
  }
  indice(c) {
    const aqui = this.actual(), filas = [
      [0, 'Portada', ''], [1, 'Presentación del autor', ''], [posicion(4), 'Créditos', '4'],
      ...indice.map(x => [posicion(x.pagina), x.titulo, String(x.pagina), x.nivel === 3 ? 'sub' : '']), [TOTAL - 1, 'Contraportada', '']];
    let act = -1;
    filas.forEach(([i], n) => { if (i <= aqui[aqui.length - 1]) act = n; });
    filas.forEach(([i, t, n, s], k) => { const f = this.fila(i, t, n, s); if (k === act) f.setAttribute('aria-current', 'true'); c.append(f); });
  }
  miniaturas(c) {
    const aqui = this.actual(), k = 104 / ANCHO;
    const mira = new IntersectionObserver(v => v.forEach(x => {
      if (!x.isIntersecting) return;
      mira.unobserve(x.target);
      const h = hoja(+x.target.dataset.i, true);
      h.setAttribute('aria-hidden', 'true'); h.inert = true; h.style.transform = `scale(${k})`;
      x.target.firstChild.append(h);
    }), { root: this.caja, rootMargin: '300px' });
    for (let i = 0; i < TOTAL; i++) {
      const b = e('button', 'mini'), m = e('span', 'marco-mini');
      b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', etiqueta(i));
      m.style.height = `${altoHoja() * k}px`;
      b.append(m, e('small', '', /^\d+$/.test(nombre(i)) ? nombre(i) : i === 0 ? 'Portada' : i === TOTAL - 1 ? 'Contraportada' : ''));
      if (aqui.includes(i)) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => this.elegir(i));
      c.append(b); mira.observe(b);
    }
  }
  buscar(c) {
    const f = e('form'), q = e('input'), r = e('div', 'resultados'), cuenta = e('p', 'cuenta');
    q.type = 'search'; q.id = 'q'; q.placeholder = 'Nombre, lugar o frase'; q.setAttribute('aria-label', 'Buscar en el libro'); q.autocomplete = 'off'; q.value = this.frase;
    cuenta.setAttribute('role', 'status');
    f.append(q); c.append(f, cuenta, r);
    let vistos = [];
    const pintar = () => {
      this.frase = q.value; this.alBuscar(q.value);
      const h = buscar(q.value); r.replaceChildren(); vistos = h || [];
      cuenta.textContent = !h ? '' : h.length === 0 ? 'No aparece en el libro. Prueba escribirlo de otra forma.' : `${h.length} ${h.length === 1 ? 'resultado' : 'resultados'}`;
      vistos.slice(0, 200).forEach(x => {
        const b = e('button', 'hallazgo'), s = e('span'); b.type = 'button';
        s.append(x.antes, e('mark', '', x.medio), x.despues);
        b.append(e('b', '', etiqueta(x.i)), s);
        b.addEventListener('click', () => this.elegir(x.i));
        r.append(b);
      });
      if (vistos.length > 200) r.append(e('p', 'cuenta', 'Se muestran los primeros 200. Escribe algo más preciso para ver menos.'));
    };
    let espera;
    q.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(pintar, 160); });
    f.addEventListener('submit', ev => { ev.preventDefault(); clearTimeout(espera); pintar(); if (vistos[0]) this.elegir(vistos[0].i); });
    if (this.frase) pintar();
  }
  marcadores(c) {
    const lista = [...estado.marcas].sort((a, b) => a - b);
    if (!lista.length) { c.append(e('p', 'cuenta', 'Aún no tienes marcadores. Usa la cinta de la barra para guardar la página que estás leyendo.')); return; }
    for (const i of lista) {
      const d = e('div', 'marca'), f = this.fila(i, titulo(i), /^\d+$/.test(nombre(i)) ? nombre(i) : '');
      d.append(f, boton('borrar', `Quitar marcador: ${etiqueta(i)}`, () => { guardar({ marcas: estado.marcas.filter(x => x !== i) }); this.alMarcar(); this.abrir('marcadores'); }, 'icono'));
      c.append(d);
    }
  }
}
