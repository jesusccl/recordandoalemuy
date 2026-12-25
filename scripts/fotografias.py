#!/usr/bin/env python3
"""Mantiene el catálogo del archivo fotográfico: src/content/fotografias.json

Uso:  python3 scripts/fotografias.py
Requiere lxml y Pillow.

Lee las fotografías que aparecen en src/content/libro.html y actualiza lo que se
puede sacar solo: páginas, pie de foto, capítulo, archivos y medidas. Lo escrito
a mano (título, localidad, categorías, personas, año, descripción, por identificar)
nunca se reemplaza. Lo que no se sabe queda en null.

Las copias se hacen desde original/fotografias/<nombre>.jpg, si está. Para una foto
nueva basta con dejarla ahí y nombrarla en el libro: el resto se completa solo.
"""
import json, pathlib, re, sys
from itertools import combinations
from lxml import html
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CATALOGO = RAIZ / 'src/content/fotografias.json'
FOTOS = RAIZ / 'public/images'
CATEGORIAS = ['Personas y familias', 'Iglesias y patrimonio', 'Educación y escuelas', 'Instituciones',
              'Actividades y celebraciones', 'Paisajes y localidades', 'Historia municipal', 'Otras fotografías']
A_MANO = {'titulo': None, 'localidad': None, 'categorias': [], 'personas': [], 'anio': None, 'descripcion': None, 'porIdentificar': None}

previo = {f['id']: f for f in json.loads(CATALOGO.read_text('utf-8'))} if CATALOGO.exists() else {}
LIBRO = RAIZ / 'src/content/libro.html'


def copia(origen, destino, ancho, calidad):
    """Guarda una copia WebP, sin filtros, solo si falta o si el original es más nuevo."""
    if destino.exists() and destino.stat().st_mtime >= origen.stat().st_mtime: return
    destino.parent.mkdir(parents=True, exist_ok=True)
    foto = Image.open(origen).convert('RGB')
    if ancho and foto.width > ancho: foto = foto.resize((ancho, round(foto.height * ancho / foto.width)), Image.LANCZOS)
    foto.save(destino, quality=calidad, method=6)


def huella(ruta):
    """Huella visual de 256 puntos: dos fotos iguales dan huellas casi idénticas."""
    p = Image.open(ruta).convert("L").resize((17, 16), Image.LANCZOS).tobytes()
    return [p[f * 17 + c] > p[f * 17 + c + 1] for f in range(16) for c in range(16)]


# Foto nueva: se crea la copia que va en la página y se anotan sus medidas en el libro.
def completa(m):
    nombre = pathlib.Path(m[1]).stem
    destino, original = FOTOS / f'{nombre}.webp', RAIZ / f'original/fotografias/{nombre}.jpg'
    if not destino.exists():
        if not original.exists(): sys.exit(f'Falta la foto {original.relative_to(RAIZ)}')
        copia(original, destino, 1400, 82)
    if ' width=' in m[0]: return m[0]
    return '{} width="{}" height="{}" loading="lazy">'.format(m[0][:-1].rstrip(' /'), *Image.open(destino).size)

texto = LIBRO.read_text('utf-8')
nuevo = re.sub(r'<img src="\./images/([^"]+)"[^>]*>', completa, texto)
if nuevo != texto: LIBRO.write_text(nuevo, 'utf-8')
libro = html.fromstring('<div>' + nuevo + '</div>')

fichas = {}
for hoja in libro.xpath('//section'):
    for figura in hoja.iter('figure'):
        nombre = pathlib.Path(figura.find('.//img').get('src')).stem
        clave, pagina = nombre.split('-', 1)[1], int(hoja.get('data-n'))
        if clave in fichas:  # la misma foto en otra página: una sola ficha, con todas sus páginas
            if pagina not in fichas[clave]['paginas']: fichas[clave]['paginas'].append(pagina)
            continue
        pie = figura.find('figcaption')
        grande, original = FOTOS / f'ampliadas/{nombre}.webp', RAIZ / f'original/fotografias/{nombre}.jpg'
        if original.exists(): copia(original, grande, None, 86)
        copia(original if original.exists() else FOTOS / f'{nombre}.webp', FOTOS / f'miniaturas/{nombre}.webp', 640, 76)
        mayor = grande if grande.exists() else FOTOS / f'{nombre}.webp'
        ancho, alto = Image.open(mayor).size
        ficha = {'id': clave, 'paginas': [pagina], 'pie': pie.text_content().strip() if pie is not None else None, 'capitulo': hoja.get('data-t')}
        ficha |= {k: previo.get(clave, {}).get(k, v) for k, v in A_MANO.items()}
        ficha['titulo'] = ficha['titulo'] or ficha['pie'] or ficha['capitulo']
        ficha |= {'imagen': f'./images/{nombre}.webp', 'ampliada': './' + str(mayor.relative_to(RAIZ / 'public')),
                  'miniatura': f'./images/miniaturas/{nombre}.webp', 'ancho': ancho, 'alto': alto}
        fichas[clave] = ficha

errores = [f'{f["id"]}: la categoría «{c}» no existe' for f in fichas.values() for c in f['categorias'] if c not in CATEGORIAS]
if errores: sys.exit('\n'.join(errores))

huellas = {k: huella(RAIZ / 'public' / f['imagen']) for k, f in fichas.items()}
parecidas = [(a, b) for a, b in combinations(fichas, 2) if sum(x != y for x, y in zip(huellas[a], huellas[b])) < 40]

CATALOGO.write_text(json.dumps(list(fichas.values()), ensure_ascii=False, indent=2) + '\n', 'utf-8')

sin_categoria = [f for f in fichas.values() if not f['categorias']]
dudas = [f for f in fichas.values() if f['porIdentificar'] or not f['categorias'] or not f['localidad']]
lineas = ['# Fotografías por identificar', '',
          f'{len(fichas)} fotografías en el catálogo; {len(dudas)} necesitan algún dato. Este listado lo escribe `scripts/fotografias.py`.', '',
          'Para completar un dato, edita `src/content/fotografias.json` y vuelve a ejecutar el programa. Cuando ya no quede duda, deja `porIdentificar` en `null`.', '']
for f in dudas:
    falta = [n for n, k in (('localidad', 'localidad'), ('categoría', 'categorias')) if not f[k]]
    lineas += [f'## Página {f["paginas"][0]}: {f["titulo"]}', '', f'- Ficha: `{f["id"]}`']
    if falta: lineas.append(f'- Falta: {" y ".join(falta)}')
    if f['porIdentificar']: lineas.append(f'- {f["porIdentificar"]}')
    lineas.append('')
(RAIZ / 'docs/fotografias-por-identificar.md').write_text('\n'.join(lineas), 'utf-8')

print(f'{len(fichas)} fotografías, {len(sin_categoria)} sin clasificar, {len(dudas)} por identificar.')
print('Se repiten en varias páginas:', ', '.join(k for k, f in fichas.items() if len(f['paginas']) > 1) or 'ninguna')
print('Se parecen mucho, conviene mirarlas:', ', '.join(f'{a} y {b}' for a, b in parecidas) or 'ninguna')
for k in previo.keys() - fichas.keys(): print(f'Aviso: «{k}» estaba en el catálogo y ya no aparece en el libro.')
