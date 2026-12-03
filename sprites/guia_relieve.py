"""Prototipo: la referencia como GUÍA, no como imagen final.
De la ilustración solo se toman la silueta y las manchas de color (aplanadas a pocos colores). El volumen se inventa aquí:
cada mancha se "infla" como un relieve, y la luz se resuelve como en el motor: rampa de 5 tonos por color, tramado Bayer
en los cambios de tono y contorno oscuro. Sale salida/comparacion/guia_relieve.png (referencia | plano | con relieve).
Uso: python sprites/guia_relieve.py [colores=18] [ancho=300]"""
from PIL import Image, ImageFilter
import numpy as np, sys
from scipy import ndimage as ndi
NCOL = int(sys.argv[1]) if len(sys.argv) > 1 else 18
ANCHO = int(sys.argv[2]) if len(sys.argv) > 2 else 300
src = Image.open('referencias/contra-viento/carroza-sola.webp').convert('RGBA')
caja = src.getbbox(); src = src.crop(caja)
w = ANCHO; h = round(src.height * w / src.width)
# 1. aplanar: quitar la textura pintada y quedarse con manchas de pocos colores
liso = Image.new('RGB', src.size, (60, 50, 90)); liso.paste(src, (0, 0), src)
liso = liso.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.MedianFilter(9)).resize((w, h), Image.BOX)
alfa = np.array(src.split()[3].resize((w, h), Image.BOX)) > 128
q = liso.quantize(NCOL, method=Image.MAXCOVERAGE, kmeans=4, dither=Image.NONE)
ind = np.array(q); pal = np.array(q.getpalette()[:NCOL * 3]).reshape(-1, 3).astype(float)
for _ in range(2):   # limpiar motas: cada píxel toma el color más común de su vecindad
    votos = np.stack([ndi.uniform_filter((ind == k).astype(float), 3) for k in range(NCOL)]); ind = votos.argmax(0)
# 2. relieve: la figura entera se abomba, y cada mancha de color se abomba un poco por su cuenta
d_fig = ndi.distance_transform_edt(alfa)
alto = np.sqrt(np.minimum(d_fig, 30)) * 1.6
for k in range(NCOL):
    m = (ind == k) & alfa
    if m.any(): alto += np.sqrt(np.minimum(ndi.distance_transform_edt(m), 9)) * 1.9 * m
alto = ndi.gaussian_filter(alto, 1.6)
gy, gx = np.gradient(alto)
n = np.dstack([-gx, -gy, np.ones_like(alto) * 1.1]); n /= np.linalg.norm(n, axis=2, keepdims=True)
luz = np.array([-.55, -.6, .58]); luz /= np.linalg.norm(luz)
lam = np.clip((n @ luz - .2) / .7, 0, 1)
# 3. como el motor: rampa de 5 tonos (sombras hacia violeta, luces hacia amarillo) y tramado Bayer solo en la transición
B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
yy, xx = np.mgrid[0:h, 0:w]
nivel = 1 + lam * 3; base = np.floor(nivel); tono = np.clip(base + ((nivel - base) > B[yy % 4, xx % 4] * .9 + .05), 0, 4).astype(int)


def rampa(c):
    c = np.array(c, float); out = []
    for k, f in enumerate([.5, .66, .82, 1., 1.16]):
        t = c * f + (np.array([40, 10, 70]) * (1 - f) * .5 if f < 1 else np.array([40, 30, -10]) * (f - 1))
        out.append(np.clip(t, 0, 255))
    return np.array(out)


R = np.array([rampa(c) for c in pal])
plano = pal[ind].astype(np.uint8)
con = R[ind, tono].astype(np.uint8)
# contorno: borde de la figura y saltos entre manchas de color distinto
borde = alfa & ~ndi.binary_erosion(alfa)
dif = lambda a: np.abs(pal[ind] - pal[a]).sum(2) > 150
salto = alfa & (dif(np.roll(ind, 1, 0)) | dif(np.roll(ind, 1, 1))) & (pal[ind].sum(2) < 380)
con[salto] = R[ind, 0][salto].astype(np.uint8); con[borde] = (34, 26, 40)
blanco = np.array([254, 254, 254], np.uint8)
plano[~alfa] = blanco; con[~alfa] = blanco
ref = Image.new('RGB', src.size, (254, 254, 254)); ref.paste(src, (0, 0), src); ref = ref.resize((w, h), Image.LANCZOS)
Z = 3; v = Image.new('RGB', (w * Z * 3 + 40, h * Z), (254, 254, 254))
for k, im in enumerate((ref, Image.fromarray(plano), Image.fromarray(con))): v.paste(im.resize((w * Z, h * Z), Image.NEAREST), (k * (w * Z + 20), 0))
v.save('salida/comparacion/guia_relieve.png'); Image.fromarray(con).save('salida/comparacion/guia_relieve_sola.png'); print(w, h, 'listo')
