import '@fontsource/stix-two-text/latin-400.css';
import '@fontsource/stix-two-text/latin-400-italic.css';
import '@fontsource/stix-two-text/latin-700.css';
import '@fontsource/stix-two-text/latin-700-italic.css';
import './styles/base.css';
import './styles/hoja.css';
import './styles/libro.css';
import './styles/controles.css';
import './styles/comoda.css';
import './styles/fotos.css';
import { estado, guardar, TEMAS } from './reader/estado.js';
import { originales, TOTAL, IMPRESAS, ANCHO, nombre, etiqueta, titulo, posicion, usarAlto, altoHoja, olvidar } from './reader/paginas.js';
import { Hojeador } from './reader/hojear.js';
import { resaltar, limpiar } from './reader/buscar.js';
import { Comoda } from './reader/comoda.js';
import { foto } from './reader/fotos.js';
import { Panel } from './components/panel.js';
import { Visor } from './components/visor.js';
import { Archivo } from './components/archivo.js';
import { selector, oferta, aplicarLectura, Ajustes } from './components/lectura.js';
import { boton, cambiar } from './components/iconos.js';

const $ = id => document.getElementById(id);
const raiz = document.documentElement, mesa = $('mesa'), caja = $('libro'), continuo = $('continuo'), cajaComoda = $('comoda'), cima = $('cima'), barra = $('barra'), aviso = $('aviso');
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
  if (!visor.abierto && !archivo.abierto) direccion(enlace(principal()));
  document.title = v[0] === 0 ? 'Recordando a Lemuy, a través de su gente' : `${etiqueta(principal())}. ${titulo(principal())} | Recordando a Lemuy`;
  raiz.classList.toggle('leyendo', v[0] > 0);
  cintas(); marcarFrase();
  if (v[0] > 0 && !regreso) decir('');
}

function cintas() {
  const v = actual(), hay = v.some(i => estado.marcas.includes(i));
  cambiar(B.marcar, hay ? 'marcada' : 'marcar', hay ? 'Quitar marcador' : 'Marcar esta página', hay);
  caja.querySelectorAll('.lado .hoja').forEach(h => h.classList.toggle('con-cinta', estado.marcas.includes(+h.dataset.i)));
  cajaComoda.querySelectorAll('[data-corte]').forEach(c => c.classList.toggle('marcada', estado.marcas.includes(+c.dataset.corte)));
}
function marcarFrase() {
  const donde = estado.continua ? [cajaComoda] : [...caja.querySelectorAll('.lado .hoja')];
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
  if (estado.continua) { i = conTexto(i); comoda.ir(i); enContinua = i; alCambiar(); return; }
  libro.ir(i, animar);
}
const mover = d => (estado.continua ? ir(Math.min(TOTAL - 1, Math.max(0, enContinua + (d < 0 && enContinua && originales[enContinua - 1].matches('.blanca') ? -2 : d)))) : d > 0 ? libro.avanzar() : libro.retroceder());

function decir(texto, accion, hacer) {
  aviso.replaceChildren();
  if (!texto && !accion) return;
  aviso.append(texto);
  if (accion) { const b = document.createElement('button'); b.type = 'button'; b.textContent = accion; b.addEventListener('click', hacer); aviso.append(' ', b); }
}
let apaga;
const avisar = t => { clearTimeout(apaga); decir(t); apaga = setTimeout(() => decir(''), 3200); };

