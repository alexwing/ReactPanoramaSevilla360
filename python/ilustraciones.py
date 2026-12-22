# -*- coding: utf-8 -*-
"""Ilustraciones de «Acerca de» (public/info/) e imagen para compartir (public/compartir-1866-hoy.jpg).

    python python/ilustraciones.py [compartir]

Recorta las panorámicas de la web en perspectiva. Dos piezas no se regeneran si falta su origen: la orilla antes de rehacerla
(ANTES, copia de 360photo.jpg anterior) y la guía 3D de la vista de hoy (GUIA, del museo interactivo).
"""
import json
import math
import os
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from teselas import EC, HF, PUB, RAIZ, VF, carga, lee

SAL = PUB / 'info'
GUIA = Path('E:/projects/Sevilla_museo_interactivo/.tmp/ciudad/foto/guia_a3.png')
ANTES = Path(os.environ.get('ORILLA_ANTES', 'antes/360photo.jpg'))
memo = {}


def imagen(n):
    if n not in memo:
        im = lee(ANTES) if n == 'antes' else carga(n)[0]
        memo[n] = cv2.resize(im, (10000, 5000), interpolation=cv2.INTER_AREA) if im.shape[1] > 10000 else im
    return memo[n]


def vista(n, az, el, hf, w, h):
    """Vista en perspectiva de la panorámica n: centro (az, el) y campo horizontal hf, en grados."""
    im = imagen(n)
    H, W = im.shape[:2]
    a, b, f, e = w * 2, h * 2, w / math.tan(math.radians(hf / 2)), math.radians(el)
    x, y = np.meshgrid(np.arange(a) + 0.5 - w, h - np.arange(b) - 0.5)
    up, fw = y * math.cos(e) + f * math.sin(e), f * math.cos(e) - y * math.sin(e)
    A, E = np.degrees(np.arctan2(x, fw)) + az, np.degrees(np.arctan2(up, np.hypot(x, fw)))
    o = cv2.remap(im, ((A / HF + 0.5) * W - 0.5).astype(np.float32), ((0.5 - (E - EC) / VF) * H - 0.5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)


def guarda(n, im, q=80):
    SAL.mkdir(exist_ok=True)
    cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tofile(SAL / f'{n}.webp')


def mapa():
    m = json.loads((RAIZ / 'src/ui/radarMap.json').read_text(encoding='utf-8'))
    punto = lambda az, r: (r * math.sin(math.radians(az)), -r * math.cos(math.radians(az)))
    (x0, y0), (x1, y1) = punto(54.43 - HF / 2, 2200), punto(54.43 + HF / 2, 2200)
    hitos = [('Puente de Triana', -262, -322, -1), ('Maestranza', *m['places']['hotspot_6'], 0), ('Giralda', 647, -330, 0), ('Torre del Oro', *m['places']['hotspot_17'], 0)]
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-380 -560 1220 720" font-family="Georgia,serif" font-size="36" font-style="italic">',
         '<path fill="#26323a" d="M-400-600H900V200H-400z"/>', f'<path fill="#2c4038" fill-rule="evenodd" d="{m["park"]}"/>', f'<path fill="#0f1b24" fill-rule="evenodd" d="{m["water"]}"/>',
         f'<g fill="none" stroke="#3d4c56" stroke-linejoin="round"><path stroke-width="7" d="{m["minor"]}"/><path stroke-width="18" d="{m["major"]}"/></g>',
         f'<path fill="#93a1a9" fill-rule="evenodd" d="{m["landmarks"]}"/>',
         f'<path fill="#e5a823" fill-opacity=".11" stroke="#e5a823" stroke-width="3" d="M0 0L{x0:.0f} {y0:.0f}A2200 2200 0 1 1 {x1:.0f} {y1:.0f}Z"/>']
    for n, x, y, _ in hitos:
        s.append(f'<path stroke="#fff" stroke-width="3" stroke-dasharray="10 8" d="M0 0L{x} {y}"/><circle cx="{x}" cy="{y}" r="10" fill="#e5a823" stroke="#14202a" stroke-width="3"/>')
    for n, x, y, _ in hitos:
        s.append(f'<text x="{x + 20}" y="{y - 14}" fill="#fff" stroke="#14202a" stroke-width="7" paint-order="stroke">{n}</text>')
    s.append('<circle r="15" fill="#fff" stroke="#14202a" stroke-width="5"/><text x="-22" y="46" text-anchor="end" fill="#fff" stroke="#14202a" stroke-width="7" paint-order="stroke">J. Laurent</text></svg>')
    (SAL / 'mapa.svg').write_text(''.join(s), encoding='utf-8')


