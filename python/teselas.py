# -*- coding: utf-8 -*-
"""
Teselas de Pannellum de las cuatro vistas con el encuadre calibrado y común a todas: 191,0° × 95,5°, centro 7,69° sobre el horizonte.

  python python/teselas.py [color] [bn] [original] [hoy]      (sin nombres, las cuatro)

Salida: public/360photo-v2/<vista>/, src/panoramas.json (tamaños y versión de cada vista) y src/images/tira-<color|hoy>.webp. Solo necesita numpy y OpenCV.
La vista «hoy» sale de repaso/hoy_2x.webp (el pano_actual.webp del museo interactivo ya retocado por repaso_hoy.py, con el cielo transparente): se le pone el cielo de la foto coloreada.
La «original» (positivos sin montar) va algo desplazada respecto a las otras dos: se endereza con un polinomio suave para que coincidan.
"""
import hashlib
import json
import math
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
PUB = RAIZ / 'public'
SAL = PUB / '360photo-v2'
HOY = RAIZ / 'python' / 'repaso' / 'hoy_2x.webp'
HF, VF, EC = 191.0, 95.5, 7.69
T, CALIDAD = 512, 78
CUBO = {'color': 11456, 'bn': 11456, 'original': 11456, 'hoy': 7424}


def lee(p):
    return cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_UNCHANGED)


def dir_cara(c, x, y):
    """Dirección (derecha, arriba, delante) del punto x,y ∈ [-1,1] (y hacia abajo) de cada cara."""
    u = np.ones_like(x)
    return {'f': (x, -y, u), 'b': (-x, -y, -u), 'r': (u, -y, -x), 'l': (-u, -y, x), 'u': (x, u, y), 'd': (x, -u, -y)}[c]


def mapa(c, n, x0, y0, x1, y1, W, H, hf, vf, ec):
    x, y = np.meshgrid((np.arange(x0, x1) + 0.5) / n * 2 - 1, (np.arange(y0, y1) + 0.5) / n * 2 - 1)
    X, Y, Z = dir_cara(c, x, y)
    az, el = np.degrees(np.arctan2(X, Z)), np.degrees(np.arctan2(Y, np.hypot(X, Z)))
    return ((az / hf + 0.5) * W - 0.5).astype(np.float32), ((0.5 - (el - ec) / vf) * H - 0.5).astype(np.float32)


def enderezo(orig, bn):
    """Polinomio (dx, dy) que lleva la original sobre la de blanco y negro; las dos, en gris."""
    k = 4
    a, b = [cv2.resize(cv2.cvtColor(q, cv2.COLOR_BGR2GRAY), None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA).astype(np.float32) for q in (bn, orig)]
    a, b = cv2.Laplacian(a, 5), cv2.Laplacian(b, 5)
    H, W = a.shape
    w = 256
    v = cv2.createHanningWindow((w, w), 5)
    P = []
    for x in range(0, W - w, 80):
        for y in range(int(H * 0.52), int(H * 0.62), 50):
            (dx, dy), r = cv2.phaseCorrelate(a[y:y + w, x:x + w], b[y:y + w, x:x + w], v)
            if r > 0.12:
                P.append(((x + w / 2) / W, (y + w / 2) / H, dx / W, dy / H))
    P = np.array(P)
    base = lambda x, y: np.stack([x ** i * (y - 0.57) ** j for j in range(2) for i in range(6)], -1)
    B, ok = base(P[:, 0], P[:, 1]), np.ones(len(P), bool)
    for _ in range(8):
        C = np.linalg.lstsq(B[ok], P[ok, 2:], rcond=None)[0]
        e = np.hypot(*((B @ C - P[:, 2:]) * (W * k, H * k)).T)
        ok = e < max(3 * np.median(e[ok]), 4)
    print(f'  original: {ok.sum()} de {len(P)} puntos, error mediano {np.median(e[ok]):.1f} px de 20000')
    return lambda x, y: base(np.clip(x, 0, 1), np.clip(y, 0.46, 0.69)) @ C


