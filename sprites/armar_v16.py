"""Mete las capas sprites/cw_*.png y su paleta en sprites/v15_plantilla.js → <dir>/escena.js, y deja los ajustes."""
from PIL import Image
import base64, json, sys
D = sys.argv[1]
capas = {n: Image.open(f'sprites/cw_{n}.png') for n in ('carroza', 'frente', 'derecha', 'danza')}
W, H = capas['carroza'].size
pal = capas['carroza'].getpalette()[:600]; pal = [pal[i:i + 3] for i in range(0, 600, 3)]
js = open('sprites/v16_plantilla.js', encoding='utf8').read()
js = js.replace('__W__', str(W)).replace('__H__', str(H)).replace('__PAL__', json.dumps(pal))
for n, im in capas.items(): js = js.replace(f'__{n.upper()}__', base64.b64encode(im.tobytes()).decode())
ed = Image.open('sprites/edificios_v16.png'); import numpy as np
q = ed.convert('RGB').quantize(120, method=Image.MEDIANCUT, dither=Image.NONE); ind = np.where(np.array(ed)[..., 3] > 128, np.array(q), 255).astype(np.uint8)
ep = q.getpalette()[:360]; js = js.replace('__EDIFPAL__', json.dumps([ep[i:i + 3] for i in range(0, 360, 3)])).replace('__EDIF__', base64.b64encode(ind.tobytes()).decode())
open(f'{D}/escena.js', 'w', encoding='utf8').write(js)
fa = f'{D}/ajustes.json'; a = json.load(open(fa, encoding='utf8'))
a.update(w=540, h=675, s=10, originY=0, escalaSalida=2, dur=14)
json.dump(a, open(fa, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
print('escena lista en', D)