def compartir():
    """1200 × 630: a la izquierda hacia 1866 y a la derecha hoy, con la línea del comparador."""
    w, h, x = 1200, 630, 600
    a, b = vista('color', 37, -7, 66, w, h), vista('hoy', 37, -7, 66, w, h)
    im = Image.fromarray(cv2.cvtColor(np.hstack([a[:, :x], b[:, x:]]), cv2.COLOR_BGR2RGB)).convert('RGBA')
    capa = Image.new('RGBA', (w * 2, h * 2))
    d = ImageDraw.Draw(capa)
    f = ImageFont.truetype('georgia.ttf', 100)
    for t, px, ancla in (('Hacia 1866', x * 2 - 70, 'rs'), ('Hoy', x * 2 + 70, 'ls')):
        c = d.textbbox((px, 190), t, font=f, anchor=ancla)
        d.rounded_rectangle((c[0] - 34, 88, c[2] + 34, 222), 16, fill=(20, 32, 42, 190))
        d.text((px, 190), t, font=f, anchor=ancla, fill='white')
    d.rectangle((x * 2 - 4, 0, x * 2 + 3, h * 2), fill='white')
    cy = 660
    d.ellipse((x * 2 - 62, cy - 62, x * 2 + 62, cy + 62), fill='#e5a823', outline='white', width=7)
    for k in (-1, 1):
        d.line([(x * 2 + k * 16, cy - 20), (x * 2 + k * 36, cy), (x * 2 + k * 16, cy + 20)], fill='#1d1503', width=9, joint='curve')
    im.alpha_composite(capa.resize((w, h), Image.LANCZOS))
    im.convert('RGB').save(PUB / 'compartir-1866-hoy.jpg', quality=88, optimize=True)


def todo():
    o = lee(PUB / '360photoOriginal.jpg')
    H, W = o.shape[:2]
    placas = o[int(H * 0.463):int(H * 0.684), int(W * 0.415):int(W * 0.855)]
    guarda('placas', cv2.resize(placas, (1400, round(1400 * placas.shape[0] / placas.shape[1])), interpolation=cv2.INTER_AREA))
    guarda('color-antes', vista('bn', 8, -1.5, 30, 1200, 640))
    guarda('color-despues', vista('color', 8, -1.5, 30, 1200, 640))
    guarda('pista', vista('bn', -81, -6.6, 17, 1200, 640))
    for n in ('1860_01', '1860_02'):
        im = lee(PUB / f'images/{n}.jpg')
        guarda(n, cv2.resize(im, (1000, round(1000 * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA))
    if ANTES.exists():
        guarda('orilla-antes', vista('antes', 18, -13, 88, 1200, 640))
        guarda('orilla-despues', vista('color', 18, -13, 88, 1200, 640))
    if GUIA.exists():
        g = lee(GUIA)[..., :3]
        guarda('hoy-antes', cv2.resize(g, (1200, 670), interpolation=cv2.INTER_AREA)[15:655])
        guarda('hoy-despues', vista('hoy', 16, -3, 40, 1200, 670)[15:655])
    mapa()


if __name__ == '__main__':
    compartir()
    if 'compartir' not in sys.argv[1:]:
        todo()
