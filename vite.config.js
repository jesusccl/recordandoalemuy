import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// El texto del libro va dentro del HTML: se lee sin JavaScript y lo encuentran los buscadores.
const libro = {
  name: 'libro',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html.replace('<!--LIBRO-->', () => readFileSync(new URL('./src/content/libro.html', import.meta.url), 'utf8')),
  },
};

// Rutas relativas: sirve igual en un dominio propio o en usuario.github.io/repositorio/.
export default defineConfig({ base: './', plugins: [libro], build: { target: 'es2020', assetsInlineLimit: 0 } });
