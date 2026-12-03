"""Separa sprites/contra-viento.png en tres capas para que la carroza pueda moverse:
fondo (calle y edificio, con lo de atrás de la carroza rellenado), carroza (con los danzantes) y frente (público y valla de adelante).
Sale sprites/cv_fondo.png, cv_carroza.png, cv_frente.png (índice 255 = transparente) y una vista de control."""
from PIL import Image, ImageDraw
import numpy as np
im = Image.open('sprites/contra-viento.png'); W, H = im.size
I = np.array(im); pal = np.array(im.getpalette()[:192]).reshape(64, 3); RGB = pal[I].astype(int)
lum = RGB @ np.array([.3, .55, .15]); sat = (RGB.max(2) - RGB.min(2)) / np.maximum(RGB.max(2), 1)
def poli(pts):
    m = Image.new('1', (W, H)); ImageDraw.Draw(m).polygon(pts, fill=1); return np.array(m, bool)
yy, xx = np.mgrid[0:H, 0:W]
cerca = lambda x: 203 + (x - 85) * .41          # borde de adelante de la calle (cabezas del público)
lejos = lambda x: 232 + (x - 305) * .41         # borde de atrás de la calle
# frente: todo lo que queda por delante de la línea de cabezas
frente = (yy >= cerca(xx) - 1) & (xx <= 372) | poli([(0, 150), (38, 166), (85, 202), (0, 260)])
# en la franja justo encima de las cabezas se asoma el costado azul con greca de la carroza: eso es carroza, no público
R_, G_, B_ = RGB[..., 0], RGB[..., 1], RGB[..., 2]
costado = ((B_ > R_ + 35) & (B_ > G_ + 15)) | ((R_ > 180) & (G_ > 90) & (G_ < 190) & (B_ < 110))
from collections import deque
costado |= (B_ > R_ + 12) & (B_ > G_ + 4) & (RGB.sum(2) < 330)   # azul oscuro del costado
banda = (yy >= cerca(xx) - 6) & (yy < cerca(xx) + 30) & (xx > 52) & (xx < 345)
franja = banda & costado & (yy < cerca(xx) + 5)
q = deque(zip(*np.where(franja)))
while q:   # el costado de la carroza que se asoma entre las cabezas: lo que está pegado, por color, a la franja de arriba
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a_, b_ = y + dy, x + dx
        if 0 <= a_ < H and 0 <= b_ < W and not franja[a_, b_] and banda[a_, b_] and costado[a_, b_]: franja[a_, b_] = True; q.append((a_, b_))
cab = 203 + (xx - 80) * .52                      # línea de arriba de las cabezas del público
naranja = (R_ > 170) & (G_ > 80) & (G_ < 200) & (B_ < 120) | (lum > 150) & (sat > .25)
arriba = (xx > 52) & (xx < 345) & (yy >= cerca(xx) - 6) & ((yy < cab - 1) | (yy < cab + 11) & (costado | naranja) | (yy < cab + 24) & (xx < 112) & naranja & (R_ > 200))
franja |= arriba
frente &= ~franja
# el danzante de adelante no es público
frente[279:338, 332:360] = False
# carroza: contorno amplio; el blanco del cielo se quita solo
contorno = [(52, 200), (52, 150), (60, 100), (100, 72), (125, 52), (160, 38), (180, 2), (312, 0), (300, 36), (318, 34), (337, 45), (339, 62), (327, 80),
            (318, 96), (327, 112), (327, 141), (338, 147), (352, 140), (372, 148), (389, 156), (387, 171), (372, 185), (350, 189), (343, 193), (345, 205),
            (350, 242), (353, 263), (298, 300)]
car = (poli(contorno) | franja) & ~frente
blanco = lum > 236
# el blanco conectado con el borde del contorno no es carroza
from collections import deque
fuera = ~poli(contorno); vis = fuera.copy(); q = deque(zip(*np.where(fuera)))
while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a, b = y + dy, x + dx
        if 0 <= a < H and 0 <= b < W and not vis[a, b] and blanco[a, b] and xx[a, b] < 306: vis[a, b] = True; q.append((a, b))
car &= ~vis
# danzantes: lo que tiene color o es oscuro dentro de su caja
dan = np.zeros((H, W), bool)
for x0, y0, x1, y1 in [(332, 279, 359, 337), (361, 244, 386, 301), (379, 267, 404, 327)]:
    caja = np.zeros((H, W), bool); caja[y0:y1, x0:x1] = True
    dan |= caja & ((sat > .34) | (lum < 62)) & ~frente
for _ in range(1):  # engordar un píxel
    d = dan.copy(); d[1:] |= dan[:-1]; d[:-1] |= dan[1:]; d[:, 1:] |= dan[:, :-1]; d[:, :-1] |= dan[:, 1:]; dan = d & ~frente
movil = car | dan
# fondo: rellenar lo que tapaban la carroza y los danzantes
F = I.copy(); hueco = movil.copy()
BLANCO = I[0, 0]
rng = np.random.default_rng(4)
for y, x in zip(*np.where(hueco)):
    if x >= 306 and y < lejos(x) + 30 and not (y > lejos(x) and x < 330):   # edificio: copiar de otro piso o de más allá en la fachada
        for dx, dy in ((0, -36), (0, 36), (36, 18), (0, -72), (36, -18), (72, 36), (0, 72), (72, 0)):
            a, b = y + dy, x + dx
            if 0 <= a < H and 0 <= b < W and not hueco[a, b] and b >= 306 and not frente[a, b]: F[y, x] = I[a, b]; break
        else: F[y, x] = I[min(H - 1, y + 40), min(W - 1, x + 60)]
    elif lejos(x) + (rng.random() * 3) < y:   # calle: copiar adoquín de más adelante en la misma calle
        for n in range(1, 30):
            a, b = int(y + n * 9), int(x + n * 22)
            if a < H and b < W and not hueco[a, b] and not frente[a, b] and lum[a, b] < 215 and sat[a, b] < .3 and a < cerca(b) - 2 and a > lejos(b) + 4 and b < 440: F[y, x] = I[a, b]; break
        else: F[y, x] = I[300, 420]
    else: F[y, x] = BLANCO
C = np.where(movil, I, 255).astype(np.uint8); FR = np.where(frente, I, 255).astype(np.uint8)
def guardar(a, n):
    p = Image.fromarray(a, 'P'); p.putpalette(list(pal.flatten()) + [255, 0, 255] * 192); p.save(n)
guardar(F, 'sprites/cv_fondo.png'); guardar(C, 'sprites/cv_carroza.png'); guardar(FR, 'sprites/cv_frente.png')
# control: fondo | carroza sobre gris | frente
v = Image.new('RGB', (W * 2, H * 2), (255, 255, 255))
v.paste(Image.fromarray(pal[F].astype(np.uint8)), (0, 0))
v.paste(Image.fromarray(np.where(movil[..., None], RGB, 120).astype(np.uint8)), (W, 0))
v.paste(Image.fromarray(np.where(frente[..., None], RGB, 120).astype(np.uint8)), (0, H))
# fondo + carroza corrida + frente
comp = pal[F].astype(np.uint8).copy(); dx, dy = 60, 25
sh = np.zeros_like(movil); sh[dy:, dx:] = movil[:-dy, :-dx]; src = np.zeros_like(RGB); src[dy:, dx:] = RGB[:-dy, :-dx]
comp[sh] = src[sh]; comp[frente] = RGB[frente]
v.paste(Image.fromarray(comp.astype(np.uint8)), (W, H)); v.save('salida/comparacion/cv_capas.png')
