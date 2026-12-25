// Las hojas del libro. El original vive en el HTML; aquí se copian y se ajustan a cada tamaño.
export const originales = [...document.querySelectorAll('#continuo .hoja')];
export const TOTAL = originales.length;
export const IMPRESAS = 92;
export const ANCHO = 600;

export const nombre = i => originales[i].dataset.n;
export const titulo = i => originales[i].dataset.t;
export const etiqueta = i => (/^\d+$/.test(nombre(i)) ? `Página ${nombre(i)}` : titulo(i));
/** Página impresa ("25"), "portada" o "contraportada" → posición en el libro. */
export const posicion = n => originales.findIndex(h => h.dataset.n === String(n).toLowerCase());

const MEDIDOR = document.createElement('div');
MEDIDOR.className = 'medidor';
MEDIDOR.setAttribute('aria-hidden', 'true');
document.body.append(MEDIDOR);

let alto = 794;
let copias = new Map();

/** Cambia el alto de la hoja (en celular es más larga) y olvida las copias anteriores. */
export function usarAlto(h) {
  if (h === alto) return;
  alto = h;
  copias = new Map();
}
export const altoHoja = () => alto;
export const olvidar = () => { copias = new Map(); };

// La letra parte del tamaño ideal y baja solo lo necesario para que la página entre completa.
function ajustar(hoja) {
  const cuerpo = hoja.querySelector('.cuerpo');
  if (hoja.matches('.tapa, .blanca, .interior')) return;
  let letra = 17.4 * Math.min(Math.sqrt(alto / 794), 1.2) * (alto > 794 ? 1.12 : 1);
  let foto = alto * (hoja.querySelectorAll('img').length > 1 ? 0.36 : 0.46);
  const poner = () => { hoja.style.setProperty('--letra', `${letra.toFixed(2)}px`); hoja.style.setProperty('--foto', `${foto.toFixed(0)}px`); };
  poner();
  MEDIDOR.append(hoja);
  for (let v = 0; v < 60 && (cuerpo.scrollHeight > cuerpo.clientHeight + 1 || cuerpo.scrollWidth > cuerpo.clientWidth + 1); v++) {
    if (letra > 15.4 || foto < alto * 0.2 || !hoja.querySelector('img')) letra *= 0.98; else foto *= 0.95;
    poner();
  }
  // Un párrafo que sigue en la hoja siguiente llena su última línea, salvo que quede muy abierta.
  hoja.querySelectorAll('.corta').forEach(c => {
    const r = document.createRange(); r.selectNodeContents(c);
    const cajas = [...r.getClientRects()], abajo = Math.max(...cajas.map(x => x.bottom)), linea = cajas.filter(x => x.bottom > abajo - 4);
    const largo = Math.max(...linea.map(x => x.right)) - Math.min(...linea.map(x => x.left));
    c.classList.toggle('llena', largo > c.clientWidth * 0.8);
  });
  hoja.remove();
}

/** Copia lista para mostrar. Con `nueva` se obtiene una independiente, para la hoja que gira. */
export function hoja(i, nueva = false) {
  if (i < 0 || i >= TOTAL) return null;
  if (!copias.has(i)) {
    const h = originales[i].cloneNode(true);
    h.classList.add('fija', i % 2 ? 'izq' : 'der');
    h.style.height = `${alto}px`;
    h.querySelectorAll('img').forEach(m => { m.loading = 'eager'; m.decoding = 'async'; m.draggable = false; m.style.setProperty('--ar', m.getAttribute('width') / m.getAttribute('height')); });
    ajustar(h);
    copias.set(i, h);
  }
  const h = copias.get(i);
  return nueva ? h.cloneNode(true) : h;
}

/** Prepara las hojas vecinas y sus fotos cuando el navegador está libre. */
export function preparar(desde, hasta) {
  const libre = window.requestIdleCallback || (f => setTimeout(f, 60));
  libre(() => { for (let i = desde; i <= hasta; i++) hoja(i)?.querySelectorAll('img').forEach(m => { const f = new Image(); f.src = m.src; f.decode?.().catch(() => {}); }); });
}
