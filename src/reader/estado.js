// Lo que se recuerda en este navegador: última página, marcadores y preferencias.
const CLAVE = 'recordando-a-lemuy-2';
const base = { ultima: 0, marcas: [], oscuro: false, continua: false };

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
} catch { /* sin almacenamiento: se lee igual */ }

export const estado = datos;

export function guardar(cambios) {
  Object.assign(datos, cambios);
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* idem */ }
}
