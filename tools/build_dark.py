#!/usr/bin/env python3
"""Собирает тёмную тему сайта: v2/assets/styles/dark.css

Как устроено
  1. Скрипт читает обычные стили сайта в том порядке, в каком их подключает index.html,
     и для каждого правила с цветом пишет ночную пару с приставкой html[data-theme=dark].
     Светлая тема при этом не меняется ни в одной строке.
  2. Цвет переводится по роли: фон, текст, линия или тень (функция night()).
  3. Предметы (табло, полка, дверь, кассета) рисуются вручную в tools/dark/objects.css,
     этот файл дописывается в конец.

Когда запускать: после любой правки цветов в v2/assets/styles/*.css.
  python3 tools/build_dark.py
Потом поднять версию dark.css в v2/index.html и v2/seo.php.
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'v2'
STYLES = SITE / 'assets/styles'
OUT = STYLES / 'dark.css'
HAND = ROOT / 'tools/dark/objects.css'
DARK = 'html[data-theme=dark]'

# Порядок как на странице; cities.css подключает seo.php.
SKIP_FILES = {'fonts.css', 'theme.css', 'dark.css', 'soglasie.css', 'doska.css', 'gazeta.css', 'winter.css'}   # в doska, gazeta и winter ночь описана внизу самих файлов
# Где в светлых стилях заданы переменные с цветами.
VAR_SCOPES = {':root', '.city-site', '.family-page', '.library-page'}

# Ночная палитра. Синий тот же, что у сайта (оттенок 262), только ночной; свет — тёплый, как от лампы.
PALETTE = {
    # поверхности: чем выше лежит, тем светлее
    'n-deep': '#080e1c', 'n-base': '#0c1426', 'n-page': '#101a30', 'n-card': '#17233f',
    'n-lift': '#1e2d4f', 'n-lift2': '#283a62',
    # линии
    'l-soft': '#253557', 'l-mid': '#34476f', 'l-strong': '#5870a3', 'l-brand': '#4c6db5',
    # текст
    't-head': '#f4ecda', 't-1': '#dbe3f3', 't-2': '#a3b1cd', 't-3': '#7f8fb0', 't-link': '#b3caff',
    # заливка кнопок и выбранного
    'f-brand': '#3659a8', 'f-brand2': '#4469bd',
    # свет: лампа, окно, идущее собрание
    'w-1': '#f3cf8c', 'w-2': '#e3b566', 'w-fill': '#f2dcab', 'w-bg': '#33291a', 'w-line': '#6b5531', 'w-ink': '#1a2340',
    # служебные
    'g-1': '#93dcb7', 'g-bg': '#143429', 'g-line': '#2b6650',
    'v-1': '#c9b8f3', 'v-bg': '#241d41', 'v-line': '#4a3f78',
    'r-1': '#ffa8a3', 'r-bg': '#3d1b22',
}

# ---------- цвет ----------
NAMED = {'white': '#ffffff', 'black': '#000000'}
COLOR = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b')


def parse_color(s):
    s = NAMED.get(s.lower(), s)
    if s[0] == '#':
        h = s[1:]
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a
    n = re.findall(r'[\d.]+%?', s[s.index('(') + 1:])
    v = [float(x[:-1]) * 2.55 if x.endswith('%') and i < 3 else float(x.rstrip('%')) for i, x in enumerate(n)]
    a = v[3] if len(v) > 3 else 1.0
    if len(n) > 3 and n[3].endswith('%'):
        a /= 100
    return v[0], v[1], v[2], a


def oklch(r, g, b):
    f = lambda c: (c / 255 / 12.92) if c / 255 <= .04045 else ((c / 255 + .055) / 1.055) ** 2.4
    r, g, b = f(r), f(g), f(b)
    l = (.4122214708 * r + .5363325363 * g + .0514459929 * b) ** (1 / 3)
    m = (.2119034982 * r + .6806995451 * g + .1073969566 * b) ** (1 / 3)
    s = (.0883024619 * r + .2817188376 * g + .6299787005 * b) ** (1 / 3)
    L = .2104542553 * l + .793617785 * m - .0040720468 * s
    A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s
    B = .0259040371 * l + .7827717662 * m - .808675766 * s
    return L, math.hypot(A, B), math.degrees(math.atan2(B, A)) % 360


def out(name, a=1.0):
    """Цвет палитры; с прозрачностью — сразу числом, чтобы понимали и старые браузеры."""
    h = PALETTE.get(name, name)
    if a >= .995:
        return h
    r, g, b, _ = parse_color(h)
    return f'rgba({int(r)},{int(g)},{int(b)},{round(a, 3):g})'


def tint(L, C, H):
    """Какой это оттенок: синий/серый, зелёный, янтарный, сиреневый, красный."""
    if C < .012:
        return 'blue'
    if 125 <= H <= 185:
        return 'green'
    if 45 <= H < 125:
        return 'warm'
    if 285 <= H <= 330:
        return 'violet'
    if H < 45 or H > 330:
        return 'red'
    return 'blue'


def night(color, role):
    r, g, b, a = parse_color(color)
    if a == 0:
        return color
    L, C, H = oklch(r, g, b)
    t = tint(L, C, H)

    if role == 'shadow':
        if L > .8:                                  # блик по краю: ночью почти не виден
            return out('#ffffff', min(a * .07, .07))
        return out('#02060f', min(.72, a * 2.4 if a < 1 else 1))

    if role == 'head':                              # заголовки и крупные цифры — тёплый свет лампы
        if t == 'blue' and L < .6 and (C > .085 or L < .42):
            return out('t-head', a)
        role = 'fg'

    if role == 'fg':
        if L > .8:                                  # светлый текст уже лежит на тёмном
            return color
        if t == 'green':
            return out('g-1', a)
        if t == 'warm' and C > .05:
            return out('w-1', a)
        if t == 'violet' and C > .05:
            return out('v-1', a)
        if t == 'red' and C > .06:
            return out('r-1', a)
        if C > .085 and L < .6:
            return out('t-link', a)                 # фирменный синий как цвет слова
        if L < .42:
            return out('t-1', a)
        return out('t-2' if L < .62 else 't-3', a)

    if role == 'line':
        if L > .8 and a < .5:
            return color
        if t == 'green':
            return out('g-line', a)
        if t == 'warm' and C > .035:
            return out('w-line', a)
        if t == 'violet' and C > .02:
            return out('v-line', a)
        if t == 'red' and C > .06:
            return out('r-1', a)
        if L > .86:
            return out('l-soft', a)
        if L > .7:
            return out('l-mid', a)
        if L > .5:
            return out('l-strong', a)
        return out('l-brand', a)

    # фон
    if L > .8 and a <= .35:                         # лёгкий блик поверх тёмного
        return out('#ffffff', a * .4) if a > .2 else color
    if L > .86:
        if t == 'green':
            return out('g-bg', a)
        if t == 'warm' and C > .03:
            return out('w-bg', a)
        if t == 'violet':
            return out('v-bg', a)
        if t == 'red':
            return out('r-bg', a)
        if L > .985 or (t == 'warm' and L > .95):
            return out('n-card', a)                 # белая карточка
        if L > .972:
            return out('n-base', a)                 # фон раздела
        return out('n-lift', a)                     # подкрашенная плашка
    if L > .62:
        return out('n-lift2', a)
    if a < .9:                                      # затемнение поверх фото и под окнами
        return out('#050a16', min(.86, a * 1.15)) if a > .3 else out('#6f93e6', a * 1.1)
    if t == 'blue' and C > .06:
        return out('f-brand', a)
    if t == 'green':
        return out('#2f7d5b', a)
    if t == 'warm' and C > .06:
        return out('w-2', a)
    return color


# ---------- разбор CSS ----------
def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)


def blocks(s):
    """Верхний уровень: (заголовок, тело) либо (строка, None) для @import и подобного."""
    i, n, start = 0, len(s), 0
    while i < n:
        c = s[i]
        if c in '"\'':
            i = s.index(c, i + 1)
        elif c == ';':
            yield s[start:i].strip(), None
            start = i + 1
        elif c == '{':
            head, depth, j = s[start:i].strip(), 1, i + 1
            while depth:
                d = s[j]
                if d in '"\'':
                    j = s.index(d, j + 1)
                elif d == '{':
                    depth += 1
                elif d == '}':
                    depth -= 1
                j += 1
            yield head, s[i + 1:j - 1]
            i, start = j - 1, j
        i += 1


def split_top(s, sep):
    res, depth, cur, q = [], 0, '', None
    for c in s:
        if q:
            q = None if c == q else q
        elif c in '"\'':
            q = c
        elif c == '(' or c == '[':
            depth += 1
        elif c == ')' or c == ']':
            depth -= 1
        if c == sep and not depth and not q:
            res.append(cur)
            cur = ''
        else:
            cur += c
    return [x.strip() for x in res + [cur] if x.strip()]


VARS = {}


def expand(v):
    """Подставить светлые значения переменных сайта: роль цвета видна только в месте применения."""
    for _ in range(6):
        m = re.search(r'var\((--[\w-]+)(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)', v)
        if not m:
            break
        val = VARS.get(m[1], m[2])
        if val is None or not (COLOR.search(val) or val.startswith('var(') or val in ('transparent', 'none', 'inherit', 'currentColor')):
            v = v.replace(m[0], m[0].replace('var(', 'VAR(', 1), 1)
            continue
        v = v.replace(m[0], val, 1)
    return v.replace('VAR(', 'var(')


def recolor(v, role):
    return COLOR.sub(lambda m: night(m[0], role), v)


def declarations(body):
    for d in split_top(body, ';'):
        if ':' in d:
            p, v = d.split(':', 1)
            yield p.strip().lower() if not p.strip().startswith('--') else p.strip(), v.strip()


SIDES = ('', '-top', '-right', '-bottom', '-left')


HEADING = re.compile(r'(?:^|[\s>+~])h[1-4](?:$|[:\s.\[])|-title$|\btitle\b')
SERIF = re.compile(r'Literata|--city-serif')


def dark_decls(body, sels=()):
    res = []
    decl = dict(declarations(body))
    serif = SERIF.search(decl.get('font', '') + decl.get('font-family', ''))
    ink = 'head' if serif and 'button' not in ' '.join(sels) or sels and all(HEADING.search(x) for x in sels) else 'fg'
    add = lambda p, v, imp: res.append((p, v + (' !important' if imp else '')))
    for p, v in declarations(body):
        imp = '!important' in v
        v = expand(v.replace('!important', '').strip())
        if p in ('color', 'fill', 'stroke', '-webkit-text-fill-color', 'caret-color', 'text-decoration-color'):
            add(p, recolor(v, ink if p == 'color' else 'fg'), imp)
        elif p == 'text-decoration' and COLOR.search(v):
            add('text-decoration-color', recolor(COLOR.search(v)[0], 'line'), imp)
        elif p == 'background-color':
            add(p, recolor(v, 'bg'), imp)
        elif p == 'background-image':
            add(p, recolor(v, 'bg'), imp)
        elif p == 'background':
            layers = split_top(v, ',')
            color, images = 'transparent', []
            for k, layer in enumerate(layers):
                img = re.findall(r'(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|url\([^)]*\)|image-set\([^)]*\)|var\(--[\w-]+\)', layer)
                images.append(recolor(img[0], 'bg') if img else 'none')
                if k == len(layers) - 1:
                    rest = layer
                    for x in img:
                        rest = rest.replace(x, ' ')
                    c = COLOR.search(rest)
                    if c:
                        color = night(c[0], 'bg')
                    elif re.search(r'\binherit\b', rest):
                        color = 'inherit'
                    elif re.search(r'currentcolor', rest, re.I):
                        color = 'currentColor'
            add('background-color', color, imp)
            add('background-image', ','.join(images) if any(i != 'none' for i in images) else 'none', imp)
        elif re.fullmatch(r'border(-top|-right|-bottom|-left|-(block|inline)(-start|-end)?)?', p):
            if re.fullmatch(r'0(px)?|none', v):
                continue
            c = COLOR.search(v)
            word = re.search(r'\b(transparent|currentcolor|inherit)\b', v, re.I)
            add(p + '-color', night(c[0], 'line') if c else word[0] if word else 'currentcolor', imp)
        elif re.fullmatch(r'border(-top|-right|-bottom|-left|-(block|inline)(-start|-end)?)?-color', p):
            add(p, recolor(v, 'line'), imp)
        elif p in ('outline', 'outline-color', 'column-rule', 'column-rule-color'):
            c = COLOR.search(v)
            if c:
                add(p.replace('-color', '') + '-color', night(c[0], 'line' if p.startswith('col') else 'fg'), imp)
        elif p in ('box-shadow', 'text-shadow'):
            # тонкая линия тенью (inset 0 -2px …) — это линия, а не тень
            parts = []
            for x in split_top(v, ','):
                nums = re.findall(r'-?[\d.]+(?:px|em|rem)?', COLOR.sub('', x))
                blur = float(re.match(r'-?[\d.]+', nums[2])[0]) if len(nums) > 2 else 0
                parts.append(recolor(x, 'line' if blur == 0 and p == 'box-shadow' else 'shadow'))
            add(p, ','.join(parts), imp)
        elif p == 'filter' and COLOR.search(v):
            add(p, recolor(v, 'shadow'), imp)
        elif p == 'accent-color':
            add(p, '#8fb0ff', imp)
        elif p.startswith('--') and COLOR.search(v) and p in ('--mk',):
            add(p, recolor(v, 'bg'), imp)
    # последнее объявление побеждает
    last = {}
    for p, v in res:
        if p.startswith('border') and p.endswith('-color') and p == 'border-color':
            for s in SIDES[1:]:
                last.pop(f'border{s}-color', None)
        if p in last and '!important' in last[p] and '!important' not in v:
            continue
        last.pop(p, None)
        last[p] = v
    return ';'.join(f'{p}:{v}' for p, v in last.items())


# ---------- выбор правил ----------
def words_in_use():
    text = ''
    for f in list(SITE.glob('*.html')) + list(SITE.glob('*.php')) + list((SITE / 'assets/scripts').glob('*.js')) + list((SITE / 'content').glob('*.js')):
        text += f.read_text(encoding='utf-8', errors='ignore')
    return text


USED = ''
KEEP = []


def alive(sel):
    """Правило для класса, которого в коде сайта больше нет, в ночную тему не идёт."""
    bare = re.sub(r'\[[^\]]*\]|:(?:is|where|not|has)\([^)]*\)', '', sel)
    names = re.findall(r'[.#]([A-Za-z_][\w-]*)', bare)
    return all(re.search(r'(?<![\w-])' + re.escape(n) + r'(?![\w-])', USED) for n in names)


def prefix(sel):
    if re.match(r'(:root|html)(?![\w-])', sel):
        return re.sub(r'^(:root|html)', DARK, sel)
    return f'{DARK} {sel}'


def convert(css, stats):
    res = []
    for head, body in blocks(strip_comments(css)):
        if body is None:
            continue
        if head.startswith('@'):
            kind = head.split('(')[0].split()[0]
            if kind in ('@media', '@supports'):
                if 'print' in head or 'reduced-motion' in head:
                    continue
                inner = convert(body, stats)
                if inner:
                    res.append(f'{head}{{{inner}}}')
            elif kind.endswith('keyframes') and COLOR.search(body):
                stats['keyframes'].append(head)
            continue
        sels = [s for s in split_top(re.sub(r'\s+', ' ', head), ',') if alive(s) and '::view-transition' not in s and not any(k.search(s) for k in KEEP)]
        if not sels:
            stats['dead'] += 1
            continue
        d = dark_decls(body, sels)
        if d:
            res.append(','.join(prefix(s) for s in sels) + '{' + d + '}')
            stats['rules'] += 1
    return '\n'.join(res)


def handmade(css):
    """Ручные правила: только приставка тёмной темы, цвета как написаны."""
    res = []
    for head, body in blocks(strip_comments(css)):
        if body is None:
            continue
        if head.startswith('@') and not head.startswith('@keyframes'):
            res.append(f'{head}{{{handmade(body)}}}')
        elif head.startswith('@'):
            res.append(f'{head}{{{body.strip()}}}')
        else:
            sels = split_top(re.sub(r'\s+', ' ', head), ',')
            res.append(','.join(prefix(x) for x in sels) + '{' + re.sub(r'\s*\n\s*', '', body.strip()) + '}')
    return '\n'.join(res)


def main():
    global USED
    html = (SITE / 'index.html').read_text(encoding='utf-8')
    files = [f for f in re.findall(r'href="assets/styles/([\w-]+\.css)', html) if f not in SKIP_FILES] + ['cities.css']
    USED = words_in_use()
    hand = HAND.read_text(encoding='utf-8') if HAND.exists() else ''
    for m in re.findall(r'/\*\s*keep:\s*(.+?)\s*\*/', hand):    # предметы, которые целиком описаны вручную
        KEEP.extend(re.compile(x.strip()) for x in m.split(' | '))
    texts = {f: (STYLES / f).read_text(encoding='utf-8') for f in files}
    for f in files:
        for head, body in blocks(strip_comments(texts[f])):
            if body and head in VAR_SCOPES:
                for p, v in declarations(body):
                    if p.startswith('--') and 'url(' not in v:
                        VARS.setdefault(p, v) if head != ':root' else VARS.__setitem__(p, v)
    stats = {'rules': 0, 'dead': 0, 'keyframes': []}
    parts = [f'/* {f} */\n' + convert(texts[f], stats) for f in files]
    pal = ';'.join(f'--{k}:{v}' for k, v in PALETTE.items())
    OUT.write_text('/* Тёмная тема. Файл собран скриптом tools/build_dark.py, руками не править:\n'
                   '   цвета и предметы меняются в tools/build_dark.py и tools/dark/objects.css. */\n'
                   f'@media screen{{\n{DARK}{{color-scheme:dark;{pal}}}\n' + '\n'.join(parts) + '\n/* предметы */\n' + handmade(hand) + '\n}\n', encoding='utf-8')
    print(f"правил {stats['rules']}, пропущено неиспользуемых {stats['dead']}, размер {OUT.stat().st_size // 1024} КБ")
    print('анимации с цветом (проверить руками):', ', '.join(stats['keyframes']) or 'нет')


if __name__ == '__main__':
    sys.exit(main())
