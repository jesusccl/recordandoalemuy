import '@fontsource/stix-two-text/latin-400.css';
import '@fontsource/stix-two-text/latin-400-italic.css';
import '@fontsource/stix-two-text/latin-700.css';
import '@fontsource/stix-two-text/latin-700-italic.css';
import './styles/base.css';
import './styles/hoja.css';
import './styles/libro.css';
import './styles/controles.css';
import { estado, guardar } from './reader/estado.js';
import { originales, TOTAL, IMPRESAS, ANCHO, nombre, etiqueta, titulo, posicion, usarAlto, altoHoja, olvidar } from './reader/paginas.js';
import { Hojeador } from './reader/hojear.js';
import { resaltar, limpiar } from './reader/buscar.js';
import { Panel } from './components/panel.js';
import { boton, cambiar } from './components/iconos.js';

const $ = id => document.getElementById(id);
const raiz = document.documentElement, mesa = $('mesa'), caja = $('libro'), continuo = $('continuo'), barra = $('barra'), aviso = $('aviso');
let zoom = 1, frase = '', listo = false, enContinua = 0;

/* ---------- dónde estamos ---------- */

const leerHash = () => {
  const m = /^#(?:pagina=)?([\wáéíóú]+)$/i.exec(decodeURIComponent(location.hash));
  return m ? posicion(m[1]) : -1;
};
const actual = () => (estado.continua ? [enContinua] : libro.visibles());
const principal = () => { const v = actual(); return v.find(i => /^\d+$/.test(nombre(i))) ?? v[0]; };
const enlace = i => (i === 0 ? '#portada' : `#pagina=${nombre(i)}`);

function alCambiar() {
  if (!listo) return;
  const v = actual(), n = v.map(nombre).filter(x => /^\d+$/.test(x));
  campo.value = n.length ? n.join('–') : '';
  campo.placeholder = n.length ? '' : v[0] === 0 ? 'Portada' : v[0] === TOTAL - 1 ? 'Final' : '·';
  $('voz').textContent = v.map(etiqueta).join(' y ');
  B.anterior.disabled = B.primera.disabled = v[0] === 0;
  B.siguiente.disabled = B.ultima.disabled = v[v.length - 1] === TOTAL - 1;
  if (v[0] > 0) guardar({ ultima: principal() });
  try { history.replaceState(null, '', enlace(principal())); } catch { /* marco sin historial */ }
  document.title = v[0] === 0 ? 'Recordando a Lemuy, a través de su gente' : `${etiqueta(principal())}. ${titulo(principal())} | Recordando a Lemuy`;
  raiz.classList.toggle('leyendo', v[0] > 0);
  cintas(); marcarFrase();
  if (v[0] > 0) decir('');
}

function cintas() {
  const v = actual(), hay = v.some(i => estado.marcas.includes(i));
  cambiar(B.marcar, hay ? 'marcada' : 'marcar', hay ? 'Quitar marcador' : 'Marcar esta página', hay);
  caja.querySelectorAll('.lado .hoja').forEach(h => h.classList.toggle('con-cinta', estado.marcas.includes(+h.dataset.i)));
  originales.forEach((h, i) => h.classList.toggle('con-cinta', estado.marcas.includes(i)));
}
function marcarFrase() {
  const donde = estado.continua ? [continuo] : [...caja.querySelectorAll('.lado .hoja')];
  donde.forEach(d => (frase ? resaltar(d, frase) : limpiar(d)));
}

/* ---------- medidas ---------- */

function medir() {
  if (estado.continua) return;
  const w = mesa.clientWidth, h = mesa.clientHeight, doble = w >= 760 && w / h > 1.02;
  const mx = doble ? 44 : w < 520 ? 10 : 36, my = doble ? 26 : 14;
  // En pantallas angostas la hoja se alarga para que la letra sea más grande.
  const alto = doble ? 794 : Math.round(Math.min(1080, Math.max(794, (ANCHO * (h - 2 * my)) / (w - 2 * mx))));
  usarAlto(alto); raiz.classList.toggle('doble-hoja', doble);
  const base = Math.min((w - 2 * mx) / (doble ? 2 : 1), ((h - 2 * my) * ANCHO) / alto);
  libro.libre = zoom === 1;
  mesa.classList.toggle('ampliada', zoom > 1);
  libro.medir(base * zoom, doble);
  B.alejar.disabled = B.ajustar.disabled = zoom <= 1; B.acercar.disabled = zoom >= 3;
}
function ampliar(z) {
  if (estado.continua) return;
  const cx = (mesa.scrollLeft + mesa.clientWidth / 2) / mesa.scrollWidth, cy = (mesa.scrollTop + mesa.clientHeight / 2) / mesa.scrollHeight;
  zoom = Math.min(3, Math.max(1, z)); medir(); pintarBarra();
  mesa.scrollLeft = cx * mesa.scrollWidth - mesa.clientWidth / 2; mesa.scrollTop = cy * mesa.scrollHeight - mesa.clientHeight / 2;
}

