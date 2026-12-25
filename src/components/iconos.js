import { createElement, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, List, LayoutGrid, Search, Bookmark, BookmarkCheck, ZoomIn, ZoomOut, Scan, Maximize, Minimize, Moon, Sun, Share2, ScrollText, BookOpen, X, Ellipsis, Trash2, Images, Expand, RotateCcw, ArrowRight } from 'lucide';

const todos = { anterior: ChevronLeft, siguiente: ChevronRight, primera: ChevronsLeft, ultima: ChevronsRight, indice: List, miniaturas: LayoutGrid, buscar: Search, marcar: Bookmark, marcada: BookmarkCheck, acercar: ZoomIn, alejar: ZoomOut, ajustar: Scan, completa: Maximize, salir: Minimize, oscuro: Moon, claro: Sun, compartir: Share2, continua: ScrollText, libro: BookOpen, cerrar: X, mas: Ellipsis, borrar: Trash2, fotos: Images, ampliar: Expand, volver: RotateCcw, ir: ArrowRight, letra: ArrowRight };

export function icono(cual) {
  const s = createElement(todos[cual]);
  s.setAttribute('width', 20); s.setAttribute('height', 20); s.setAttribute('stroke-width', 1.6); s.setAttribute('aria-hidden', 'true');
  return s;
}
export function boton(cual, texto, accion, clase = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = clase; b.title = texto; b.dataset.b = cual;
  const s = document.createElement('span'); s.textContent = texto;
  b.append(icono(cual), s);
  b.addEventListener('click', accion);
  return b;
}
export function cambiar(b, cual, texto, activo) {
  b.querySelector('svg').replaceWith(icono(cual));
  b.title = texto; b.querySelector('span').textContent = texto;
  if (activo !== undefined) b.setAttribute('aria-pressed', activo);
}
