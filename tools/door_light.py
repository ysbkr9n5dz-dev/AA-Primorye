#!/usr/bin/env python3
"""Точки света и тени двери (раздел «Впервые здесь») в плоскости пола.

Печатает конечные полигоны и @keyframes для .door-light в v2/assets/styles/style-2.css.
Единица длины: ширина проёма. x идёт вправо от петель, z к зрителю.
Скорость та же, что у створки (cubic-bezier .22,1,.36,1), поэтому у света timing linear,
а длительность должна совпадать с welcome-door-open.
"""
from math import cos, radians, sin

LAMP = (.95, -1.7)      # лампа в глубине комнаты
FAR = 2.1               # докуда лежит свет
LEFT, WIDTH = -1.2, 3   # коробка .door-light: от -1.2 до 1.8 ширины проёма
SHUT, OPEN = 9, 47      # угол створки в начале и в конце, градусы
STEPS = [0, .12, .25, .4, .55, .7, .82, .91, .97, 1]


def bez(u, a, b):
    return 3 * u * (1 - u) ** 2 * a + 3 * u * u * (1 - u) * b + u ** 3


def when(part):
    """В какой момент (0..1) створка проходит долю пути part."""
    a, b = 0, 1
    for _ in range(50):
        m = (a + b) / 2
        if bez(m, 1, 1) < part:
            a = m
        else:
            b = m
    return bez(a, .22, .36)


def point(x, z):
    return f'{(x - LEFT) / WIDTH * 100:.1f}% {z / FAR * 100:.1f}%'


def far_x(x, z):
    """Где луч от лампы через точку (x, z) пересекает дальний край."""
    return x + (x - LAMP[0]) * (FAR - z) / (z - LAMP[1])


def shapes(angle):
    x, z = cos(radians(angle)), sin(radians(angle))   # свободный край створки
    light = [(1, 0), (far_x(1, 0), FAR), (far_x(x, z), FAR), (x, z), (x, 0)]
    shade = [(0, 0), (x, z), (far_x(x, z), FAR), (far_x(0, 0), FAR)]
    return ['polygon(' + ','.join(point(*p) for p in s) + ')' for s in (light, shade)]


def keyframes(name, which):
    out = ''
    for part in STEPS:
        key = 'from' if part == 0 else 'to' if part == 1 else f'{when(part) * 100:.1f}%'
        out += f'{key}{{clip-path:{shapes(SHUT + (OPEN - SHUT) * part)[which]}}}'
    return f'@keyframes {name}{{{out}}}'


if __name__ == '__main__':
    print('свет :after ', shapes(OPEN)[0])
    print('тень :before', shapes(OPEN)[1])
    print(keyframes('welcome-light', 0))
    print(keyframes('welcome-shade', 1))
