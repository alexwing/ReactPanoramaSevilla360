# -*- coding: utf-8 -*-
"""Prepara las dos panorámicas para comparar/index.html. Repetir tras cada `montar` del museo:  python preparar.py [--solo-hoy]
Van como texto dentro de un .js para que la página se abra con doble clic (desde file:// el navegador no deja usar imágenes sueltas en WebGL)."""
import base64
import sys
import time
from pathlib import Path

import cv2
import numpy as np

AQUI = Path(__file__).resolve().parent
HOY = Path(r'E:\projects\Sevilla_museo_interactivo\public\atarazanas\pano_actual.webp')
ANTES = AQUI.parent / 'public' / '360photo.jpg'


def guarda(nombre, trozos, **extra):
    urls = ['"data:image/%s;base64,%s"' % (t, base64.b64encode(b).decode()) for t, b in trozos]
    txt = 'window.PANO=window.PANO||{};PANO.%s={fecha:"%s",img:[%s]};' % (nombre, extra['fecha'], ','.join(urls))
    (AQUI / 'datos' / f'{nombre}.js').write_text(txt, encoding='ascii')
    print(nombre, round(len(txt) / 1e6, 1), 'MB')


guarda('hoy', [('webp', HOY.read_bytes())], fecha=time.strftime('%d/%m/%Y %H:%M', time.localtime(HOY.stat().st_mtime)))
if '--solo-hoy' not in sys.argv:
    im = cv2.imdecode(np.fromfile(ANTES, np.uint8), cv2.IMREAD_COLOR)
    im = cv2.resize(im, (12288, 6144), interpolation=cv2.INTER_AREA)
    guarda('antes', [('jpeg', cv2.imencode('.jpg', im[:, a:a + 6144], [cv2.IMWRITE_JPEG_QUALITY, 88])[1].tobytes()) for a in (0, 6144)], fecha='')
