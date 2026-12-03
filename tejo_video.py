"""Video del tejo para el carrusel: recorta la partida guionada a 4:5, le pone título, los letreros del juego,
el texto final y el sonido (los mismos golpes del juego, sintetizados aquí). También saca un gif corto del primer totazo.
Uso: python tejo_video.py            (lee salida/tejo_guion_mudo.mp4 y salida/tejo_guion_mudo_eventos.json)
Sale: salida/tejo_carrusel.mp4 (1080×1350) y salida/tejo_totazo.gif"""
import json, subprocess, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

R = Path(__file__).resolve().parent; SAL = R / 'salida'; TMP = SAL / '_tejo_capas'; TMP.mkdir(exist_ok=True)
info = json.loads((SAL / 'tejo_guion_mudo_eventos.json').read_text(encoding='utf-8'))
DUR, EV = info['dur'], info['eventos']
W, H, FILA0, Z = 1080, 1350, 15, 3            # recorte: filas 15…465 del arte (360×450), cada píxel ×3
TINTA, ROJO, GRIS = (26, 22, 30), (196, 58, 52), (120, 114, 122)
F = 'C:/Windows/Fonts/'
gorda = lambda t: ImageFont.truetype(F + 'impact.ttf', t)
mono = lambda t, b=False: ImageFont.truetype(F + ('consolab.ttf' if b else 'consola.ttf'), t)


def capa(nombre, pintar):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pintar(ImageDraw.Draw(im)); im.save(TMP / nombre); return str(TMP / nombre)


def titulo(d):
    d.rectangle([72, 96, 72 + 150, 96 + 14], fill=ROJO)
    d.text((66, 112), 'TEJO', font=gorda(250), fill=TINTA)
    d.text((76, 400), 'hecho con la calma\nde quien procrastina', font=mono(34), fill=TINTA, spacing=10)
    d.text((W - 72, 104), 'COLOMBIA\nEN PÍXELES', font=mono(24, True), fill=GRIS, anchor='ra', align='right', spacing=6)