def cielo(W, H):
    """Cielo de la foto coloreada sin nada de lo que asoma sobre el horizonte."""
    im = cv2.resize(lee(PUB / '360photo.jpg'), (1536, 768), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    hz = int((0.5 + EC / VF) * 768)
    fila = np.median(lab[hz - 95:hz - 75], (0, 1))
    m = np.zeros((768, 1536), np.uint8)
    d = np.abs(lab - fila).max(2)
    m[hz - 110:hz - 3][d[hz - 110:hz - 3] > 16] = 255                       # torres y mástiles
    det = cv2.morphologyEx(cv2.absdiff(im, cv2.medianBlur(im, 15)).max(2), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    m[hz - 110:hz - 3][det[hz - 110:hz - 3] > 14] = 255
    m = cv2.dilate(m, np.ones((7, 7), np.uint8))
    m[hz - 12:] = 255
    im = cv2.inpaint(im[:hz + 40], m[:hz + 40], 5, cv2.INPAINT_TELEA)
    suave = cv2.GaussianBlur(im, (0, 0), 14)
    k = np.clip((np.arange(hz + 40) - (hz - 125)) / 40, 0, 1)[:, None, None]
    im = (im * (1 - k) + suave * k).astype(np.uint8)
    im = np.vstack([im, np.repeat(im[-1:], 768 - len(im), 0)])
    return cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC)


def carga(n):
    if n == 'hoy':
        im = lee(HOY).astype(np.float32)
        a = im[..., 3:] / 255
        return (im[..., :3] * a + cielo(im.shape[1], im.shape[0]) * (1 - a)).clip(0, 255).astype(np.uint8), None
    im = lee(PUB / {'color': '360photo.jpg', 'bn': '360photoBN.jpg', 'original': '360photoOriginal.jpg'}[n])
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    return im, enderezo(im, lee(PUB / '360photoBN.jpg')) if n == 'original' else None


def tira(n, im):
    """Franja del horizonte (−11° a 11°) para la tira de orientación del visor."""
    H = im.shape[0]
    a, b = [int((0.5 - (e - EC) / VF) * H) for e in (11, -11)]
    im = cv2.resize(im[a:b], (1910, 220), interpolation=cv2.INTER_AREA)
    cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 72])[1].tofile(RAIZ / 'src' / 'images' / f'tira-{n}.webp')


def genera(n):
    im, corr = carga(n)
    H, W = im.shape[:2]
    if n in ('color', 'hoy'):
        tira(n, im)
    cubo = CUBO[n]
    niveles = math.ceil(math.log2(cubo / T)) + 1
    tmp = SAL / f'{n}.nuevo'
    if tmp.exists():
        shutil.rmtree(tmp)
    for d in [str(i + 1) for i in range(niveles)] + ['fallback']:
        (tmp / d).mkdir(parents=True)
    total, h = 0, hashlib.md5()

    def pon(p, q):
        b = cv2.imencode('.jpg', q, [cv2.IMWRITE_JPEG_QUALITY, CALIDAD])[1].tobytes()
        p.write_bytes(b); h.update(b)
        return len(b)

    for c in 'fudlr':                                                       # detrás (b) no hay foto
        cara = np.zeros((cubo, cubo, 3), np.uint8)
        for y in range(0, cubo, 1432):
            for x in range(0, cubo, 1432):
                x1, y1 = min(x + 1432, cubo), min(y + 1432, cubo)
                mx, my = mapa(c, cubo, x, y, x1, y1, W, H, HF, VF, EC)
                if mx.max() < 0 or my.max() < 0 or mx.min() > W or my.min() > H:
                    continue
                if corr:
                    s = np.s_[::16, ::16]                                   # la corrección es suave: se calcula en una rejilla
                    g = corr(mx[s] / W, my[s] / H).astype(np.float32)
                    g = cv2.resize(g, (mx.shape[1], mx.shape[0]), interpolation=cv2.INTER_LINEAR)
                    mx, my = mx + g[..., 0] * W, my + g[..., 1] * H
                cara[y:y1, x:x1] = cv2.remap(im, mx, my, cv2.INTER_LANCZOS4, borderValue=0)
        fb = cv2.resize(cara, (1024, 1024), interpolation=cv2.INTER_AREA)
        pon(tmp / 'fallback' / f'{c}.jpg', fb)
        lado = cubo
        for niv in range(niveles, 0, -1):
            if niv < niveles:
                cara = cv2.resize(cara, (lado, lado), interpolation=cv2.INTER_AREA)
            for i in range(math.ceil(lado / T)):
                for j in range(math.ceil(lado / T)):
                    q = cara[i * T:(i + 1) * T, j * T:(j + 1) * T]
                    if q.any():
                        total += pon(tmp / str(niv) / f'{c}{i}_{j}.jpg', q)
            lado //= 2
    fin = SAL / n
    if fin.exists():
        shutil.rmtree(fin)
    shutil.move(tmp, fin)                                                   # copia si no deja renombrar (con el servidor de desarrollo abierto)
    print(n, niveles, 'niveles', round(total / 1e6, 1), 'MB')
    return {'basePath': f'./360photo-v2/{n}', 'maxLevel': niveles, 'cubeResolution': cubo, 'version': h.hexdigest()[:8]}


if __name__ == '__main__':
    cv2.setNumThreads(4)
    # una vista por proceso si se lanzan en paralelo: cada una deja su ficha y el .json se recompone con todas
    for n in sys.argv[1:] or list(CUBO):
        ficha = genera(n)
        (SAL / f'{n}.json').write_text(json.dumps(ficha), encoding='utf-8')
    fichas = {n: json.loads((SAL / f'{n}.json').read_text(encoding='utf-8')) for n in CUBO if (SAL / f'{n}.json').exists()}
    (RAIZ / 'src' / 'panoramas.json').write_text(json.dumps(fichas, indent=2) + '\n', encoding='utf-8')
