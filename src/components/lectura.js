// Selector de modo (Libro o Lectura cómoda) y ajustes de letra «Aa».
import { boton } from './iconos.js';
import { estado, guardar, LETRA, LINEAS, TEMAS, inicial } from '../reader/estado.js';

const e = (tag, clase, texto) => { const x = document.createElement(tag); if (clase) x.className = clase; if (texto != null) x.textContent = texto; return x; };

export function selector(elegir) {
  const d = e('div', 'modos');
  d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Modo de lectura');
  const libro = boton('libro', 'Libro', () => elegir(false)), comoda = boton('continua', 'Lectura cómoda', () => elegir(true));
  d.append(libro, comoda);
  d.marcar = si => { libro.setAttribute('aria-pressed', !si); comoda.setAttribute('aria-pressed', si); };
  return d;
}

/** Pregunta discreta de la primera visita en celular. */
export function oferta(elegir, cerrar) {
  const d = e('section', 'oferta'); d.setAttribute('aria-label', '¿Cómo prefieres leer?');
  const op = (t, s, si) => { const b = e('button'); b.type = 'button'; b.append(e('strong', '', t), e('span', '', s)); b.addEventListener('click', () => elegir(si)); return b; };
  d.append(e('p', '', '¿Cómo prefieres leer?'), boton('cerrar', 'Cerrar', cerrar, 'icono'), op('Libro', 'Pasar las páginas, como en papel', false), op('Lectura cómoda', 'Letra grande, de corrido', true));
  return d;
}

const letraActual = () => estado.letra ?? inicial();
export function aplicarLectura() {
  const s = document.documentElement.style;
  s.setProperty('--lc-letra', `${letraActual()}px`);
  s.setProperty('--lc-linea', LINEAS[estado.linea][1]);
}

export class Ajustes {
  constructor(caja, { alCambiarLetra, alCambiarTema, alCerrar }) {
    Object.assign(this, { caja, alCambiarLetra, alCambiarTema, alCerrar });
    caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Ajustes de lectura');
    addEventListener('keydown', k => { if (k.key === 'Escape' && !caja.hidden) this.cerrar(); });
    addEventListener('pointerdown', k => { if (!caja.hidden && !k.target.closest('#ajustes, [data-b=letra]')) this.cerrar(false); });
  }
  alternar(origen) { if (this.caja.hidden) this.abrir(origen); else this.cerrar(); }
  abrir(origen) {
    this.origen = origen; origen.setAttribute('aria-expanded', true);
    this.pintar(); this.caja.hidden = false;
    this.caja.querySelector('button').focus({ preventScroll: true });
  }
  cerrar(foco = true) {
    if (this.caja.hidden) return;
    this.caja.hidden = true; this.origen.setAttribute('aria-expanded', false);
    if (foco) this.origen.focus({ preventScroll: true });
  }
  letra(n) { this.poner({ letra: Math.min(LETRA[1], Math.max(LETRA[0], n)) }); }
  mas(d) { this.letra(letraActual() + d); }
  poner(cambios) { guardar(cambios); this.alCambiarLetra(); if (!this.caja.hidden) this.refrescar(); }

  opciones(nombre, titulo, lista, actual, elegir) {
    const g = e('fieldset', `opciones ${nombre}`); g.append(e('legend', '', titulo));
    for (const [k, t] of lista) {
      const l = e('label', `op-${k}`), r = e('input'); r.type = 'radio'; r.name = nombre; r.value = k; r.checked = k === actual();
      r.addEventListener('change', () => elegir(k)); l.append(r, e('span', '', t)); g.append(l);
    }
    this.refrescos.push(() => { g.querySelector(`[value=${actual()}]`).checked = true; });
    return g;
  }
  pintar() {
    this.refrescos = [];
    const cab = e('header'); cab.append(e('h2', '', 'Ajustes de lectura'), boton('cerrar', 'Cerrar', () => this.cerrar(), 'icono'));
    const tam = e('div', 'tamano'), menos = e('button', 'chica', 'A'), mas = e('button', 'grande', 'A'), barra = e('input'), dice = e('output');
    menos.type = mas.type = 'button'; menos.setAttribute('aria-label', 'Letra más chica'); mas.setAttribute('aria-label', 'Letra más grande');
    Object.assign(barra, { type: 'range', min: LETRA[0], max: LETRA[1], step: 1 }); barra.setAttribute('aria-label', 'Tamaño de letra');
    menos.addEventListener('click', () => this.mas(-1)); mas.addEventListener('click', () => this.mas(1)); barra.addEventListener('input', () => this.letra(+barra.value));
    tam.append(menos, barra, mas, dice);
    this.refrescos.push(() => { const n = letraActual(); barra.value = n; dice.textContent = `${n} px`; barra.setAttribute('aria-valuetext', `${n} píxeles`); menos.disabled = n <= LETRA[0]; mas.disabled = n >= LETRA[1]; });
    const volver = boton('volver', 'Restablecer', () => { guardar({ letra: null, linea: 'amplio' }); this.alCambiarTema('papel'); this.alCambiarLetra(); this.refrescar(); }, 'restablecer');
    this.caja.replaceChildren(cab, e('p', 'rotulo', 'Tamaño de letra'), tam,
      this.opciones('linea', 'Espacio entre líneas', Object.entries(LINEAS).map(([k, v]) => [k, v[0]]), () => estado.linea, k => this.poner({ linea: k })),
      this.opciones('tema', 'Color del papel', Object.entries(TEMAS).map(([k, v]) => [k, v[0]]), () => estado.tema, k => this.alCambiarTema(k)), volver);
    this.refrescar();
  }
  refrescar() { this.refrescos.forEach(f => f()); }
}
