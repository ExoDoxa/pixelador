"""Pruebas de estilo "mini mundo" (como los de Pixel Plays): un lugar pequeño flotando en blanco, lienzo de 360×280,
pocos tonos muy juntos, sombra larga y dura hacia la derecha, borde deshecho en tramado y figuras chiquitas de bandas planas.
La carroza sale de la referencia usada como guía (silueta + manchas de color), con distinto grado de simpleza.
Sale salida/comparacion/pruebas_mini_mundo.png con las variantes lado a lado."""
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
from scipy import ndimage as ndi
W, H = 360, 280
B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
SRC = Image.open('referencias/contra-viento/carroza-sola.webp').convert('RGBA'); SRC = SRC.crop(SRC.getbbox())


def rampa(c, n):
    c = np.array(c, float); fs = np.linspace(.58, 1.14, n); out = []
    for f in fs: out.append(np.clip(c * f + (np.array([34, 8, 60]) * (1 - f) * .6 if f < 1 else np.array([36, 26, -8]) * (f - 1) * 2), 0, 255))
    return np.array(out)


def carroza(ancho, ncol, tonos, desat, mediana, bulto):
    """La referencia como guía: manchas planas de ncol colores, relieve inflado, luz en 'tonos' niveles."""
    w = ancho; h = round(SRC.height * w / SRC.width)
    liso = Image.new('RGB', SRC.size, (60, 50, 90)); liso.paste(SRC, (0, 0), SRC)
    for _ in range(2): liso = liso.filter(ImageFilter.MedianFilter(mediana))
    liso = liso.resize((w, h), Image.BOX)
    alfa = np.array(SRC.split()[3].resize((w, h), Image.BOX)) > 128
    q = liso.quantize(ncol, method=Image.MAXCOVERAGE, kmeans=4, dither=Image.NONE)
    ind = np.array(q); pal = np.array(q.getpalette()[:ncol * 3]).reshape(-1, 3).astype(float)
    gris = pal.mean(1, keepdims=True); pal = gris + (pal - gris) * (1 - desat)          # paleta más callada, como los mini mundos
    for _ in range(2):
        votos = np.stack([ndi.uniform_filter((ind == k).astype(float), 3) for k in range(ncol)]); ind = votos.argmax(0)
    alto = np.sqrt(np.minimum(ndi.distance_transform_edt(alfa), 24)) * 1.5
    for k in range(ncol):
        m = (ind == k) & alfa
        if m.any(): alto += np.sqrt(np.minimum(ndi.distance_transform_edt(m), 7)) * bulto * m
    alto = ndi.gaussian_filter(alto, 1.3); gy, gx = np.gradient(alto)
    n = np.dstack([-gx, -gy, np.ones_like(alto)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    luz = np.array([-.55, -.6, .58]); luz /= np.linalg.norm(luz)
    lam = np.clip((n @ luz - .15) / .75, 0, 1)
    yy, xx = np.mgrid[0:h, 0:w]; niv = lam * (tonos - 1); b = np.floor(niv)
    tono = np.clip(b + ((niv - b) > B[yy % 4, xx % 4] * .8 + .1), 0, tonos - 1).astype(int)
    R = np.array([rampa(c, tonos) for c in pal]); out = R[ind, tono]
    dif = lambda a: np.abs(pal[ind] - pal[a]).sum(2) > 130
    salto = alfa & (dif(np.roll(ind, 1, 0)) | dif(np.roll(ind, 1, 1)))
    out[salto] = R[ind, 0][salto] * .85
    borde = alfa & ~ndi.binary_erosion(alfa); out[borde] = R[ind, 0][borde] * .6   # contorno con el tono oscuro del propio color
    return out.astype(np.uint8), alfa


def mundo(car, alfa, titulo):
    im = np.full((H, W, 3), 254, np.uint8); yy, xx = np.mgrid[0:H, 0:W]
    ch, cw = alfa.shape; cx, cy = (W - cw) // 2 - 14, 34
    # la calle: un trozo de empedrado en rombo, con el borde deshecho
    u = (xx - 180) * .5 + (yy - 172); v = -(xx - 180) * .5 + (yy - 172)
    dentro = (np.abs(u) < 74) & (np.abs(v) < 118); orilla = np.minimum(74 - np.abs(u), 118 - np.abs(v))
    calle = dentro & ((orilla > 7) | (B[yy % 4, xx % 4] < orilla / 7))
    fila = np.floor(u / 5); col = np.floor((v + (fila % 2) * 6) / 12); junta = (u - fila * 5 < 1) | ((v + (fila % 2) * 6) - col * 12 < 1)
    hs = (np.sin(fila * 12.9898 + col * 78.233) * 43758.5453) % 1
    tonoC = np.array([[176, 168, 172], [168, 160, 168], [184, 176, 176]])[(hs * 3).astype(int)]
    im[calle] = np.where(junta[..., None], [150, 142, 156], tonoC)[calle]
    # sombra larga y dura hacia la derecha: la silueta de la carroza tumbada sobre la calle
    som = np.zeros((H, W), bool); ys, xs = np.where(alfa); base = ys.max()
    sx = (xs + cx + (base - ys) * .95).astype(int); sy = (ys + cy + (base - ys) * .62 + (xs - xs.min()) * 0).astype(int)
    ok = (sx >= 0) & (sx < W) & (sy >= 0) & (sy < H); som[sy[ok], sx[ok]] = True
    som = ndi.binary_closing(som, iterations=2) & calle
    im[som] = (im[som] * np.array([.62, .58, .74])).astype(np.uint8)
    # andén y un muro bajo de casa al fondo, en dos tonos
    muro = (v < -100) & (v > -118) & (np.abs(u) < 74) & calle
    im[muro] = [214, 206, 192]
    # la carroza
    reg = im[cy:cy + ch, cx:cx + cw]; reg[alfa] = car[alfa]
    # figuras chiquitas: bandas planas, sin tramado, con silueta oscura
    d = ImageDraw.Draw(Image.fromarray(im)); pim = Image.fromarray(im); d = ImageDraw.Draw(pim)
    gente = [(58, 196, (176, 60, 54), 1), (72, 204, (232, 226, 210), 0), (88, 212, (60, 110, 150), 1), (108, 222, (226, 170, 60), 0),
             (128, 232, (150, 70, 120), 1), (150, 243, (232, 226, 210), 0), (300, 150, (176, 60, 54), 1), (314, 158, (70, 130, 110), 0)]
    for x, y, ropa, somb in gente:
        d.rectangle([x - 3, y - 13, x + 3, y + 1], fill=(40, 32, 46))
        d.rectangle([x - 2, y - 7, x + 2, y - 2], fill=ropa); d.rectangle([x - 2, y - 2, x + 2, y], fill=(52, 60, 96))
        d.rectangle([x - 1, y - 11, x + 1, y - 8], fill=(206, 152, 116))
        if somb: d.rectangle([x - 3, y - 12, x + 3, y - 12], fill=(60, 48, 44)); d.rectangle([x - 1, y - 13, x + 1, y - 13], fill=(60, 48, 44))
        d.rectangle([x - 2, y - 5, x + 2, y - 5], fill=(232, 226, 210))                      # franja de la ruana
        for k in range(1, 13): pim.putpixel((min(W - 1, x + 3 + k), min(H - 1, y + k // 2)), tuple(int(c * .64) for c in pim.getpixel((min(W - 1, x + 3 + k), min(H - 1, y + k // 2)))))
    d.text((6, 4), titulo, fill=(60, 56, 70))
    return pim


VAR = [('A · muy simple: 8 colores, 3 tonos', dict(ancho=200, ncol=8, tonos=3, desat=.28, mediana=13, bulto=1.2)),
       ('B · simple: 14 colores, 4 tonos', dict(ancho=200, ncol=14, tonos=4, desat=.2, mediana=11, bulto=1.6)),
       ('C · medio: 22 colores, 4 tonos', dict(ancho=200, ncol=22, tonos=4, desat=.12, mediana=9, bulto=1.8)),
       ('D · detallado: 30 colores, 5 tonos', dict(ancho=200, ncol=30, tonos=5, desat=.0, mediana=7, bulto=1.9))]
Z = 3; hoja = Image.new('RGB', (W * Z * 2 + 20, H * Z * 2 + 20), (254, 254, 254))
for k, (t, o) in enumerate(VAR):
    c, a = carroza(**o); m = mundo(c, a, t); m.save(f'salida/comparacion/mini_{"ABCD"[k]}.png')
    hoja.paste(m.resize((W * Z, H * Z), Image.NEAREST), ((k % 2) * (W * Z + 20), (k // 2) * (H * Z + 20)))
hoja.save('salida/comparacion/pruebas_mini_mundo.png'); print('listo')
