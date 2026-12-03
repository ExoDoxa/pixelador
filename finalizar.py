"""Sonido sintetizado (sanjuanito: bombo, quena, charango, público) + rótulos, y mezcla final.
Uso: python bogota-en-pixeles\\finalizar.py carnaval
Lee salida\\<n>_mudo.mp4 y salida\\<n>_mudo_eventos.json; escribe salida\\<n>.mp4
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent
SAL = RAIZ / "salida"
SR = 48000
rng = np.random.default_rng(3)
nombre = sys.argv[1] if len(sys.argv) > 1 else "carnaval"
info = json.loads((SAL / f"{nombre}_mudo_eventos.json").read_text(encoding="utf-8"))
DUR, BPS = info["dur"], info["bps"]
# ajustes del proyecto: títulos y música ("sanjuanito" por defecto, "ninguna" = solo ambiente de público)
_p, _, _v = nombre.partition("__")
_aj = RAIZ / "tablero" / _p / _v / "ajustes.json" if _v.startswith("v") and _v[1:].isdigit() else RAIZ / "ajustes" / f"{_p}.json"
AJ = json.loads(_aj.read_text(encoding="utf-8")) if _aj.exists() else {}
N = int(DUR * SR)
t = np.arange(N) / SR


def env(n, a, r):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na) if na else 1
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e


def lowpass(x, k):
    return np.convolve(x, np.ones(k) / k, "same")


def poner(dst, x, t0, g=1.0):
    i = int(t0 * SR)
    if i < 0:  # videos muy cortos: lo que empezaría antes del 0 se recorta
        x, i = x[-i:], 0
    if i >= len(dst) or not len(x):
        return
    x = x[: len(dst) - i]
    dst[i:i + len(x)] += g * x


# ---- bombo y maraca: sanjuanito en compás de 2 tiempos (1 s por compás)
ritmo = np.zeros(N)
golpes = [(0, 1.0), (.375, .45), (.5, .85), (.875, .4)]
for bar in np.arange(0, DUR, 1.0):
    for off, g in golpes:
        tt = np.arange(int(.45 * SR)) / SR
        b = np.sin(2 * np.pi * (55 + 70 * np.exp(-tt * 28)) * tt) * np.exp(-tt * 9)
        b += lowpass(rng.normal(0, 1, len(tt)), 8) * np.exp(-tt * 60) * .3
        poner(ritmo, b, bar + off, g)
    for k in range(8):
        tt = np.arange(int(.06 * SR)) / SR
        n = rng.normal(0, 1, len(tt))
        n = n - lowpass(n, 6)
        poner(ritmo, n * np.exp(-tt * 70), bar + k / 8, .12 if k % 2 else .2)

# ---- charango: rasgueos pulsados (Karplus-Strong) en los contratiempos
ACORDES = [[220, 261.6, 329.6], [196, 246.9, 293.7], [261.6, 329.6, 392], [164.8, 207.7, 246.9]]


def cuerda(f, dur):
    n = int(dur * SR)
    p = int(SR / f)
    buf = rng.uniform(-1, 1, p)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = .5 * (buf[i % p] + buf[(i + 1) % p]) * .996
    return out


cache = {}
charango = np.zeros(N)
for bar in range(int(DUR)):
    ac = ACORDES[(bar // 2) % 4]
    for off in (.25, .75):
        for j, f in enumerate(ac):
            key = (f * 2, .5)
            if key not in cache:
                cache[key] = cuerda(f * 2, .5)
            poner(charango, cache[key], bar + off + j * .012, .18)

# ---- quena: pentatónica de La menor, frase de 4 compases
MEL = [("E5", .5), ("G5", .25), ("A5", .25), ("G5", .5), ("E5", .5), ("D5", .5), ("C5", .25), ("D5", .25), ("E5", 1.0),
       ("A4", .5), ("C5", .25), ("D5", .25), ("E5", .5), ("D5", .25), ("C5", .25), ("A4", 1.5)]
FREQ = {"A4": 440, "C5": 523.3, "D5": 587.3, "E5": 659.3, "G5": 784, "A5": 880}
quena = np.zeros(N)


def nota(f, dur):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    vib = 1 + .006 * np.sin(2 * np.pi * 5.2 * tt) * np.clip(tt / .25, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.sin(ph) + .18 * np.sin(2 * ph) + .06 * np.sin(3 * ph)
    soplo = lowpass(rng.normal(0, 1, n), 3) * .12
    return (x + soplo) * env(n, .04, min(.12, dur * .4))


pos = 2.0  # entra a los 2 s
while pos < DUR - 3.0:
    for nm, d in MEL:
        if pos >= DUR - 3.0:
            break
        poner(quena, nota(FREQ[nm], d * .98), pos, .32)
        pos += d
poner(quena, nota(FREQ["A4"], 2.2), DUR - 2.6, .28)  # nota final

# ---- público, talco y espuma
publico = lowpass(rng.normal(0, 1, N), 40) * (.25 + .2 * np.sin(2 * np.pi * .3 * t) ** 2)
sfx = np.zeros(N)
for te, kind, _x in info["eventos"]:
    if kind == "talco":
        n = int(.35 * SR)
        x = rng.normal(0, 1, n)
        x = lowpass(x, 3) * np.exp(-np.arange(n) / SR * 9)
        poner(sfx, x, te, .35)
    else:
        n = int(.7 * SR)
        x = rng.normal(0, 1, n)
        x = (x - lowpass(x, 4)) * env(n, .03, .2)
        poner(sfx, x, te, .1)
    if rng.random() < .3:  # alguien grita
        n = int(.5 * SR)
        tt = np.arange(n) / SR
        f0 = 300 + rng.random() * 250
        poner(sfx, np.sin(2 * np.pi * np.cumsum(f0 * (1 + .25 * tt)) / SR) * env(n, .03, .2) * .5, te + .05, .12)

# ---- forma: la tormenta de talco sube al público y la disolución lo apaga todo
tormenta = np.zeros(N)  # v3: sin tormenta de talco
disol = np.clip((t - (DUR - 1.4)) / 1.4, 0, 1)  # cierre suave
musica = (ritmo * .9 + charango + quena * (1 - disol * .3)) * (1 - disol)
if AJ.get("musica") == "ninguna":
    musica = np.zeros(N)
    publico = publico * 2.2
    for tc in AJ.get("campanas", []):  # campana del ring: parciales metálicos que se apagan lento
        n = int(1.6 * SR); tt = np.arange(n) / SR
        poner(sfx, sum(np.sin(2 * np.pi * f * tt) * a for f, a in [(1180, 1), (2950, .5), (4410, .3)]) * np.exp(-tt * 3), tc, .5)
    for tg in AJ.get("golpes", []):  # golpe seco y el público que se levanta
        n = int(.25 * SR); tt = np.arange(n) / SR
        poner(sfx, (np.sin(2 * np.pi * 70 * tt) + rng.normal(0, .4, n)) * np.exp(-tt * 22), tg, 1.2)
        n = int(2.5 * SR); poner(sfx, lowpass(rng.normal(0, 1, n), 25) * env(n, .15, 1.6), tg + .1, 1.0)
# pista del sintetizador chip (musica/chip.mjs): "musica": "chip:<canción>" en los ajustes, o 4.º argumento
_chip = sys.argv[4] if len(sys.argv) > 4 else (AJ.get("musica") or "")
if _chip.startswith("chip:"):
    _wav = SAL / f"_{nombre}_chip.wav"
    subprocess.run(["node", str(RAIZ / "musica" / "chip.mjs"), _chip[5:], str(_wav), "--dur", str(DUR)], check=True)
    with wave.open(str(_wav)) as w:
        _a = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).mean(1) / 32767
    musica = np.zeros(N); musica[: min(N, len(_a))] = _a[:N] * 1.4
    musica *= 1 - np.clip((t - (DUR - 1.2)) / 1.2, 0, 1)  # se apaga al final
    publico = publico * .55
# pistas de la pestaña Sonido del Taller: si las hay, mandan sobre todo lo de arriba
_pistas = [p for p in AJ.get("pistas") or [] if not p.get("muda")]
if any(p.get("solo") for p in _pistas):
    _pistas = [p for p in _pistas if p.get("solo")]
if AJ.get("pistas"):
    musica, _amb = np.zeros(N), 0.0
    for p in _pistas:
        vol, desde, rec = float(p.get("vol", 1)), float(p.get("desde", 0)), float(p.get("recorte", 0))
        if p["tipo"] == "ambiente":
            _amb += vol
            continue
        if p["tipo"] == "chip":
            _wav = SAL / f"_{nombre}_{p['fuente']}.wav"
            subprocess.run(["node", str(RAIZ / "musica" / "chip.mjs"), p["fuente"], str(_wav), "--dur", str(DUR)], check=True)
            src = _wav
        else:
            src = RAIZ / p["fuente"]
        crudo = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        a = np.frombuffer(crudo, np.float32)[int(rec * SR):]
        if p.get("largo") is not None:
            a = a[: int(float(p["largo"]) * SR)]
        a = a.copy()
        L = len(a) / SR
        if not len(a):
            continue
        tt = np.arange(len(a)) / SR
        ent, sal_ = float(p.get("entra") or 0), float(p.get("sale") or 0)
        g = np.ones(len(a))
        if ent:
            g = np.minimum(g, tt / ent)
        if sal_:
            g = np.minimum(g, (L - tt) / sal_)
        poner(musica, a * np.clip(g, 0, 1) * vol, desde)
    publico, sfx = publico * _amb, sfx * _amb
    disol = np.zeros(N)  # los fundidos ya los decide cada pista
mezcla = musica + publico * (1 + tormenta * 2.5) * (1 - disol) + sfx * (1 - disol)
viento = lowpass(rng.normal(0, 1, N), 60) * .5 * disol * (1 - np.clip((t - 23) / 1, 0, 1))
mezcla = mezcla + viento * 0
mezcla[: int(.3 * SR)] *= np.linspace(0, 1, int(.3 * SR))
mezcla = mezcla / (np.abs(mezcla).max() + 1e-9) * .85
st = np.stack([mezcla, np.roll(mezcla, 240) * .9 + mezcla * .1], 1)  # algo de anchura
aud = SAL / f"_{nombre}.wav"
with wave.open(str(aud), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes())

# ---- rótulos (fuera de las zonas de Instagram)
mono = "C:/Windows/Fonts/consola.ttf"
# (los tamaños de letra se ajustan al ancho del video más abajo)
# el tamaño del video sale de lo que renderizó render.mjs (puede no ser 1080×1920)
dims = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0",
                       str(SAL / f"{nombre}_mudo.mp4")], capture_output=True, text=True).stdout.strip().split(",")
VW, VH = int(dims[0]), int(dims[1])
FUENTES = {}
def fuente(tam, negrita):
    clave = (round(tam), negrita)
    if clave not in FUENTES:
        FUENTES[clave] = ImageFont.truetype("C:/Windows/Fonts/consolab.ttf" if negrita else mono, max(8, round(tam)))
    return FUENTES[clave]
def medir(texto, tam, negrita):
    return fuente(tam, negrita).getlength(texto)

def partir(texto, tam, negrita, ancho):
    """parte un texto en líneas que caben en 'ancho' (por palabras)"""
    lineas, act = [], ""
    for p in str(texto).split():
        prueba = (act + " " + p).strip()
        if act and medir(prueba, tam, negrita) > ancho:
            lineas.append(act); act = p
        else:
            act = prueba
    return lineas + ([act] if act else [])

def rotulos(aj, VW, VH):
    """La misma disposición que dibuja el Taller (rotulos-ui.js). Devuelve (fijos, final).
    Plantillas: arriba (a la izquierda), centrado, titular (gancho grande), ninguno.
    Todo queda entre el 13 % y el 79 % del alto: las zonas que no tapan los botones de Instagram."""
    r = aj.get("rotulos") or {}
    plantilla = r.get("plantilla", "arriba")
    if plantilla == "ninguno":
        return [], []
    base = VW / 1080
    K = base * float(r.get("escala", 1) or 1)
    tinta, gris = ((250, 250, 248), (205, 203, 197)) if r.get("color") == "claro" else ((28, 27, 25), (139, 135, 127))
    centrado = plantilla in ("centrado", "titular")
    m = 64 * base
    ancho = VW - 2 * m
    x = VW / 2 if centrado else m
    ancla = "centro" if centrado else "izq"
    fijos, y = [], VH * .135
    tG, tD = (56 if plantilla == "titular" else 34) * K, 30 * K
    for ln in partir(r.get("gancho", aj.get("titulo", "")), tG, True, ancho):
        fijos.append(dict(texto=ln, x=x, y=y, tam=tG, negrita=True, color=tinta, ancla=ancla)); y += tG * 1.25
    y += tD * .3
    for ln in partir(r.get("dato", aj.get("subtitulo", "")), tD, False, ancho):
        fijos.append(dict(texto=ln, x=x, y=y, tam=tD, negrita=False, color=gris, ancla=ancla)); y += tD * 1.3
    cierre = partir(r.get("cierre", "esto no está dibujado: es código"), tD, False, ancho)
    yc = VH * .77 - (len(cierre) - 1) * tD * 1.3
    for i, ln in enumerate(cierre):
        fijos.append(dict(texto=ln, x=x, y=yc + i * tD * 1.3, tam=tD, negrita=False, color=gris, ancla=ancla))
    fin = r.get("final") or {}
    final, yf = [], VH * .66
    for ln in partir(fin.get("texto", ""), tG, True, ancho):
        final.append(dict(texto=ln, x=VW / 2, y=yf, tam=tG, negrita=True, color=tinta, ancla="centro")); yf += tG * 1.25
    return fijos, final

def pintar(items):
    img = Image.new("RGBA", (VW, VH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for it in items:
        d.text((round(it["x"]), round(it["y"])), it["texto"], font=fuente(it["tam"], it["negrita"]), fill=(*it["color"], 255),
               anchor="ma" if it["ancla"] == "centro" else "la")
    return img

sin = len(sys.argv) > 3 and sys.argv[3] == "sinrotulos"
fijos, final_items = ([], []) if sin else rotulos(AJ, VW, VH)
png, png_fin = SAL / f"_{nombre}_rotulos.png", SAL / f"_{nombre}_final.png"
pintar(fijos).save(png)
pintar(final_items).save(png_fin)
dur_fin = float(((AJ.get("rotulos") or {}).get("final") or {}).get("dur", 2.5)) if final_items else 0

final = SAL / f"{nombre}.mp4"
# la tarjeta final aparece en los últimos segundos (sobre los rótulos fijos)
filtro = "[0:v][1:v]overlay=0:0[a];[a][2:v]overlay=0:0:enable='gte(t,%.3f)'[v]" % max(0, DUR - dur_fin) if dur_fin else "[0:v][1:v]overlay=0:0[v]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(SAL / f"{nombre}_mudo.mp4"), "-i", str(png), "-i", str(png_fin), "-i", str(aud),
                "-filter_complex", filtro, "-map", "[v]", "-map", "3:a",
                "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
                "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                "-movflags", "+faststart", "-shortest", str(final)], check=True)
print("listo:", final)