/* ---------- acciones ---------- */

/** Las páginas en blanco no aparecen en la lectura continua. */
const conTexto = i => { while (originales[i].matches('.blanca') && i < TOTAL - 1) i++; return i; };

function ir(i, { animar = true } = {}) {
  if (i < 0 || i >= TOTAL) return;
  if (estado.continua) { i = conTexto(i); originales[i].scrollIntoView({ block: 'start' }); enContinua = i; alCambiar(); return; }
  libro.ir(i, animar);
}
const mover = d => (estado.continua ? ir(Math.min(TOTAL - 1, Math.max(0, enContinua + (d < 0 && enContinua && originales[enContinua - 1].matches('.blanca') ? -2 : d)))) : d > 0 ? libro.avanzar() : libro.retroceder());

function decir(texto, accion, hacer) {
  aviso.replaceChildren();
  if (!texto) return;
  aviso.append(texto);
  if (accion) { const b = document.createElement('button'); b.type = 'button'; b.textContent = accion; b.addEventListener('click', hacer); aviso.append(' ', b); }
}
let apaga;
const avisar = t => { clearTimeout(apaga); decir(t); apaga = setTimeout(() => decir(''), 3200); };

function verContinua(si) {
  const i = si ? conTexto(principal()) : principal();
  guardar({ continua: si });
  raiz.classList.toggle('modo-continuo', si);
  mesa.hidden = si; continuo.hidden = !si;
  cambiar(B.continua, si ? 'libro' : 'continua', si ? 'Volver al libro' : 'Lectura continua', si);
  B.acercar.disabled = B.alejar.disabled = B.ajustar.disabled = si;
  if (si) { enContinua = i; originales[i].scrollIntoView({ block: 'start' }); alCambiar(); } else { libro.i = i; zoom = 1; medir(); }
}
function verOscuro(si) {
  guardar({ oscuro: si });
  raiz.classList.toggle('oscuro', si);
  document.querySelector('meta[name=theme-color]').content = si ? '#171613' : '#E8E5DE';
  cambiar(B.oscuro, si ? 'claro' : 'oscuro', si ? 'Modo claro' : 'Modo oscuro', si);
}
function marcar() {
  const v = actual(), hay = v.some(i => estado.marcas.includes(i));
  guardar({ marcas: hay ? estado.marcas.filter(i => !v.includes(i)) : [...estado.marcas, principal()] });
  cintas(); avisar(hay ? 'Marcador quitado' : `Marcador guardado: ${etiqueta(principal())}`);
  if (panel.cual === 'marcadores') panel.abrir('marcadores');
}
async function compartir() {
  const i = principal(), url = location.href.split('#')[0] + (i ? enlace(i) : ''), datos = { title: 'Recordando a Lemuy, a través de su gente', text: i ? `${etiqueta(i)}: ${titulo(i)}` : '', url };
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share(datos); return; } } catch (x) { if (x.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); avisar(i ? `Enlace a la ${etiqueta(i).toLowerCase()} copiado` : 'Enlace al libro copiado'); } catch { avisar(url); }
}
function pantalla() {
  if (document.fullscreenElement) document.exitFullscreen();
  else (raiz.requestFullscreen?.() ?? Promise.reject()).catch(() => avisar('Este navegador no permite pantalla completa'));
}

/* ---------- barra ---------- */

