#!/usr/bin/env python3
"""Convierte el Word del libro en HTML semántico, una sección por página impresa.

Uso:  python3 scripts/convert-docx.py original/libro.docx
Requiere pandoc, lxml y Pillow. El texto no se toca: al final se compara,
carácter por carácter, lo generado con lo que hay en el Word.
"""
import sys, re, json, copy, io, subprocess, tempfile, pathlib
from lxml import html, etree
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DOCX = sys.argv[1] if len(sys.argv) > 1 else RAIZ / 'original/libro.docx'
INICIO = {int(k): v for k, v in json.load(open(RAIZ / 'scripts/paginas.json'))['inicio'].items()}
FOTOS = json.load(open(RAIZ / 'scripts/fotos.json'))
ULTIMA = 92
REFERENCIA = 'Edición revisada en 2026 por Héctor Concha Vera y Augusto Concha Agüero.'
CABECERA = 'Recordando a Lemuy, a través de su gente'
sin = lambda t: re.sub(r'\s', '', t)

# ---------------------------------------------------------------- Word a bloques
tmp = tempfile.mkdtemp()
crudo = subprocess.run(['pandoc', str(DOCX), '-t', 'html', '--wrap=none', f'--extract-media={tmp}'],
                       capture_output=True, text=True, check=True).stdout
bloques = list(html.fromstring('<div>' + crudo + '</div>'))
n = 0
for b in bloques:
    for im in b.iter('img'):
        f = FOTOS[n]; n += 1
        carpeta = 'covers' if n == 1 else 'images'
        foto = Image.open(im.get('src')).convert('RGB')
        foto.save(RAIZ / f'public/{carpeta}/{f["id"]}.webp', quality=82, method=6)
        im.attrib.clear()
        im.set('src', f'./{carpeta}/{f["id"]}.webp'); im.set('alt', f['alt'])
        im.set('width', str(foto.width)); im.set('height', str(foto.height)); im.set('loading', 'lazy')
assert n == len(FOTOS), 'Las fotos del Word no calzan con scripts/fotos.json'
for b in bloques:
    for x in b.iter('h1', 'h2', 'h3'): x.attrib.pop('id', None)

def largo(e): return len(sin(e.text_content())) + sum(1 for _ in e.iter('img'))

corte = next(i for i, b in enumerate(bloques) if b.tag == 'h2')
previo, cuerpo = bloques[:corte], bloques[corte:]
pos, p = [], 0
for b in cuerpo:
    pos.append(p); p += largo(b)
total = p

# ---------------------------------------------------------------- recorte por caracteres
def recorta(e, a, z):
    """Copia de e con solo los caracteres [a, z), sin contar espacios."""
    e = copy.deepcopy(e); e.tail = None; c = 0
    def texto(t):
        nonlocal c
        if not t: return t
        r = []
        for ch in t:
            if ch.isspace(): r.append(ch if a <= c < z or (c == z and False) else '')
            else:
                r.append(ch if a <= c < z else ''); c += 1
        return ''.join(r)
    def anda(x):
        nonlocal c
        x.text = texto(x.text)
        for h in list(x):
            if h.tag == 'img':
                fuera = not (a <= c < z); c += 1
                h.tail = texto(h.tail)
                if fuera: h.drop_tree()
            else:
                anda(h); h.tail = texto(h.tail)
    anda(e)
    for x in list(e.iterdescendants())[::-1]:
        if x.tag in ('img', 'td', 'th', 'col', 'colgroup'): continue
        if not x.text_content().strip() and not x.findall('.//img'): x.drop_tree()
    return e

def trozo(a, z):
    r = []
    for b, q in zip(cuerpo, pos):
        l = largo(b)
        if q < z and q + l > a:
            if q >= a and q + l <= z:
                x = copy.deepcopy(b); x.tail = None
            else:
                x = recorta(b, max(a - q, 0), min(z - q, l))
                if q < a: x.set('class', 'sigue')
                if q + l > z: x.set('class', (x.get('class', '') + ' corta').strip())
            r.append(x)
    return r

