"""v15: la carroza sola (referencias/contra-viento/carroza-sola.webp) pasa a sprite limpio, y de la ilustración vieja solo se
conservan el público de adelante, el de la derecha y los danzantes. Todo queda con una paleta común en sprites/cw_*.png (255 = transparente)."""
from PIL import Image, ImageDraw
import numpy as np
from collections import deque
W, H = 540, 386
orig = Image.open('referencias/contra-viento/carroza-sola.webp').convert('RGBA')   # ya trae fondo transparente
w0, h0 = orig.size
src = Image.new('RGB', orig.size, (40, 30, 90)); src.paste(orig, (0, 0), orig)
fuera = np.array(orig)[..., 3] < 128
K = .3; nw, nh = round(w0 * K), round(h0 * K)
rgb = src.resize((nw, nh), Image.LANCZOS)
alfa = Image.fromarray((~fuera * 255).astype(np.uint8)).resize((nw, nh), Image.BOX)
OX, OY = -12, -5   # así cabeza, manos y caras caen donde estaban en la ilustración vieja
car = Image.new('RGB', (W, H), (255, 255, 255)); car.paste(rgb, (OX, OY))
am = Image.new('L', (W, H), 0); am.paste(alfa, (OX, OY)); carM = np.array(am) > 140

vieja = Image.open('sprites/contra-viento.png'); palV = np.array(vieja.getpalette()[:192]).reshape(64, 3)
def capaVieja(n):
    I = np.array(Image.open(f'sprites/cv_{n}.png')); return palV[np.minimum(I, 63)].astype(np.uint8), I != 255
frRGB, frM = capaVieja('frente'); frM[:, 350:] = False; frM &= frRGB.min(2) < 236   # el blanco del papel no tapa
IV = np.array(vieja); VRGB = palV[IV].astype(np.uint8)
def poli(pts):
    m = Image.new('1', (W, H)); ImageDraw.Draw(m).polygon(pts, fill=1); return np.array(m, bool)
lum = VRGB.astype(int) @ np.array([.3, .55, .15]); sat = (VRGB.max(2).astype(int) - VRGB.min(2)) / np.maximum(VRGB.max(2), 1)
# público de la derecha con su valla: se queda con la gente y la valla, no con el piso
derM = poli([(432, 258), (540, 312), (540, 372), (500, 362), (432, 318)]) & (lum < 250)
caM, _ = None, None
carV, carVM = capaVieja('carroza')
danM = np.zeros((H, W), bool)
for x0, y0, x1, y1 in [(332, 279, 359, 337), (361, 244, 386, 301), (379, 267, 404, 327)]: danM[y0:y1, x0:x1] = carVM[y0:y1, x0:x1]

# paleta común
atlas = np.concatenate([np.array(car)[carM], frRGB[frM], VRGB[derM], VRGB[danM]])
n = len(atlas); lado = int(np.ceil(np.sqrt(n))); buf = np.zeros((lado * lado, 3), np.uint8); buf[:n] = atlas; buf[n:] = atlas[:lado * lado - n]
q8 = Image.fromarray(buf.reshape(lado, lado, 3)).quantize(200, method=Image.MEDIANCUT, dither=Image.NONE)
pal = q8.getpalette()[:600]; palI = Image.new('P', (1, 1)); palI.putpalette(pal + [0] * (768 - len(pal)))
def guardar(rgbA, m, nombre):
    ind = np.array(Image.fromarray(rgbA).quantize(palette=palI, dither=Image.NONE)); ind = np.where(m, ind, 255).astype(np.uint8)
    p = Image.fromarray(ind, 'P'); p.putpalette(pal + [0] * (765 - len(pal)) + [255, 0, 255]); p.save(f'sprites/cw_{nombre}.png'); return ind
guardar(np.array(car), carM, 'carroza'); guardar(frRGB, frM, 'frente'); guardar(VRGB, derM, 'derecha'); guardar(VRGB, danM, 'danza')
v = Image.new('RGB', (W * 2, H * 2), (120, 120, 120))
for k, nn in enumerate(('carroza', 'frente', 'derecha', 'danza')):
    im = Image.open(f'sprites/cw_{nn}.png').convert('RGB'); v.paste(im, ((k % 2) * W, (k // 2) * H))
v.save('salida/comparacion/cw_capas.png'); print('listo', nw, nh)