const B = {};
const campo = document.createElement('input');
function hacerBarra() {
  const def = (k, icono, texto, f, clase) => (B[k] = boton(icono, texto, f, `icono ${clase || ''}`));
  const abre = (k, ic, t) => def(k, ic, t, () => panel.alternar(k, B[k]));
  const g = (clase, ...x) => { const d = document.createElement('div'); d.className = clase; d.append(...x); return d; };
  Object.assign(campo, { id: 'pagina', inputMode: 'numeric', autocomplete: 'off', size: 5 });
  campo.setAttribute('aria-label', `Ir a la página, de 1 a ${IMPRESAS}`);
  const total = document.createElement('span'); total.textContent = `/ ${IMPRESAS}`;
  const f = document.createElement('form'); f.className = 'numero'; f.append(campo, total);
  f.addEventListener('submit', e => { e.preventDefault(); const n = parseInt(campo.value, 10); campo.blur(); if (n >= 1 && n <= IMPRESAS) ir(posicion(Math.max(3, n))); else { avisar(`Escribe un número del 1 al ${IMPRESAS}`); alCambiar(); } });
  campo.addEventListener('focus', () => { campo.value = ''; });
  campo.addEventListener('blur', () => setTimeout(alCambiar));
  const mas = g('grupo extra',
    def('alejar', 'alejar', 'Alejar', () => ampliar(zoom - 0.35)), def('acercar', 'acercar', 'Acercar', () => ampliar(zoom + 0.35)), def('ajustar', 'ajustar', 'Ajustar a la pantalla', () => ampliar(1)),
    def('continua', 'continua', 'Lectura continua', () => verContinua(!estado.continua)), def('oscuro', 'oscuro', 'Modo oscuro', () => verOscuro(!estado.oscuro)),
    def('completa', 'completa', 'Pantalla completa', pantalla), def('compartir', 'compartir', 'Compartir', compartir));
  mas.id = 'extra';
  mas.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('[data-b=acercar],[data-b=alejar]')) abrirMas(false); });
  const abrirMas = si => { mas.classList.toggle('abierto', si); B.mas.setAttribute('aria-expanded', si); };
  barra.append(
    g('grupo', abre('indice', 'indice', 'Índice'), abre('miniaturas', 'miniaturas', 'Miniaturas'), abre('buscar', 'buscar', 'Buscar'), def('marcar', 'marcar', 'Marcar esta página', marcar), abre('marcadores', 'marcada', 'Ver marcadores')),
    g('grupo centro', def('primera', 'primera', 'Volver a la portada', () => ir(0)), def('anterior', 'anterior', 'Página anterior', () => mover(-1)), f, def('siguiente', 'siguiente', 'Página siguiente', () => mover(1)), def('ultima', 'ultima', 'Ir a la última página', () => ir(TOTAL - 1))),
    mas, def('mas', 'mas', 'Más opciones', () => abrirMas(!mas.classList.contains('abierto')), 'boton-mas'));
  // El icono de "ver marcadores" se distingue del de marcar.
  B.marcadores.classList.add('lista-marcas');
  addEventListener('pointerdown', e => { if (!e.target.closest('#extra, .boton-mas')) abrirMas(false); });
  document.addEventListener('fullscreenchange', () => cambiar(B.completa, document.fullscreenElement ? 'salir' : 'completa', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'));
}
const pintarBarra = () => { B.ajustar.title = `Ajustar a la pantalla (${Math.round(zoom * 100)} %)`; };

/* ---------- arranque ---------- */

const panel = new Panel($('panel'), {
  ir, actual, alMarcar: cintas,
  alBuscar: q => { frase = q; marcarFrase(); },
  alCambiar: cual => {
    raiz.classList.toggle('con-panel', !!cual);
    for (const k of ['indice', 'miniaturas', 'buscar', 'marcadores']) B[k].setAttribute('aria-expanded', k === cual);
    if (!cual && frase) { frase = ''; marcarFrase(); }
  },
});
const libro = new Hojeador(caja, alCambiar);

hacerBarra();
mesa.hidden = barra.hidden = false; continuo.hidden = true;
raiz.classList.add('con-libro');
verOscuro(estado.oscuro);

const pedida = leerHash(), previa = estado.ultima;
const continuaba = estado.continua; estado.continua = false;
libro.i = Math.max(0, pedida);
medir(); listo = true; alCambiar();
if (continuaba) verContinua(true);
if (pedida <= 0) {
  if (previa > 0) decir('La última vez llegaste hasta aquí:', `Continuar en ${/^\d+$/.test(nombre(previa)) ? `la página ${nombre(previa)}` : titulo(previa)}`, () => { decir(''); ir(previa); });
  else decir(matchMedia('(pointer:coarse)').matches ? 'Desliza la portada para abrir el libro.' : 'Haz clic en la portada para abrir el libro.', innerWidth < 560 ? 'O leer con letra grande' : '', () => { verContinua(true); ir(1); });
}
document.fonts?.ready.then(() => { olvidar(); medir(); });

let espera;
new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(medir, 90); }).observe(mesa);

addEventListener('hashchange', () => { const i = leerHash(); if (i >= 0 && !actual().includes(i)) ir(i); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#pagina="]');
  if (a) { e.preventDefault(); ir(posicion(a.hash.split('=')[1])); }
});
addEventListener('keydown', e => {
  if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = { ArrowRight: () => mover(1), ArrowLeft: () => mover(-1), PageDown: () => mover(1), PageUp: () => mover(-1), Home: () => ir(0), End: () => ir(TOTAL - 1), '+': () => ampliar(zoom + 0.35), '-': () => ampliar(zoom - 0.35), 0: () => ampliar(1) }[e.key];
  if (!t || (estado.continua && /^Page|Home|End/.test(e.key))) return;
  e.preventDefault(); t();
});
const mira = new IntersectionObserver(v => {
  if (!estado.continua) return;
  for (const x of v) if (x.isIntersecting) { enContinua = +x.target.dataset.i; alCambiar(); }
}, { rootMargin: '-45% 0px -54% 0px' });
originales.forEach(h => mira.observe(h));