# ---------------------------------------------------------------- páginas
SUP = '¹²³⁴⁵⁶⁷⁸⁹⁰'
paginas = {}
marcas = sorted(INICIO) + [ULTIMA + 1]
INICIO[ULTIMA + 1] = total
for a, z in zip(marcas, marcas[1:]): paginas[a] = trozo(INICIO[a], INICIO[z])

# Las notas vuelven al pie de la página donde está su llamada, como en el impreso.
notas = {}
for num, bs in paginas.items():
    for b in list(bs):
        t = b.text_content().strip()
        if re.match(r'Notas? del libro$', t): bs.remove(b)
        elif t and t[0] in SUP and b.tag == 'p':
            notas[re.match(f'[{SUP}]+', t)[0]] = b; bs.remove(b)
pie = {}
for num, bs in paginas.items():
    for m in re.findall(f'[{SUP}]+', ' '.join(b.text_content() for b in bs)):
        if m in notas: pie.setdefault(num, []).append(notas.pop(m))
assert not notas, f'Notas sin llamada: {list(notas)}'

capitulos, actual = [], ''
titulo = {}
for num, bs in paginas.items():
    for b in bs:
        if b.tag in ('h2', 'h3'):
            capitulos.append((b.tag, b.text_content().strip(), num))
            if b.tag == 'h2' : actual = b.text_content().strip()
    titulo[num] = next((b.text_content().strip() for b in bs if b.tag == 'h2'), actual)

def salida(b):
    if b.tag == 'p' and b.findall('.//img'):
        im = b.find('.//img'); im.tail = None
        w, h = int(im.get('width')), int(im.get('height'))
        return f'<figure{" class=\"alta\"" if h > w else ""}>' + etree.tostring(im, encoding='unicode', method='html') + '</figure>'
    if b.tag == 'p' and b.text_content().startswith(('CLAUDIO ALVARADO', 'Héctor Elías Concha Vega, Ex')): b.set('class', 'firma')
    if b.tag == 'table': return '<div class="tabla">' + etree.tostring(b, encoding='unicode', method='html') + '</div>'
    return etree.tostring(b, encoding='unicode', method='html')

def arma(bs):
    r = []
    for b in bs:
        em = b.tag == 'p' and len(b) == 1 and b[0].tag == 'em' and not (b.text or '').strip() and not (b[0].tail or '').strip()
        if em and r and r[-1].endswith('</figure>') and '<figcaption>' not in r[-1]:
            r[-1] = r[-1][:-9] + f'<figcaption>{html.tostring(b[0], encoding="unicode")[4:-5]}</figcaption></figure>'
        else: r.append(salida(b))
    return '\n'.join(r)

esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')
hojas = []
def hoja(clase, nombre, tit, contenido, notas='', folio=None, cabeza=False):
    i = len(hojas)
    hojas.append(f'<section class="hoja {clase}" data-i="{i}" data-n="{nombre}" data-t="{esc(tit)}" aria-label="{esc(f"Página {nombre}" if folio or nombre.isdigit() else tit)}">'
                 + (f'<p class="cabeza" aria-hidden="true">{CABECERA}</p>' if cabeza else '')
                 + f'<div class="cuerpo">{contenido}</div>'
                 + (f'<aside class="notas">{notas}</aside>' if notas else '')
                 + (f'<p class="folio" aria-hidden="true">- {folio} -</p>' if folio else '') + '</section>')

d = {k: v for k, v in zip(('titulo', 'autor', 'version', 'portada', 'nota'), previo)}
assert len(previo) == 5
frente = trozo(0, INICIO[9])
k = next(i for i, b in enumerate(frente) if b.tag == 'h2' and i)
solapa, creditos = frente[:k], frente[k:]
im = lambda c, a, w, h: f'<img src="./covers/{c}.webp" alt="{a}" width="{w}" height="{h}">'
tam = lambda c: Image.open(RAIZ / f'public/covers/{c}.webp').size

