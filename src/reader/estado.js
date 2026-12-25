// Lo que se recuerda en este navegador: última página, marcadores y preferencias.
const CLAVE = 'recordando-a-lemuy';
const base = { ultima: 0, marcas: [], oscuro: false, continua: false };

let datos = { ...base };
try {
  datos = { ...base, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') };
  if (!Array.isArray(datos.marcas)) datos.marcas = [];
} catch { /* sin almacenamiento: se lee igual */ }

export const estado = datos;

export function guardar(cambios) {
  Object.assign(datos, cambios);
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* idem */ }
}
