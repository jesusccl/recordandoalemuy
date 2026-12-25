# Recordando a Lemuy, a través de su gente

Libro de Héctor Concha Vega (2004) sobre la Isla Lemuy, Chiloé, y su gente.

Sitio: https://recordandoalemuy.cl

Es un sitio estático: el libro se hojea en el navegador y cada página conserva el número del libro impreso, así que `#pagina=25` abre la página 25. `#archivo` abre el archivo fotográfico y `#foto=sede-detif`, una fotografía.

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
- **Las fotos:** están en `public/images/` y `public/covers/`. Sus datos (título, localidad, categorías, año) están en `src/content/fotografias.json`.
- **Los colores:** están al comienzo de `src/styles/base.css`.

## Agregar o corregir fotografías

El archivo fotográfico y el visor salen del mismo catálogo, `src/content/fotografias.json`.

**Para agregar una foto:**

1. Deja la imagen, en su mayor tamaño, en `original/fotografias/` con un nombre como `p52-fiesta-de-aldachildo.jpg`: la página, un guion y una descripción sin tildes ni espacios. Esa carpeta no se sube.
2. En `src/content/libro.html`, busca la página (`data-n="52"`) y pon esta línea donde va la foto. Si no lleva pie, quita la parte de `figcaption`.

   ```html
   <figure><img src="./images/p52-fiesta-de-aldachildo.webp" alt="Fiesta de Aldachildo"><figcaption>Fiesta de Aldachildo</figcaption></figure>
   ```
3. Ejecuta `python3 scripts/fotografias.py`. Crea las copias livianas y agrega la foto al catálogo.
4. Completa su ficha en `src/content/fotografias.json`: `localidad`, `categorias`, `personas`, `anio`, `descripcion`. Lo que no se sepa se deja en `null`. El programa nunca reemplaza lo escrito a mano.

**Para corregir un dato**, edita la ficha y vuelve a ejecutar el programa. `docs/fotografias-por-identificar.md` lista las fotos con dudas.

Categorías posibles: Personas y familias, Iglesias y patrimonio, Educación y escuelas, Instituciones, Actividades y celebraciones, Paisajes y localidades, Historia municipal, Otras fotografías. En el sitio aparecen solo las que tienen fotos.

## Publicar

1. En GitHub, abre **Settings → Pages** y elige **GitHub Actions** en *Source*.
2. Sube los cambios a la rama `main`. El sitio se construye y se publica solo.

El dominio está en `public/CNAME`. Las rutas son relativas, así que también funciona en `usuario.github.io/repositorio/`.

## Cómo está hecho

- `src/reader/hojear.js`: la hoja que gira, los arrastres y los gestos.
- `src/reader/paginas.js`: copia cada página y ajusta la letra para que nada quede cortado.
- `src/reader/comoda.js`: la lectura cómoda, con el texto de corrido.
- `src/reader/fotos.js`: catálogo y buscador de fotografías.
- `src/reader/buscar.js`: buscador del texto.
- `src/components/`: panel lateral, ajustes de lectura, visor y archivo fotográfico.
- `scripts/convert-docx.py`: conversión del Word. `scripts/fotografias.py`: catálogo y copias de las fotos.

Tipografía: STIX Two Text (licencia OFL). Iconos: Lucide (licencia ISC).

El texto y las fotografías pertenecen a la sucesión del autor. Registro de Propiedad Intelectual Nº 137326. Edición revisada en 2026 por Héctor Concha Vera y Augusto Concha Agüero.
