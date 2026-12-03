from PIL import Image
import base64, json, sys
D = sys.argv[1]
capas = {n: Image.open(f'sprites/cv_{n}.png') for n in ('fondo', 'carroza', 'frente')}
W, H = capas['fondo'].size
pal = capas['fondo'].getpalette()[:192]; pal = [pal[i:i + 3] for i in range(0, 192, 3)]
js = open(sys.argv[2] if len(sys.argv) > 2 else 'sprites/v13_plantilla.js', encoding='utf8').read()
js = js.replace('__W__', str(W)).replace('__H__', str(H)).replace('__PAL__', json.dumps(pal))
for n, im in capas.items(): js = js.replace(f'__{n.upper()}__', base64.b64encode(im.tobytes()).decode())
open(f'{D}/escena.js', 'w', encoding='utf8').write(js)
fa = f'{D}/ajustes.json'; a = json.load(open(fa, encoding='utf8'))
a.update(w=540, h=675, s=10, originY=0, escalaSalida=2, dur=14)
a['rotulos'].update(gancho='El bebé del balcón empezó la guerra de carioca', dato='Carnaval de Negros y Blancos · Pasto', cierre='pixel art animado con código', final={'texto': '', 'dur': 2.5})
for p in a.get('pistas', []):
    if p.get('largo'): p['largo'] = 13
json.dump(a, open(fa, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
