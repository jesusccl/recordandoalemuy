// El catálogo de fotografías: datos, botón para ampliar y buscador del archivo.
import catalogo from '../content/fotografias.json';
import { icono } from '../components/iconos.js';
import { llano } from './buscar.js';
import { originales, posicion } from './paginas.js';

export { catalogo };
export const foto = id => catalogo.find(f => f.id === id);
const porArchivo = new Map(catalogo.map(f => [f.imagen, f]));

export const paginasDe = f => (f.paginas.length > 1 ? `Páginas ${f.paginas.slice(0, -1).join(', ')} y ${f.paginas.at(-1)}` : `Página ${f.paginas[0]}`);
export const datosDe = f => [paginasDe(f), f.localidad, f.anio].filter(Boolean).join(' · ');

/** Envuelve cada fotografía del libro y le pone encima el botón que la amplía. */
export function vestir(raiz) {
  raiz.querySelectorAll('figure img').forEach(m => {
    const f = porArchivo.get(m.getAttribute('src'));
    if (!f || m.closest('.foto')) return;
    const marco = document.createElement('span'), b = document.createElement('button');
    marco.className = 'foto';
    marco.style.setProperty('--ar', m.getAttribute('width') / m.getAttribute('height'));
    b.type = 'button'; b.className = 'ampliar'; b.dataset.foto = f.id;
    b.setAttribute('aria-label', `Ampliar fotografía: ${m.alt || f.titulo}`);
    const lupa = document.createElement('span'); lupa.append(icono('ampliar')); b.append(lupa);
    m.replaceWith(marco); marco.append(m, b);
  });
}

const categoriasEnOrden = ['Personas y familias', 'Iglesias y patrimonio', 'Educación y escuelas', 'Instituciones', 'Actividades y celebraciones', 'Paisajes y localidades', 'Historia municipal', 'Otras fotografías'];
/** Solo las categorías que tienen fotografías, con su cantidad. */
export const categorias = () => categoriasEnOrden.map(c => [c, catalogo.filter(f => f.categorias.includes(c)).length]).filter(x => x[1]);

let textos = null;
const preparar = () => new Map(catalogo.map(f => [f.id, {
  ficha: llano([f.titulo, f.pie, f.capitulo, f.localidad, f.descripcion, f.anio, ...f.personas, ...f.categorias].filter(Boolean).join(' ')),
  pagina: llano(f.paginas.map(p => originales[posicion(p)].querySelector('.cuerpo').textContent).join(' ').replace(/\s+/g, ' ')),
}]));

/**
 * Busca en la ficha de cada foto y, aparte, en el texto de su página: que una persona
 * esté nombrada en la página no significa que aparezca en la fotografía.
 */
export function buscarFotos(frase, categoria) {
  const base = catalogo.filter(f => !categoria || f.categorias.includes(categoria)), q = llano(frase.trim().replace(/\s+/g, ' '));
  if (!q) return { directas: base, cercanas: [] };
  const n = /^(?:p\.?|pag\.?|pagina)?\s*(\d{1,2})$/.exec(q);
  if (n) return { directas: base.filter(f => f.paginas.includes(+n[1])), cercanas: [] };
  textos ??= preparar();
  const palabras = q.split(' '), directas = base.filter(f => palabras.every(p => textos.get(f.id).ficha.includes(p)));
  const cercanas = q.length < 3 ? [] : base.filter(f => !directas.includes(f) && textos.get(f.id).pagina.includes(q));
  return { directas, cercanas };
}
