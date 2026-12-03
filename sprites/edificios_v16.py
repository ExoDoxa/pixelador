"""Edificios con la textura de la ilustración: se endereza la fachada del bloque de vidrio de referencias/contra-viento/escena-grande.webp,
se saca un módulo limpio (remate, un piso de vidrio con baranda, zócalo oscuro con pendón) y con eso se arma una fila de edificios
en la misma vista isométrica. Sale sprites/edificios_v16.png (RGBA, 540×386) y una vista de control."""
from PIL import Image
import numpy as np
W, H, K = 540, 386, .455           # K: de píxeles de la ilustración grande a píxeles de la escena
I = np.array(Image.open('referencias/contra-viento/escena-grande.webp').convert('RGB')).astype(np.float32)
U, V = 190, 440
T = np.zeros((V, U, 3), np.float32)
for u in range(U):
    for v in range(V):
        y = int(round(238 + .444 * u + v))
        if y < I.shape[0]: T[v, u] = I[y, 1018 + u]
remate, piso = T[0:42], T[42:165]              # banda de arriba y un piso de vidrio completo (el de arriba no lo tapa nada)
repisa = T[283:300]                            # la repisa amarilla bajo el último piso
oscuro = T[330:400, 150:172]                   # muro oscuro del zócalo
pendon = T[290:392, 112:152]
losa = remate[8:34, 20:170].reshape(-1, 3).mean(0)


def fachada(pisos, con_pendon, tinte):
    zoc = np.zeros((96, U, 3), np.float32)
    for y in range(96):
        for x in range(U): zoc[y, x] = oscuro[(y * 7 + x * 3) % oscuro.shape[0], (x + y * 5) % oscuro.shape[1]]
    zoc[:, :8] = T[300:396, :8]; zoc[:, -14:] = T[300:396, -14:]            # pilares de los lados
    if con_pendon:
        for x0 in con_pendon:
            p = pendon.copy(); fondo = np.abs(p - p[0, 0]).sum(2) < 40
            zoc[0:96, x0:x0 + 40][~fondo[:96]] = p[:96][~fondo[:96]]
    f = np.concatenate([remate] + [piso] * pisos + [repisa, zoc])
    return np.clip(f * np.array(tinte, np.float32), 0, 255)


# la fila, en coordenadas de la escena: x0 de cada edificio, pisos, pendones y tinte
FILA = [(18, 2, [70], (1.04, .99, .93)), (104, 1, [30, 110], (.95, .98, 1.05)), (190, 2, [], (1, 1, 1)),
        (276, 1, [75], (1.05, 1, .95)), (362, 2, [28, 112], (1, 1, 1))]
lejos = lambda x: 232 + (x - 305) * .41
G = np.zeros((int(H / K) + 2, int(W / K) + 2, 4), np.float32)   # lienzo grande, a escala de la ilustración
for x0, pisos, pend, tinte in FILA:
    f = fachada(pisos, pend, tinte); alto = f.shape[0]
    X0 = x0 / K; base = (lejos(x0) - 10) / K
    # costado derecho, en sombra, con la celosía del andamio
    lado = T[0:alto, 176:190] if alto <= V else np.concatenate([T[0:V, 176:190]] * 2)[:alto]
    for k in range(44):
        for v in range(alto):
            x = int(X0 + U + k); y = int(base + .444 * U - k * .5 - (alto - v))
            if 0 <= x < G.shape[1] and 0 <= y < G.shape[0]: G[y, x, :3] = lado[v, k % 14] * .62; G[y, x, 3] = 255
    for u in range(U):
        for v in range(alto):
            x = int(X0 + u); y = int(base + .444 * u - (alto - v))
            if 0 <= x < G.shape[1] and 0 <= y < G.shape[0]: G[y, x, :3] = f[v, u]; G[y, x, 3] = 255
    # la losa de arriba
    for u in range(U):
        for k in range(30):
            x = int(X0 + u + k); y = int(base + .444 * u - alto - k * .5)
            if 0 <= x < G.shape[1] and 0 <= y < G.shape[0]: G[y, x, :3] = losa * (1.08 if k > 3 else .72) * (1 - .06 * ((u * 7 + k * 13) % 5 == 0)); G[y, x, 3] = 255
big = Image.fromarray(G.astype(np.uint8), 'RGBA')
rgb = Image.new('RGB', big.size, (40, 36, 60)); rgb.paste(big, (0, 0), big)
chico = rgb.resize((W, H), Image.LANCZOS); alfa = big.split()[3].resize((W, H), Image.BOX).point(lambda a: 255 if a > 140 else 0)
out = chico.convert('RGBA'); out.putalpha(alfa); out.save('sprites/edificios_v16.png')
v = Image.new('RGB', (W * 2, H * 2), (254, 254, 254)); v.paste(out.resize((W * 2, H * 2), Image.NEAREST), (0, 0), out.resize((W * 2, H * 2), Image.NEAREST))
v.save('salida/comparacion/edificios_v16.png'); print('edificios listos')
