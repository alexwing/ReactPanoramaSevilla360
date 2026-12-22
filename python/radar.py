# -*- coding: utf-8 -*-
"""Mapa del radar (src/ui/radarMap.json): trazados en metros respecto a la cámara (x al este, y al sur), a partir del OSM que cachea el museo.

    python python/radar.py
"""
import glob
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

RAIZ = Path(__file__).resolve().parents[1]
OSM = 'E:/projects/Sevilla_museo_interactivo/.tmp/ciudad/osm_*.xml'
E0, N0 = 234392.836, 4141619.503                                               # cámara (camara_google_earth.json del museo)
GIRO = math.radians(1.822)                                                     # convergencia: la cuadrícula UTM se gira al norte verdadero
CAJA = (-380, -840, 1020, 560)
MARCO = box(*CAJA)
T = Transformer.from_crs(4326, 25830, always_xy=True)

nodos, vias, rels = {}, {}, {}
for f in glob.glob(OSM):
    for e in ET.parse(f).getroot():
        tags = {t.get('k'): t.get('v') for t in e.findall('tag')}
        if e.tag == 'node':
            nodos[e.get('id')] = (float(e.get('lon')), float(e.get('lat')))
        elif e.tag == 'way':
            vias[e.get('id')] = ([n.get('ref') for n in e.findall('nd')], tags)
        elif e.tag == 'relation':
            rels[e.get('id')] = ([(m.get('ref'), m.get('role')) for m in e.findall('member')], tags)


def local(lon, lat):
    e, n = T.transform(np.asarray(lon, float), np.asarray(lat, float))
    e, n = e - E0, n - N0
    return np.column_stack([e * math.cos(GIRO) - n * math.sin(GIRO), -(e * math.sin(GIRO) + n * math.cos(GIRO))])


def puntos(refs):
    ll = np.array([nodos[r] for r in refs if r in nodos]).reshape(-1, 2)
    return local(ll[:, 0], ll[:, 1])


def area(refs):
    p = puntos(refs)
    return Polygon(p).buffer(0) if len(p) > 3 else Polygon()


def relacion(i):
    lin = [LineString(p) for r, rol in rels[i][0] if rol != 'inner' and r in vias and len(p := puntos(vias[r][0])) > 1]
    return unary_union(list(polygonize(unary_union(lin))))


def areas(prueba):
    g = [area(r) for r, t in vias.values() if r[0] == r[-1] and prueba(t)] + [relacion(i) for i, (_, t) in rels.items() if prueba(t)]
    return unary_union([x for x in g if not x.is_empty])


def trazo(g, tol, minimo=0):
    g = g.intersection(MARCO).simplify(tol)
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.is_empty:
            continue
        if p.geom_type == 'Polygon':
            if p.area >= minimo:
                out += [('M' + 'L'.join(f'{round(x)} {round(y)}' for x, y in a.coords[:-1]) + 'Z') for a in [p.exterior, *p.interiors]]
        elif p.geom_type == 'LineString' and p.length >= minimo:
            out.append('M' + 'L'.join(f'{round(x)} {round(y)}' for x, y in p.coords))
    return ''.join(out)


def calles(tipos, minimo):
    lin = [LineString(p) for r, t in vias.values() if t.get('highway') in tipos and t.get('tunnel') != 'yes' and len(p := puntos(r)) > 1]
    g = unary_union(lin)
    return trazo(linemerge(g) if g.geom_type == "MultiLineString" else g, 3, minimo)


def edificio(nombre):
    """El contorno más grande con ese nombre."""
    g = [area(r) for r, t in vias.values() if r[0] == r[-1] and t.get('name') == nombre] + [relacion(i) for i, (_, t) in rels.items() if t.get('name') == nombre]
    g = [x for x in g if not x.is_empty and x.area < 130000]
    return max(g, key=lambda x: x.area) if g else Polygon()


def en_direccion(yaw, metros):
    a = math.radians(yaw + 54.43)
    return metros * math.sin(a), -metros * math.cos(a)


agua = areas(lambda t: t.get('natural') == 'water' or t.get('waterway') in ('riverbank', 'dock'))
verde = areas(lambda t: t.get('leisure') in ('park', 'garden') or t.get('landuse') == 'grass').difference(agua)
MONUMENTOS = {
    'hotspot_1': 'Almacén de Maderas del Rey', 'hotspot_3': 'Parroquia de San Vicente', 'hotspot_4': 'Iglesia de la Magdalena', 'hotspot_7': 'Iglesia de la Anunciación', 'hotspot_8': 'Iglesia del Salvador',
    'hotspot_9': 'Iglesia de San Alberto de Sicilia', 'hotspot_10': 'Catedral de Sevilla', 'hotspot_11': 'Iglesia de la Santa Caridad',
    'hotspot_12': 'Teatro de la Maestranza', 'hotspot_14': 'Real Alcázar de Sevilla', 'hotspot_15': 'Torre de la Plata',
    'hotspot_21': 'Teatro de la Maestranza', 'hotspot_22': 'Monumento a la Tolerancia',
}
OSM_ID = {'hotspot_6': '625244894', 'hotspot_17': '28112279', 'hotspot_19': '441795089', 'hotspot_20': '70813714'}
OSM_REL = {'hotspot_16': '1020882'}
LONLAT = {'hotspot_5': (-5.99485, 37.39895)}
lugares, formas = {}, []
fichas = {h['id']: h for h in json.loads((RAIZ / 'public/hotspots.json').read_text(encoding='utf-8'))}
for i in fichas:
    g = area(vias[OSM_ID[i]][0]) if i in OSM_ID else relacion(OSM_REL[i]) if i in OSM_REL else edificio(MONUMENTOS[i]) if i in MONUMENTOS else Polygon()
    if not g.is_empty:
        formas.append(g)
        lugares[i] = (g.centroid.x, g.centroid.y)
    elif i in LONLAT:
        lugares[i] = tuple(local(*[[v] for v in LONLAT[i]])[0])
# Desaparecidos o sin contorno propio: en su dirección, a la distancia del informe de georreferenciación o de la orilla
for i, d in {'hotspot_13': 415, 'hotspot_18': 345, 'hotspot_23': 420}.items():
    lugares.setdefault(i, en_direccion(fichas[i]['yaw'], d))
for i, h in fichas.items():
    if i not in lugares:
        print('sin sitio en el mapa:', h['text'])
        continue
    x, y = lugares[i]
    print(f"{h['text'][:36]:36} rótulo {h['yaw']:6} mapa {(math.degrees(math.atan2(x, -y)) - 54.43 + 180) % 360 - 180:6.1f}  {math.hypot(x, y):5.0f} m")

mapa = {
    'box': CAJA,
    'water': trazo(agua, 2, 300),
    'park': trazo(verde, 4, 900),
    'minor': calles(('residential', 'living_street', 'pedestrian', 'unclassified'), 30),
    'major': calles(('primary', 'secondary', 'tertiary', 'trunk'), 20),
    'landmarks': trazo(unary_union(formas), 1),
    'places': {i: [round(x), round(y)] for i, (x, y) in lugares.items()},
}
s = json.dumps(mapa, separators=(',', ':'))
(RAIZ / 'src/ui/radarMap.json').write_text(s + '\n', encoding='utf-8')
print(len(s) // 1024, 'KB')
