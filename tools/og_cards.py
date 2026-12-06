"""Картинки для превью ссылок (og:image) 1200×630: общая и по городу.
Запуск из корня репозитория: python3 tools/og_cards.py
Нужны: php (читает v2/map-primorye.php и v2/content/schedule.json), playwright + chromium.
Пишет v2/assets/images/og/og-main.jpg и og-<город>.jpg."""
import json, math, subprocess, pathlib, asyncio
ROOT = pathlib.Path(__file__).resolve().parent.parent
V2 = ROOT / 'v2'
OUT = V2 / 'assets/images/og'; OUT.mkdir(parents=True, exist_ok=True)
M = json.loads(subprocess.check_output(['php', '-r', 'echo json_encode(require "v2/map-primorye.php");'], cwd=ROOT))
S = json.load(open(V2 / 'content/schedule.json', encoding='utf-8'))
GEO = {'Владивосток': (43.115, 131.885, 'vladivostok'), 'Артём': (43.355, 132.19, 'artem'), 'Находка': (42.82, 132.87, 'nakhodka'),
       'Уссурийск': (43.80, 131.95, 'ussuriysk'), 'Дальнегорск': (44.555, 135.565, 'dalnegorsk'), 'Большой Камень': (43.11, 132.35, 'bolshoy-kamen'), 'Краскино': (42.71, 130.79, 'kraskino')}
C = math.cos(math.radians(43.8))
P = lambda lat, lon: ((lon - 129.55) * C * 130, (45.75 - lat) * 130)
groups = [g for g in S['groups'] if not g.get('hidden')]
cnt = {c['name']: sum(1 for g in groups if g['city'] == c['name']) for c in S['cities']}
inn = {c['name']: c.get('in') or c['name'] for c in S['cities']}

def plural(n, a, b, c):
    m, k = n % 100, n % 10
    return f"{n} " + (c if 10 < m < 20 else a if k == 1 else b if 2 <= k <= 4 else c)
def v(x): return ('во ' if x[:1] in 'ВвФф' and x[1:2].lower() not in 'аеёиоуыэюя' else 'в ') + x

def svg(active=None):
    dots = ''
    for name, (lat, lon, _) in GEO.items():
        if not cnt.get(name): continue
        x, y = P(lat, lon); on = name == active
        if on: dots += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="22" fill="#1c3b7d" opacity=".16"/><circle cx="{x:.1f}" cy="{y:.1f}" r="10" fill="#1c3b7d" stroke="#fff" stroke-width="3"/>'
        else: dots += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{7 if active is None else 5}" fill="{"#1c3b7d" if active is None else "#8fa3c6"}" stroke="#fff" stroke-width="2"/>'
    return (f'<svg viewBox="0 0 {M["W"]} {M["H"]}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="d" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#1c3b7d" opacity=".1"/></pattern></defs>'
            f'<rect width="100%" height="100%" fill="#e6eef8"/><path d="{M["nb"]}" fill="#f4f6f9" stroke="#d5dce6"/><path d="{M["prim"]}" fill="#fff" stroke="#1c3b7d" stroke-width="1.6" stroke-linejoin="round"/><path d="{M["prim"]}" fill="url(#d)"/>{dots}</svg>')

def card(title2, sub, url, active=None):
    fs = 76 if 'Приморье' in title2 else 60
    return f'''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="{(V2/'assets/styles/fonts.css').as_uri()}">
<style>*{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;overflow:hidden;font-family:"Golos Text",sans-serif;background:#fff}}
.w{{display:grid;grid-template-columns:600px 600px;height:630px}}
.l{{padding:56px 0 0 64px;display:flex;flex-direction:column;position:relative;z-index:1}}
.logo{{display:flex;align-items:center;gap:16px;color:#1c3b7d}}.logo img{{width:72px;height:72px}}.logo b{{display:block;font:500 26px/1.2 Literata,serif}}.logo small{{font-size:18px;color:#536079}}
h1{{margin:50px 0 0;font:400 {fs}px/1.04 Literata,serif;color:#1c3b7d;letter-spacing:-.03em}}
.sub{{margin-top:22px;font-size:25px;line-height:1.35;color:#24334e;max-width:500px}}
.url{{margin-top:auto;margin-bottom:46px;font-weight:600;font-size:24px;color:#1c3b7d;display:flex;align-items:center;gap:12px}}.url::before{{content:'';width:34px;height:3px;background:#1c3b7d}}
.r{{position:relative;margin-left:-60px}}.r svg{{position:absolute;right:0;bottom:12px;width:660px;height:auto;-webkit-mask:linear-gradient(180deg,#0000 0,#000 25%);mask:linear-gradient(180deg,#0000 0,#000 25%)}}.r{{background:#fff}}
.r::before{{content:'';position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,#fff 0,#fff0 30%)}}
.bar{{z-index:3;position:absolute;left:0;right:0;bottom:0;height:12px;background:#1c3b7d}}</style>
<div class="w"><div class="l"><div class="logo"><img src="{(V2/'assets/images/image-821b70e8bd1e.png').as_uri()}"><span><b>Анонимные Алкоголики</b><small>Приморский край</small></span></div>
<h1>{title2}</h1><div class="sub">{sub}</div><div class="url">{url}</div></div><div class="r">{svg(active)}</div></div><div class="bar"></div>'''

jobs = [('og-main', card('Собрания АА<br>в Приморье', f'{plural(sum(1 for c in cnt.values() if c), "город", "города", "городов")} · {plural(len(groups), "группа", "группы", "групп")}. Расписание, адреса, телефоны. Бесплатно и анонимно.', 'aa25.ru'))]
for name, (lat, lon, slug) in GEO.items():
    if cnt.get(name):
        where = v(inn[name])
        jobs.append((f'og-{slug}', card('Собрания АА<br>' + where, f'{plural(cnt[name], "группа", "группы", "групп")}. Расписание на неделю, адреса, как пройти, телефон.', f'aa25.ru/{slug}', name)))

async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 630})
        for name, html in jobs:
            f = pathlib.Path('/tmp') / (name + '.html'); f.write_text(html, encoding='utf-8')
            await pg.goto(f.as_uri()); await pg.wait_for_timeout(400)
            await pg.screenshot(path=str(OUT / (name + '.jpg')), type='jpeg', quality=88)
            print(OUT / (name + '.jpg'))
        await b.close()
asyncio.run(main())