function verContinua(si) {
  const v = actual(), i = si ? conTexto(principal()) : principal(), punto = estado.lectura;
  guardar({ continua: si, elegido: true });
  raiz.classList.toggle('modo-continuo', si);
  mesa.hidden = si; cajaComoda.hidden = !si; modos.marcar(si);
  B.acercar.disabled = B.alejar.disabled = B.ajustar.disabled = false;
  if (!si) ajustes.cerrar(false);
  comoda.activa = si; colorDeBarra();
  if (si) {
    comoda.armar(); enContinua = i;
    // Si el libro sigue en la página donde quedó la lectura, se vuelve al mismo renglón.
    if (punto && punto.i > 0 && v.includes(punto.i)) { enContinua = punto.i; comoda.ir(punto.i, punto.k, punto.f); } else comoda.ir(i);
    alCambiar();
  } else { libro.i = i; zoom = 1; medir(); if (punto?.i === i && i > 0) senalar(punto); }
}
/** Al volver al libro, el párrafo que se estaba leyendo se destaca un momento. */
function senalar({ i, k }) {
  const p = caja.querySelector(`.lado .hoja[data-i="${i}"] .cuerpo`)?.children[k];
  if (!p || p.matches('h1, h2, .marco')) return;
  p.classList.add('aqui'); setTimeout(() => p.classList.remove('aqui'), 2600);
}
let claro = estado.tema === 'oscuro' ? 'papel' : estado.tema;
function verTema(t) {
  const si = t === 'oscuro'; if (!si) claro = t;
  guardar({ tema: t, oscuro: si });
  for (const k of Object.keys(TEMAS)) raiz.classList.toggle(k === 'oscuro' ? 'oscuro' : `tema-${k}`, k === t);
  colorDeBarra();
  cambiar(B.oscuro, si ? 'claro' : 'oscuro', si ? 'Modo claro' : 'Modo oscuro', si);
}
const colorDeBarra = () => { document.querySelector('meta[name=theme-color]').content = TEMAS[estado.continua || estado.tema === 'oscuro' ? estado.tema : 'papel'][1]; };
function marcar() {
  const v = actual(), hay = v.some(i => estado.marcas.includes(i));
  guardar({ marcas: hay ? estado.marcas.filter(i => !v.includes(i)) : [...estado.marcas, principal()] });
  cintas(); avisar(hay ? 'Marcador quitado' : `Marcador guardado: ${etiqueta(principal())}`);
  if (panel.cual === 'marcadores') panel.abrir('marcadores');
}
function compartir() {
  const i = principal();
  enviar(i ? enlace(i) : '', i ? `${etiqueta(i)}: ${titulo(i)}` : '', i ? `Enlace a la ${etiqueta(i).toLowerCase()} copiado` : 'Enlace al libro copiado');
}
async function enviar(ancla, text, copiado) {
  const url = location.href.split('#')[0] + ancla, datos = { title: 'Recordando a Lemuy, a través de su gente', text, url };
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share(datos); return; } } catch (x) { if (x.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); avisar(copiado); } catch { avisar(url); }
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
    def('alejar', 'alejar', 'Alejar', () => crecer(-1)), def('acercar', 'acercar', 'Acercar', () => crecer(1)), def('ajustar', 'ajustar', 'Ajustar a la pantalla', () => ampliar(1)),
    def('oscuro', 'oscuro', 'Modo oscuro', () => verTema(estado.oscuro ? claro : 'oscuro')),
    def('completa', 'completa', 'Pantalla completa', pantalla), def('compartir', 'compartir', 'Compartir', compartir));
  mas.id = 'extra';
  mas.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('[data-b=acercar],[data-b=alejar]')) abrirMas(false); });
  const abrirMas = si => { mas.classList.toggle('abierto', si); B.mas.setAttribute('aria-expanded', si); };
  barra.append(
    g('grupo', abre('indice', 'indice', 'Índice'), abre('miniaturas', 'miniaturas', 'Miniaturas'), abre('buscar', 'buscar', 'Buscar'), def('marcar', 'marcar', 'Marcar esta página', marcar), abre('marcadores', 'marcada', 'Ver marcadores')),
    g('grupo centro', def('primera', 'primera', 'Volver a la portada', () => ir(0)), def('anterior', 'anterior', 'Página anterior', () => mover(-1)), f, def('siguiente', 'siguiente', 'Página siguiente', () => mover(1)), def('ultima', 'ultima', 'Ir a la última página', () => ir(TOTAL - 1))),
    g('grupo derecha', mas, def('mas', 'mas', 'Más opciones', () => abrirMas(!mas.classList.contains('abierto')), 'boton-mas')));
  // El selector va arriba en pantallas chicas y en la barra cuando hay espacio.
  const ancha = matchMedia('(min-width:900px)'), g2 = g('grupo arriba', def('letra', 'letra', 'Ajustes de lectura', () => ajustes.alternar(B.letra), 'aa'), def('fotos', 'fotos', 'Archivo fotográfico', () => verArchivo()));
  B.letra.querySelector('svg').replaceWith(Object.assign(document.createElement('b'), { textContent: 'Aa', ariaHidden: 'true' }));
  B.letra.setAttribute('aria-expanded', false);
  const ubicar = () => { if (ancha.matches) { barra.children[0].append(B.fotos); mas.before(modos, B.letra); } else { g2.append(B.letra, B.fotos); cima.append(modos, g2); } };
  ancha.addEventListener('change', ubicar); ubicar();
  // El icono de "ver marcadores" se distingue del de marcar.
  B.marcadores.classList.add('lista-marcas');
  addEventListener('pointerdown', e => { if (!e.target.closest('#extra, .boton-mas')) abrirMas(false); });
  document.addEventListener('fullscreenchange', () => cambiar(B.completa, document.fullscreenElement ? 'salir' : 'completa', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'));
}
/** Acercar y alejar: agrandan la página en el libro y la letra en la lectura cómoda. */
const crecer = d => (estado.continua ? ajustes.mas(d) : ampliar(zoom + d * 0.35));
const pintarBarra = () => { B.ajustar.title = `Ajustar a la pantalla (${Math.round(zoom * 100)} %)`; };

/* ---------- arranque ---------- */

const panel = new Panel($('panel'), {
  ir, actual, alMarcar: cintas, verArchivo: () => verArchivo(),
  alBuscar: q => { frase = q; marcarFrase(); },
  alCambiar: cual => {
    raiz.classList.toggle('con-panel', !!cual);
    for (const k of ['indice', 'miniaturas', 'buscar', 'marcadores']) B[k].setAttribute('aria-expanded', k === cual);
    if (!cual && frase) { frase = ''; marcarFrase(); }
  },
});
const libro = new Hojeador(caja, alCambiar);

const comoda = new Comoda(cajaComoda, l => {
  clearTimeout(anota); anota = setTimeout(() => guardar({ lectura: l }), 300);
  estado.lectura = l;
  if (l.i !== enContinua) { enContinua = l.i; alCambiar(); }
});
let anota;
const ajustes = new Ajustes($('ajustes'), { alCambiarLetra: () => comoda.sinMoverse(aplicarLectura), alCambiarTema: verTema });
aplicarLectura();

/* ---------- fotografías ---------- */

// La dirección siempre dice qué se ve: #pagina=18, #archivo o #foto=sede-detif.
function direccion(ancla, nueva = false, dato = null) {
  try { history[nueva ? 'pushState' : 'replaceState'](dato, '', ancla); return true; } catch { return false; /* marco sin historial */ }
}
const debajo = [mesa, cajaComoda, cima, barra, $('panel'), $('ajustes')];
function capas() {
  debajo.forEach(x => { x.inert = visor.abierto || archivo.abierto; });
  $('archivo').inert = visor.abierto;
  raiz.classList.toggle('con-capa', visor.abierto || archivo.abierto);
}
let regreso = false, focoAntes = null;
const lugarDeFoto = id => [...document.querySelectorAll(`${archivo.abierto ? '#archivo' : estado.continua ? '#comoda' : '#libro .lado'} [data-foto="${id}"]`)][0];

function abrirFoto(id, ids, nueva = true) {
  if (!foto(id)) return;
  if (!visor.abierto && !archivo.abierto) focoAntes = document.activeElement;
  visor.abrir(id, ids); capas();
  if (nueva) direccion(`#foto=${id}`, true, { capa: true, archivo: archivo.abierto });
}
function cerrarFoto() {
  const id = visor.id, propia = history.state?.capa;
  visor.cerrar(); capas();
  if (propia) history.back(); else direccion(archivo.abierto ? '#archivo' : enlace(principal()));
  (lugarDeFoto(id) || focoAntes)?.focus({ preventScroll: true });
}
function verArchivo(nueva = true) {
  if (archivo.abierto) return;
  regreso = false; decir(''); focoAntes = document.activeElement;
  archivo.abrir(); capas();
  if (nueva) direccion('#archivo', true, { capa: true });
}
function cerrarArchivo() {
  const propia = history.state?.capa;
  archivo.cerrar(); capas();
  if (propia) history.back(); else direccion(enlace(principal()));
  focoAntes?.focus?.({ preventScroll: true });
}
/** Abre la página de la foto. Si se venía del archivo, deja a mano la vuelta. */
function verEnLibro(id) {
  const i = posicion(foto(id).paginas[0]), venia = archivo.abierto;
  if (!venia && actual().includes(i)) return cerrarFoto();
  visor.cerrar(); archivo.cerrar(); capas();
  direccion(enlace(i), true);
  regreso = venia;
  ir(i, { animar: false });
  if (estado.continua) { const f = lugarDeFoto(id); if (f) scrollBy({ top: f.getBoundingClientRect().top - innerHeight * 0.2, behavior: 'instant' }); }
  if (venia) decir('', 'Volver al archivo fotográfico', () => verArchivo());
  (lugarDeFoto(id) || B.fotos).focus({ preventScroll: true });
}
const archivo = new Archivo($('archivo'), { abrirFoto, alCerrar: cerrarArchivo });
const visor = new Visor($('visor'), {
  origen: lugarDeFoto, alCerrar: cerrarFoto, verEnLibro, pantalla: () => pantalla(),
  alCambiar: id => direccion(`#foto=${id}`, false, history.state),
  compartir: id => enviar(`#foto=${id}`, foto(id).titulo, 'Enlace a la fotografía copiado'),
});
/** Pone en pantalla lo que dice la dirección: enlaces compartidos y botones Atrás y Adelante. */
function seguirDireccion() {
  const f = /^#foto=([\w-]+)$/.exec(location.hash)?.[1];
  if (f && foto(f)) {
    if (history.state?.archivo && !archivo.abierto) verArchivo(false);
    if (!visor.abierto || visor.id !== f) abrirFoto(f, archivo.abierto ? archivo.ids : null, false);
    return;
  }
  if (visor.abierto) { visor.cerrar(); capas(); }
  if (location.hash === '#archivo') return verArchivo(false);
  if (archivo.abierto) { archivo.cerrar(); capas(); }
  const i = leerHash();
  if (i >= 0 && !actual().includes(i)) ir(i);
}

const modos = selector(si => { quitarOferta(); if (si !== estado.continua) verContinua(si); else guardar({ elegido: true }); });
hacerBarra();
cima.hidden = false;
mesa.hidden = barra.hidden = false; continuo.hidden = true;
raiz.classList.add('con-libro');
verTema(estado.tema);

const fotoPedida = foto(/^#foto=([\w-]+)$/.exec(location.hash)?.[1]), archivoPedido = location.hash === '#archivo';
const pedida = fotoPedida ? posicion(fotoPedida.paginas[0]) : leerHash(), previa = estado.ultima;
const continuaba = estado.continua, puntoPrevio = estado.lectura; estado.continua = false;
libro.i = Math.max(0, pedida);
medir(); listo = true; alCambiar();
modos.marcar(false);
if (continuaba) {
  estado.lectura = puntoPrevio?.i === pedida ? puntoPrevio : null;
  verContinua(true);
  if (pedida > 0 && enContinua !== pedida) ir(pedida);
}
if (fotoPedida) { abrirFoto(fotoPedida.id, null, false); direccion(`#foto=${fotoPedida.id}`); } else if (archivoPedido) { verArchivo(false); direccion('#archivo'); }
let quitarOferta = () => {};
if (pedida <= 0 && !archivoPedido) {
  if (previa > 0) decir('La última vez llegaste hasta aquí:', `Continuar en ${/^\d+$/.test(nombre(previa)) ? `la página ${nombre(previa)}` : titulo(previa)}`, () => { decir(''); ir(previa); });
  else if (!estado.elegido && matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) <= 600) {
    const o = oferta(si => { quitarOferta(); if (si) { verContinua(true); ir(1); } else { guardar({ elegido: true }); libro.avanzar(); } }, () => { quitarOferta(); guardar({ elegido: true }); });
    quitarOferta = () => { o.remove(); quitarOferta = () => {}; };
    document.body.append(o);
  } else decir(matchMedia('(pointer:coarse)').matches ? 'Desliza la portada para abrir el libro.' : 'Haz clic en la portada para abrir el libro.');
}
document.fonts?.ready.then(() => { olvidar(); medir(); });

let espera;
new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(medir, 90); }).observe(mesa);