hoja('tapa', 'portada', 'Portada', im('portada-2004', 'Portada del libro: Recordando a Lemuy, a través de su gente. Héctor Concha Vega', *tam('portada-2004')))
solapa[0].text = solapa[0].text_content().replace(' (solapa)', ''); [x.drop_tree() for x in list(solapa[0])]
hoja('solapa', 'solapa', 'Presentación del autor', arma(solapa))
hoja('interior', '3', 'Portada interior', f'<h1 class="oculto">{esc(d["titulo"].text_content())}</h1><p class="oculto">{esc(d["autor"].text_content())}</p>'
     + '<div class="marco">' + im('portada-interior', 'Portada interior de 2004, con el retrato del autor', *tam('portada-interior')) + '</div>')
hoja('creditos', '4', 'Créditos', arma(creditos))
def indice(a, z):
    return '\n'.join(f'<li class="{t}"><a href="#pagina={n}"><span>{esc(x)}</span><i></i><b>{n}</b></a></li>' for t, x, n in capitulos if a <= n <= z)
hoja('indice', '5', 'Índice', '<h2>Índice</h2><ol>' + indice(9, 51) + '</ol>')
hoja('indice', '6', 'Índice', '<ol>' + indice(52, 81) + '</ol>')
hoja('indice', '7', 'Índice', '<ol>' + indice(82, 92) + '</ol>')
hoja('blanca', '8', 'Página en blanco', '')
for num in sorted(paginas):
    hoja('texto' + (' dos' if sum(len(b) for b in paginas[num] if b.tag == 'ul') > 99 else ''), str(num), titulo[num],
         arma(paginas[num]), '\n'.join(salida(x) for x in pie.get(num, [])), num, num >= 12)
# El crédito y la nota del Word se resumen en una sola línea, frente al epílogo.
hoja('final', 'guarda', 'Edición de 2026', f'<p class="referencia">{REFERENCIA}</p>')
hoja('tapa', 'contraportada', 'Contraportada', im('contraportada-2004', 'Contraportada del libro: mapa de la Isla Lemuy', *tam('contraportada-2004')))
assert len(hojas) == 94

fin = '\n'.join(hojas)
(RAIZ / 'src/content/libro.html').write_text(fin, encoding='utf-8')
json.dump([dict(nivel=int(t[1]), titulo=x, pagina=n) for t, x, n in capitulos],
          open(RAIZ / 'src/content/indice.json', 'w'), ensure_ascii=False, indent=1)

# ---------------------------------------------------------------- comprobación
def contenido(raiz, quitar):
    raiz = copy.deepcopy(raiz)
    for q in quitar:
        for x in raiz.xpath(q): x.drop_tree()
    return raiz
doc = html.fromstring('<div>' + crudo + '</div>')
for x in list(doc):
    if x.text_content() in (d['version'].text_content(), d['nota'].text_content()): x.drop_tree()
gen = contenido(html.fromstring('<div>' + fin + '</div>'), ['//p[@class="cabeza"]', '//p[@class="folio"]', '//section[contains(@class,"indice")]', '//p[@class="referencia"]'])
def parrafos(r):
    x = {}
    for e in r.iter('p', 'h1', 'h2', 'h3', 'li', 'td', 'th', 'figcaption'):
        if e.tag == 'li' and e.find('p') is not None: continue
        t = sin(e.text_content()).replace('(solapa)', '')
        if t: x[t] = x.get(t, 0) + 1
    return x
from collections import Counter
A = Counter(sin(doc.text_content()).replace('(solapa)', '')); B = Counter(sin(gen.text_content()))
for t in ('Notasdellibro', 'Notadellibro'): 
    for _ in range(sin(doc.text_content()).count(t)): A -= Counter(t)
assert A == B, ('Se perdió o duplicó texto', A - B, B - A)
pa, pb = parrafos(doc), parrafos(gen)
partidos = [t for t in pa if pb.get(t, 0) != pa[t] and not re.match('Notas?dellibro', t)]
junto = ''.join(sin(e.text_content()) for s in gen.iter('section') for e in s.find_class('cuerpo'))
assert all(t in junto for t in partidos), [t for t in partidos if t not in junto]
fotos = sum(1 for _ in gen.iter('img'))
print(f'{len(hojas)} hojas, {len(capitulos)} títulos, {fotos} imágenes. '
      f'{sum(A.values())} caracteres iguales al Word; {len(partidos)} párrafos siguen de una página a otra, completos.')