def final(d):
    d.rectangle([W // 2 - 75, 470, W // 2 + 75, 484], fill=ROJO)
    d.text((W // 2, 540), 'Quien tumba el árbol\ndespierta al niño.', font=gorda(84), fill=TINTA, anchor='ma', align='center', spacing=18)
    d.text((W // 2, 790), 'Y el niño nunca trae lluvia.', font=mono(38), fill=TINTA, anchor='ma')
    d.text((W // 2, H - 150), 'TEJO · se puede jugar', font=mono(26, True), fill=GRIS, anchor='ma')


def letrero(texto):
    def p(d):
        f = mono(40, True); w = d.textlength(texto, font=f)
        d.rectangle([W / 2 - w / 2 - 26, 1214, W / 2 + w / 2 + 26, 1290], fill=TINTA)
        d.text((W / 2, 1252), texto, font=f, fill=(250, 248, 240), anchor='mm')
    return p


capas = [(capa('titulo.png', titulo), 0, 2.3)]
estados = [e for e in EV if e['tipo'] == 'estado']
for k, e in enumerate(estados):
    fin = min(e['t'] + 2.1, estados[k + 1]['t'] - .05) if k + 1 < len(estados) else e['t'] + 2.1
    capas.append((capa(f'letrero{k}.png', letrero(e['texto'])), e['t'] + .05, fin))
t_fin = next(e['t'] for e in EV if e.get('kind') == 'fin') + 1.0
capas.append((capa('final.png', final), t_fin, DUR + 1))

# ---- sonido: los mismos golpes del juego
SR = 48000; N = int(DUR * SR); mez = np.zeros(N); rng = np.random.default_rng(7)


def poner(x, t0, g=1.0):
    i = int(t0 * SR); x = x[:max(0, N - i)]; mez[i:i + len(x)] += g * x


def tono(f0, f1, dur, g, forma='sine'):
    t = np.arange(int(dur * SR)) / SR; f = f0 * (f1 / f0) ** (t / dur); fase = 2 * np.pi * np.cumsum(f) / SR
    o = {'sine': np.sin(fase), 'square': np.sign(np.sin(fase)) * .6, 'triangle': 2 / np.pi * np.arcsin(np.sin(fase)), 'sawtooth': (fase / np.pi % 2 - 1) * .6}[forma]
    return o * g * np.exp(-t / dur * 5)


def ruido(dur, corte, g):
    n = int(dur * SR); x = rng.normal(0, 1, n); k = max(1, int(SR / corte / 2)); x = np.convolve(x, np.ones(k) / k, 'same') * np.sqrt(k)
    return x * g * .5 * np.exp(-np.arange(n) / n * 5)


for e in EV:
    if e['tipo'] != 'sonido': continue
    t, k, a = e['t'], e['kind'], e.get('amount', .6)
    if k == 'boom': poner(ruido(1.2, 900, .9), t); poner(tono(90, 34, .7, .7), t)
    elif k == 'thud': poner(tono(120, 50, .12, .4 * a + .1), t); poner(ruido(.08, 600, .25 * a), t)
    elif k == 'clang': poner(tono(1180, 1100, .5, .12, 'triangle'), t); poner(tono(1760, 1700, .35, .06), t)
    elif k == 'board': poner(tono(240, 120, .06, .2, 'triangle'), t)
    elif k == 'whoosh': poner(ruido(.25, 1400, .12), t)
    elif k == 'vidrio': poner(ruido(.35, 7000, .35), t); poner(tono(2600, 1800, .18, .12, 'triangle'), t); poner(tono(3400, 2400, .25, .08), t)
    elif k == 'auch': poner(tono(520, 240, .28, .25, 'square'), t)
    elif k == 'hojas': poner(ruido(.5, 3200, .18), t)
    elif k == 'pajaros':
        poner(ruido(.35, 2400, .1), t)
        for n in range(6): poner(tono(2600 + rng.random() * 1400, 3400 + rng.random() * 900, .06, .07), t + n * .09 + rng.random() * .06)
    elif k == 'ardilla': poner(tono(1800, 2400, .07, .12, 'square'), t); poner(tono(2000, 2600, .07, .12, 'square'), t + .11)
    elif k == 'cruje': poner(ruido(1.1, 500, .5), t); poner(tono(160, 60, 1.1, .3, 'sawtooth'), t)
    elif k == 'susto': poner(tono(300, 620, 1.6, .16), t)
    elif k == 'fin': poner(tono(220, 55, 1.4, .3, 'triangle'), t)
# un fondo muy bajito de tarde (viento) para que no quede seco
viento = np.convolve(rng.normal(0, 1, N), np.ones(400) / 400, 'same') * 1.2 * (.6 + .4 * np.sin(np.arange(N) / SR * .7))
mez += viento * (np.arange(N) / SR < t_fin - 1)
mez = np.tanh(mez * 1.3) * .8
with wave.open(str(SAL / '_tejo_guion.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mez * 32767).astype('<i2').tobytes())

# ---- montaje
ent = ['-i', str(SAL / 'tejo_guion_mudo.mp4'), '-i', str(SAL / '_tejo_guion.wav')]
for c, _, _ in capas: ent += ['-loop', '1', '-t', str(DUR), '-i', c]
fc = [f'[0:v]scale=360:640:flags=neighbor,crop=360:450:0:{FILA0},scale={W}:{H}:flags=neighbor[v0]']
for k, (c, a, b) in enumerate(capas):
    suave = .25 if k in (0, len(capas) - 1) else .08
    fc.append(f"[{k + 2}:v]format=rgba,fade=t=in:st={a:.2f}:d={suave if k else .01}:alpha=1,fade=t=out:st={b - suave:.2f}:d={suave}:alpha=1[c{k}];[v{k}][c{k}]overlay=enable='between(t,{a:.2f},{b:.2f})'[v{k + 1}]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ent, '-filter_complex', ';'.join(fc), '-map', f'[v{len(capas)}]', '-map', '1:a', '-t', str(DUR),
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(SAL / 'tejo_carrusel.mp4')], check=True)
# gif: del apuntado al totazo y la celebración, a la mitad de tamaño
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '0', '-t', '5.2', '-i', str(SAL / 'tejo_carrusel.mp4'), '-filter_complex',
                'fps=15,scale=540:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none', str(SAL / 'tejo_totazo.gif')], check=True)
print('listo', DUR, 's')
