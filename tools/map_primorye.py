"""Пересобирает контур Приморья для карты на /cities/ (v2/map-primorye.php).
Источник: Natural Earth 10m admin-1 (общественное достояние):
  https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
Запуск: python3 tools/map_primorye.py <путь к geojson>
Проекция (та же в seo.php, MAP_*): x=(lon-129.55)*cos(43.8°)*130, y=(45.75-lat)*130."""
import json, math, sys, pathlib
LON0, LON1, LAT0, LAT1, K = 129.55, 136.75, 42.25, 45.75, 130
C = math.cos(math.radians(43.8))
W, H = (LON1 - LON0) * C * K, (LAT1 - LAT0) * K
P = lambda lon, lat: ((lon - LON0) * C * K, (LAT1 - lat) * K)

def path(g, minlen=2.0):
    out = []
    for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
        for ring in poly:
            pts, last = [], None
            for lon, lat in ring:
                x, y = P(lon, lat)
                if last and math.hypot(x - last[0], y - last[1]) < 1.3: continue
                pts.append((x, y)); last = (x, y)
            if len(pts) < 4: continue
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            if max(xs) < -50 or min(xs) > W + 50 or max(ys) < -50 or min(ys) > H + 50: continue
            if max(xs) - min(xs) < minlen and max(ys) - min(ys) < minlen: continue
            out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z')
    return ''.join(out)

d = json.load(open(sys.argv[1]))
prim, nb = None, []
for f in d['features']:
    p = f['properties']
    if p.get('name') == "Primor'ye": prim = f
    elif p.get('name') in ('Heilongjiang', 'Jilin', 'Khabarovsk') or p.get('adm0_a3') == 'PRK': nb.append(f)
out = pathlib.Path(__file__).resolve().parent.parent / 'v2' / 'map-primorye.php'
out.write_text("<?php\n/* Контур Приморского края и соседей для карты на странице /cities/.\n   Данные: Natural Earth 10m admin-1 (общественное достояние). Проекция: x=(lon-129.55)*cos(43.8°)*130, y=(45.75-lat)*130.\n   Пересобрать: python3 tools/map_primorye.py */\n"
               f"return ['W' => {round(W)}, 'H' => {round(H)},\n 'prim' => '{path(prim['geometry'])}',\n 'nb' => '{''.join(path(f['geometry'], 4) for f in nb)}'];\n", encoding='utf-8')
print(out, round(W), round(H))
