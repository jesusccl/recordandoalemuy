# Recordando a Lemuy, a través de su gente

Libro de Héctor Concha Vega (2004) sobre la Isla Lemuy, Chiloé, y su gente.

Sitio: https://recordandoalemuy.cl

Es un sitio estático: el libro se hojea en el navegador y cada página conserva el número del libro impreso, así que `#pagina=25` abre la página 25.

## Verlo en tu computador

Necesitas [Node.js](https://nodejs.org) 22 o más nuevo.

```
npm install
npm run dev
```

`npm run build` deja el sitio terminado en `dist/`.

## Cambiar algo

- **Una palabra del texto:** edita `src/content/libro.html`. Cada `<section data-n="25">` es una página impresa.
- **Todo el texto, desde Word:** deja el archivo en `original/libro.docx` (esa carpeta no se sube) y ejecuta `python3 scripts/convert-docx.py`. Requiere Python 3.12 o más nuevo, pandoc, `lxml` y `Pillow`. El programa compara el resultado con el Word y se detiene si falta o sobra texto. Si cambia el largo del texto, hay que ajustar también `scripts/paginas.json`, que indica dónde empieza cada página.
- **Las fotos:** están en `public/images/` y `public/covers/`.
- **Los colores:** están al comienzo de `src/styles/base.css`.

## Publicar

1. En GitHub, abre **Settings → Pages** y elige **GitHub Actions** en *Source*.
2. Sube los cambios a la rama `main`. El sitio se construye y se publica solo.

El dominio está en `public/CNAME`. Las rutas son relativas, así que también funciona en `usuario.github.io/repositorio/`.

## Cómo está hecho

- `src/reader/hojear.js`: la hoja que gira, los arrastres y los gestos.
- `src/reader/paginas.js`: copia cada página y ajusta la letra para que nada quede cortado.
- `src/reader/buscar.js`: buscador.
- `src/components/`: barra y panel lateral.
- `scripts/convert-docx.py`: conversión del Word.

Tipografía: STIX Two Text (licencia OFL). Iconos: Lucide (licencia ISC).

El texto y las fotografías pertenecen a la sucesión del autor. Registro de Propiedad Intelectual Nº 137326. Edición revisada en 2026 por Héctor Concha Vera y Augusto Concha Agüero.
