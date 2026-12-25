// Lo que se recuerda en este navegador: última página, marcadores y preferencias.
const CLAVE = 'recordando-a-lemuy-2';
const base = {
  ultima: 0, marcas: [], oscuro: false, continua: false,
  // Lectura cómoda: letra en px (null es la inicial), espacio entre líneas, papel y punto exacto.
  letra: null, linea: 'amplio', tema: null, lectura: null, elegido: false,
};
export const LETRA = [16, 32];
export const LINEAS = { normal: ['Normal', 1.45], amplio: ['Amplio', 1.65], extra: ['Extra amplio', 1.9] };
export const TEMAS = { papel: ['Papel original', '#E8E5DE'], blanco: ['Blanco', '#F2F1EF'], sepia: ['Sepia', '#E4D5B7'], oscuro: ['Oscuro', '#171613'] };
export const inicial = () => (Math.min(innerWidth, innerHeight) <= 600 ? 19 : 20);

let datos = { ...base };
try {
  datos = { ...base, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') };
  const antes = JSON.parse(localStorage.getItem('recordando-a-lemuy') || 'null');
  if (antes && !localStorage.getItem(CLAVE)) {
    // Lo guardado antes de quitar las dos primeras hojas se corre dos lugares.
    const corre = i => (i > 3 ? i - 2 : Math.min(i, 2));
    datos = { ...base, ...antes, ultima: corre(antes.ultima || 0), marcas: (antes.marcas || []).map(corre) };
  }
  if (!Array.isArray(datos.marcas)) datos.marcas = [];
  if (!(datos.letra >= LETRA[0] && datos.letra <= LETRA[1])) datos.letra = null;
  if (!Object.hasOwn(LINEAS, datos.linea)) datos.linea = 'amplio';
} catch { /* sin almacenamiento: se lee igual */ }

if (!Object.hasOwn(TEMAS, datos.tema)) datos.tema = datos.oscuro ? 'oscuro' : 'papel';

export const estado = datos;

export function guardar(cambios) {
  Object.assign(datos, cambios);
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* idem */ }
}