addEventListener('hashchange', seguirDireccion);
addEventListener('popstate', seguirDireccion);
document.addEventListener('click', e => {
  const am = e.target.closest('.ampliar');
  if (am) return abrirFoto(am.dataset.foto);
  const a = e.target.closest('a[href^="#pagina="]');
  if (a) { e.preventDefault(); ir(posicion(a.hash.split('=')[1])); }
});
addEventListener('keydown', e => {
  if (visor.abierto || archivo.abierto || e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = { ArrowRight: () => mover(1), ArrowLeft: () => mover(-1), PageDown: () => mover(1), PageUp: () => mover(-1), Home: () => ir(0), End: () => ir(TOTAL - 1), '+': () => crecer(1), '-': () => crecer(-1), 0: () => ampliar(1) }[e.key];
  if (!t || (estado.continua && /^Page|Home|End/.test(e.key))) return;
  e.preventDefault(); t();
});

/* ---------- esconder los controles con un toque ---------- */

let toque = null;
const controles = si => {
  if (raiz.classList.contains('sin-controles') !== si) return;
  raiz.classList.toggle('sin-controles', !si);
  if (!si) { panel.cerrar(); ajustes.cerrar(false); avisar('Toca la página para volver a ver los controles'); } else decir('');
};
addEventListener('pointerdown', e => {
  toque = e.isPrimary && e.pointerType !== 'mouse' && e.target.closest('#libro, #comoda') && !e.target.closest('a, button') && $('ajustes').hidden && !document.querySelector('#extra.abierto')
    ? { x: e.clientX, y: e.clientY, t: e.timeStamp, s: scrollY } : null;
}, true);
addEventListener('pointercancel', () => { toque = null; });
addEventListener('pointerup', e => {
  const t = toque; toque = null;
  if (!t || !e.isPrimary || e.timeStamp - t.t > 350 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 9 || Math.abs(scrollY - t.s) > 4) return;
  if (!estado.continua && (libro.i === 0 || libro.giro || libro.enBorde(e.clientX)) || String(getSelection())) return;
  controles(raiz.classList.contains('sin-controles'));
});
addEventListener('keydown', () => controles(true));
