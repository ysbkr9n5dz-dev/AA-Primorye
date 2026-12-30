/* Новогодние украшения. Включает season.js (класс html.winter), выключается там же одной строкой,
   там же можно убрать отдельные украшения (off).
   Всё здесь только для красоты: aria-hidden, мимо кликов, ничего не сдвигает на странице.
   Гирлянды: в шапке и на доске объявлений. Снег: первый экран главной и фото городов.
   Сугроб на табло, бумажные снежинки на доске, ёлки над подвалом, записка о праздниках.
   При «уменьшить движение» снег не идёт и огоньки горят ровно. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('winter') || window.AA_winterReady) return;
  window.AA_winterReady = true;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 820px)');
  const night = () => root.dataset.theme === 'dark';
  /* что убрано в season.js (off: [...]) */
  const OFF = new Set((window.AA_WINTER && window.AA_WINTER.off) || []), want = k => !OFF.has(k);
  const me = document.querySelector('script[src*="winter.js"]');
  const IMG = (me ? me.src.replace(/scripts\/winter\.js.*$/, '') : '/assets/') + 'images/winter/ny/';
  const NS = 'http://www.w3.org/2000/svg';

  /* одинаковые случайности при каждом показе: ёлки и лампочки не прыгают от перерисовки */
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const crystal = i => { const im = new Image(); im.decoding = 'async'; im.src = IMG + 'kristall-' + i + '.webp'; return im; };
  const div = (cls, html) => { const n = document.createElement('div'); n.className = cls; n.setAttribute('aria-hidden', 'true'); if (html) n.innerHTML = html; return n; };
  const f1 = v => Math.round(v * 10) / 10;
  /* плавная кривая через точки (Катмулл-Ром в кубические Безье) */
  const smooth = (p, move = true) => {
    let d = move ? `M${f1(p[0][0])},${f1(p[0][1])}` : `L${f1(p[0][0])},${f1(p[0][1])}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += `C${f1(b[0] + (c[0] - a[0]) / 6)},${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)},${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])},${f1(c[1])}`;
    }
    return d;
  };
  const onResize = (node, fn) => { let w = 0; new ResizeObserver(() => { const n = Math.round(node.clientWidth); if (n && n !== w) { w = n; fn(); } }).observe(node); };

  /* ---------- гирлянда: провод провисает между крючками, лампочки висят на нём ---------- */
  const COLORS = ['amber', 'red', 'green', 'blue', 'gold'];
  function garland(host, o) {
    const W = host.clientWidth; if (!W) return;
    const r = rnd(o.seed), n = Math.max(2, Math.round(W / o.span)), y0 = o.y0;
    const hooks = [];
    for (let i = 0; i <= n; i++) hooks.push(i === 0 ? -8 : i === n ? W + 8 : W * i / n + (r() - .5) * W / n * .2);
    let d = `M${hooks[0]},${y0}`, k = 0;
    const bulbs = [], tin = [[], [], [], [], [], []], glint = [], balls = [], core = [[], []];
    for (let i = 0; i < n; i++) {
      const a = hooks[i], b = hooks[i + 1], s = o.sag * (.82 + r() * .36), cx = (a + b) / 2, cy = y0 + 2 * s;
      d += ` Q${f1(cx)},${f1(cy)} ${f1(b)},${y0}`;
      /* мишура: провисает глубже провода, пушистые ворсинки в три оттенка; через раз золотая и серебряная */
      core[i % 2].push(`M${f1(a)},${y0}Q${f1(cx)},${f1(y0 + 2 * s * (o.drop || 2.1))} ${f1(b)},${y0}`);
      const ty = y0 + 2 * s * (o.drop || 2.1), steps = Math.ceil((b - a) / 1.4), fam = i % 2;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, u = 1 - t, x = u * u * a + 2 * u * t * cx + t * t * b, y = u * u * y0 + 2 * u * t * ty + t * t * y0;
        if (x < -6 || x > W + 6) continue;
        /* часть ворсинок прямые, часть мягко загибается вниз: так мишура выглядит пушистой, а не колючей */
        for (let m = 0; m < (o.thick || 5); m++) {
          const ang = r() * 6.283, len = (o.fluff || 6) * (.3 + Math.pow(r(), .8) * .85), ex = Math.cos(ang) * len, ey = Math.sin(ang) * len * .85;
          tin[fam * 3 + (m + j) % 3].push(`M${f1(x)},${f1(y)}` + (m % 2 ? `l${f1(ex)},${f1(ey)}` : `q${f1(ex * .6)},${f1(ey * .6 - len * .16)} ${f1(ex)},${f1(ey + len * .12)}`));
        }
        if (r() < .045) glint.push(`<circle class="wt-gl" cx="${f1(x + (r() - .5) * 6)}" cy="${f1(y + (r() - .5) * 6)}" r="${f1(.9 + r() * .9)}" style="--ph:${(r() * 3).toFixed(2)}s"/>`);
      }
      /* на крючках между пролётами висят шарики */
      if (i > 0) balls.push([a, y0, i]);
      for (let j = 0; j < o.per; j++) {
        const t = (j + .5) / o.per, u = 1 - t;
        const x = u * u * a + 2 * u * t * cx + t * t * b, y = u * u * y0 + 2 * u * t * cy + t * t * y0;
        const ang = Math.atan2(2 * u * (cy - y0) + 2 * t * (y0 - cy), 2 * u * (cx - a) + 2 * t * (b - cx)) * 180 / Math.PI;
        if (x < 4 || x > W - 4) continue;
        bulbs.push(`<i class="wb wb-${COLORS[k % 5]}" style="left:${f1(x)}px;top:${f1(y)}px;--a:${f1(ang * .8 + (r() - .5) * 16)}deg;--on:${(x / W * 1.2 + .15).toFixed(2)}s;--ph:${(k % 5 * .96 + r() * .25).toFixed(2)}s"><b></b><s></s></i>`);
        k++;
      }
    }
    const tinsel = tin.map((p, m) => p.length ? `<path class="wt wt-${m < 3 ? 'g' : 's'}${m % 3}" d="${p.join('')}"/>` : '').join('');
    const BC = ['red', 'gold', 'blue', 'silver', 'green'], H = Math.ceil(y0 + o.sag * 4.6 + 30);
    const ballSvg = balls.map(([x, y, i]) => { const c = BC[i % 5], R = o.ball || 6, L = R * 1.4 + (i % 2) * R * .9;
      return `<g class="wbl wbl-${c}"><path class="wbl-s" d="M${f1(x)},${f1(y)}v${f1(L)}"/><circle cx="${f1(x)}" cy="${f1(y + L + R)}" r="${R}"/><circle class="wbl-hi" cx="${f1(x - R * .35)}" cy="${f1(y + L + R * .65)}" r="${f1(R * .32)}"/><rect class="wbl-cap" x="${f1(x - R * .32)}" y="${f1(y + L - 1)}" width="${f1(R * .64)}" height="${f1(R * .38)}" rx=".6"/></g>`; }).join('');
    host.innerHTML = `<svg class="wg-wire" width="${W}" height="${H}" aria-hidden="true">` +
      `<g class="wt-all">${core.map((c, m) => `<path class="wt-core wt-c${m}" stroke-width="${f1((o.fluff || 6) * 1.15)}" d="${c.join('')}"/>`).join('')}${tinsel}${glint.join('')}</g><path class="wg-w" d="${d}"/>${ballSvg}</svg>` + bulbs.join('');
  }
  function hang(host, opts) {
    const draw = () => garland(host, typeof opts === 'function' ? opts() : opts);
    onResize(host, draw); draw();
  }

  /* ---------- ёлка-силуэт для подвала: лапы ярусами, снег лежит на концах лап ---------- */
  function fir(x0, base, h, seed, lights) {
    const r = rnd(seed), n = h > 70 ? 6 : h > 45 ? 5 : 4, trunk = h * .08, top = base - h, body = h - trunk;
    const W = h * (.52 + r() * .14), tipY = [], tipX = [], notch = [];
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      tipY.push(top + body * Math.pow(k, .92) + body / n * .12);
      tipX.push(W / 2 * Math.pow(k, .88) * (.9 + r() * .2));
      notch.push(W / 2 * Math.pow(k, .88) * (.42 + r() * .12));
    }
    const side = s => {
      const p = [];
      for (let i = 0; i < n; i++) {
        p.push([x0 + s * tipX[i], tipY[i] + tipX[i] * .1]);
        if (i < n - 1) p.push([x0 + s * notch[i], tipY[i] - body / n * .18]);
      }
      return p;
    };
    const L = side(-1), R = side(1);
    let d = `M${f1(x0)},${f1(top)}` + L.map(q => `L${f1(q[0])},${f1(q[1])}`).join('') +
      `L${f1(x0 - h * .04)},${f1(tipY[n - 1])}L${f1(x0 - h * .04)},${f1(base)}L${f1(x0 + h * .04)},${f1(base)}L${f1(x0 + h * .04)},${f1(tipY[n - 1])}` +
      R.reverse().map(q => `L${f1(q[0])},${f1(q[1])}`).join('') + 'Z';
    /* снег: полоска на верхнем крае каждой лапы, ближе к концу */
    let snow = '', star = '';
    const dots = [];
    for (let i = 0; i < n; i++) for (const sg of [-1, 1]) {
      if (r() < .22) continue;
      const a = i ? [x0 + sg * notch[i - 1], tipY[i - 1] - body / n * .18] : [x0, top], b = [x0 + sg * tipX[i], tipY[i] + tipX[i] * .1];
      const u0 = i ? .1 + r() * .25 : 0, u1 = .9 + r() * .1, th = Math.max(1.6, h * .036) * (.75 + r() * .6);
      const P = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const p0 = P(u0), p1 = P(u1), pm = P((u0 + u1) / 2);
      snow += `M${f1(p0[0])},${f1(p0[1] - .4)}L${f1(p1[0])},${f1(p1[1] - .4)}Q${f1(p1[0] - sg * 1.2)},${f1(p1[1] + th * 1.1)} ${f1(pm[0])},${f1(pm[1] + th * 1.6)}Q${f1(p0[0] + sg * .8)},${f1(p0[1] + th)} ${f1(p0[0])},${f1(p0[1] - .4)}Z`;
    }
    if (lights) star = `M${f1(x0)},${f1(top - h * .07)}` + [...Array(10)].map((_, k) => { const a = -Math.PI / 2 + (k + 1) * Math.PI / 5, rr = k % 2 ? h * .07 : h * .03; return `L${f1(x0 + Math.cos(a) * rr)},${f1(top + Math.sin(a) * rr)}`; }).join('') + 'Z';
    if (lights) for (let i = 1; i < n; i++) for (let j = 0; j < 2 + (i > 2); j++) {
      const q = (j + .5) / (2 + (i > 2)) * 2 - 1;
      dots.push([x0 + q * notch[i] * 1.25, tipY[i] - body / n * (.25 + r() * .3)]);
    }
    return { body: d, snow, dots, star };
  }

  /* ---------- снег: холст поверх фото, но под текстом ---------- */
  function snowfall(host, o) {
    if (calm.matches) return;
    const cv = document.createElement('canvas'); cv.className = o.page ? 'wsn-page' : 'wsn'; cv.setAttribute('aria-hidden', 'true');
    if (o.page) document.body.append(cv); else if (o.after && o.after.parentNode === host) o.after.after(cv); else host.prepend(cv);
    const ctx = cv.getContext('2d');
    const R = [[.8, 1.4], [1.5, 2.3], [2.4, 3.4]], V = [[13, 21], [24, 38], [40, 60]], A = [.6, .82, .95], WF = [.5, .8, 1.1];
    let W = 0, H = 0, dpr = 1, flakes = [], sprites = [], on = false, seen = false, raf = 0, last = 0, gust = 0, dark = null;
    const flake = (top) => { const q = Math.random(), L = q < .5 ? 0 : q < .84 ? 1 : 2, [a, b] = R[L], [va, vb] = V[L];
      return { L, r: a + Math.random() * (b - a), x: Math.random() * W, y: top ? -10 - Math.random() * 40 : Math.random() * H, v: va + Math.random() * (vb - va), s: 5 + Math.random() * 14, f: .4 + Math.random() * .9, p: Math.random() * 6.3 }; };
    const paint = () => {
      dark = night(); sprites = R.map(([, b]) => {
        const s = Math.ceil((b * 2 + 6) * dpr * 2), c = document.createElement('canvas'); c.width = c.height = s;
        const g = c.getContext('2d'), m = s / 2, rr = s / 2 - 3 * dpr;
        const gr = g.createRadialGradient(m, m, 0, m, m, rr);
        /* на светлом фоне белый снег не виден: снег всей страницы днём чуть голубой */
        const c0 = o.page && !dark ? '176,196,228' : '255,255,255';
        gr.addColorStop(0, `rgba(${c0},1)`); gr.addColorStop(.55, `rgba(${c0},.9)`); gr.addColorStop(1, `rgba(${c0},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(m, m, rr, 0, 7); g.fill(); return c;
      });
    };
    const ice = o.page && want('ice') ? Array.from({ length: narrow.matches ? 3 : 7 }, (_, i) => ({ im: crystal(i % 3 + 1), r: 7 + Math.random() * 5, x: Math.random() * innerWidth, y: Math.random() * innerHeight, v: 20 + Math.random() * 16, a: Math.random() * 6, w: (Math.random() - .5) * .7, f: .3 + Math.random() * .4, p: Math.random() * 6 })) : [];
    const size = () => {
      W = o.page ? innerWidth : host.clientWidth; H = o.page ? innerHeight : host.clientHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); paint();
      const n = Math.round(W * H / (narrow.matches ? o.phone : o.desk));
      while (flakes.length < n) flakes.push(flake(false)); flakes.length = n;
    };
    const frame = t => {
      raf = 0; if (!on) return;
      const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      if (dark !== night()) paint();
      const wind = 7 * Math.sin(t / 7000) + 5 * Math.sin(t / 2900 + 1) + gust; gust *= .97;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.v * dt; f.x += (Math.sin(f.p + t / 1000 * f.f) * f.s + wind * WF[f.L]) * dt;
        if (f.y > H + 6) Object.assign(f, flake(true));
        if (f.x < -8) f.x += W + 16; else if (f.x > W + 8) f.x -= W + 16;
        const s = sprites[f.L], d = f.r * 2 + 6 * (f.r / R[f.L][1]);
        ctx.globalAlpha = A[f.L] * (o.alpha || 1); ctx.drawImage(s, f.x - d / 2, f.y - d / 2, d, d);
      }
      /* среди снега несколько ледяных кристаллов, они медленно кружатся */
      for (const f of ice) {
        f.y += f.v * dt; f.x += (Math.sin(f.p + t / 1000 * f.f) * 16 + wind) * dt; f.a += f.w * dt;
        if (f.y > H + 20 || f.y < -40) { f.y = f.y < -40 ? H + 18 : -20; f.x = Math.random() * W; }
        if (f.x < -20) f.x += W + 40; else if (f.x > W + 20) f.x -= W + 40;
        if (!f.im.complete || !f.im.naturalWidth) continue;
        ctx.save(); ctx.globalAlpha = narrow.matches ? .55 : .75; ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.scale(.55 + .45 * Math.abs(Math.cos(f.p + t / 1000 * f.f)), 1);
        ctx.drawImage(f.im, -f.r, -f.r, f.r * 2, f.r * 2); ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    const go = () => { const want = seen && document.visibilityState === 'visible' && !calm.matches; if (want && !on) { on = true; last = 0; raf = requestAnimationFrame(frame); } else if (!want && on) { on = false; cancelAnimationFrame(raf); raf = 0; } };
    if (o.page) {
      seen = true; let sy = scrollY;
      /* при прокрутке снег немного уезжает вместе со страницей, как будто висит в воздухе */
      addEventListener('scroll', () => { const dy = scrollY - sy; sy = scrollY; for (const f of ice) f.y -= dy * .5; for (const f of flakes) { f.y -= dy * (.25 + f.L * .2); if (f.y < -10) f.y += H + 20; else if (f.y > H + 10) f.y -= H + 20; } }, { passive: true });
      let pt = 0; addEventListener('resize', () => { clearTimeout(pt); pt = setTimeout(size, 150); });
    } else new IntersectionObserver(e => { seen = e.some(x => x.isIntersecting); go(); }).observe(host);
    document.addEventListener('visibilitychange', go);
    calm.addEventListener && calm.addEventListener('change', () => { go(); if (calm.matches) ctx.clearRect(0, 0, W, H); });
    host.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') gust = Math.max(-45, Math.min(45, gust + e.movementX * .35)); }, { passive: true });
    let rt = 0; if (!o.page) new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(size, 120); }).observe(host);
    size(); if (o.page) go();
  }

  /* ---------- сугроб на верхнем краю табло ---------- */
  function snowcap(card, seed, pinsOn = true) {
    const draw = () => {
      const w = card.offsetWidth, r = rnd(seed); if (!w) return;
      /* верх сугроба — бугры, низ лежит на синей кромке, кое-где снег свисает каплями */
      const top = [[-5, 2]]; let x = 7;
      while (x < w - 10) { top.push([x, -(4 + r() * 8) * (x < 36 || x > w - 36 ? .55 : 1)]); x += 16 + r() * 28; }
      top.push([w + 5, 2]);
      const bot = [[w + 5, 2]];
      for (let x2 = w - 16; x2 > 12; x2 -= 26 + r() * 40) {
        if (r() < .4) { const dw = 3 + r() * 4, dh = 5 + r() * 7; bot.push([x2 + dw, 1.2], [x2, 1.5 + dh], [x2 - dw, 1.2]); }
        else bot.push([x2, .6 + r() * 1.2]);
      }
      bot.push([-5, 2]);
      const sv = card.querySelector(':scope > .wcap') || card.appendChild(document.createElementNS(NS, 'svg'));
      sv.setAttribute('class', 'wcap'); sv.setAttribute('aria-hidden', 'true'); sv.setAttribute('width', w + 12); sv.setAttribute('height', 40);
      sv.setAttribute('viewBox', `-6 -20 ${w + 12} 40`);
      /* координаты от внешнего края табло, а top и left считаются от внутреннего края рамки */
      sv.style.top = (-20 - card.clientTop) + 'px'; sv.style.left = (-6 - card.clientLeft) + 'px';
      /* бугорки снега на штырях, на которых висит табло */
      const pinY = card.clientTop - 20.5, pins = narrow.matches || !pinsOn ? [] : [72, w - 72];
      sv.innerHTML = `<defs><linearGradient id="wcap-g${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="wcap-hi"/><stop offset="1" class="wcap-lo"/></linearGradient></defs>` +
        `<path class="wcap-s" fill="url(#wcap-g${seed})" d="${smooth(top)}${smooth(bot, false)}Z"/>` + pins.map(p => `<ellipse class="wcap-s" fill="url(#wcap-g${seed})" cx="${p}" cy="${pinY}" rx="5.5" ry="3"/>`).join('');
    };
    onResize(card, draw); draw();
  }

  /* снег на листах расписания: листы перерисовываются при смене города и дня */
  function sheets() {
    const days = document.querySelector('#days'); if (!days) return;
    const put = () => days.querySelectorAll('.planner-sheet').forEach((c, i) => { if (!c.querySelector(':scope > .wcap')) snowcap(c, 70 + i, false); });
    new MutationObserver(put).observe(days, { childList: true }); put();
  }

  /* ---------- записка о праздниках ---------- */
  function note() {
    if (document.querySelector('.winter-note')) return;
    const fam = document.querySelector('.hero-family'), tab = document.querySelector('.hero .next');
    if (!fam) return;
    const n = document.createElement('div'); n.className = 'winter-note';
    n.innerHTML = '<p class="winter-note-title">Спокойных и трезвых праздников</p>' +
      '<p>Праздничные дни бывают трудными. Если тяжело, приходите на собрание или позвоните: ' +
      '<a href="tel:+74232967957"><span class="mk">+7&nbsp;(423)&nbsp;296-79-57</span></a>. Вы не одни.</p>';
    /* записка идёт после табло: на компьютере встаёт под него справа, на телефоне ближайшие собрания стоят выше неё */
    (tab || fam).after(n);
  }

  /* огоньки на ели ночной бухты: где они на картинке (в долях её ширины и высоты, %) */
  const BAY_LIGHTS = [[94.6,58.4],[93.4,61.7],[96.6,62.8],[94.1,63.3],[94.8,64.5],[93.5,65.7],[97.1,66.6],[93,68.9],[98,69.6],[94.1,69.8],[92,69.9],[92.8,71.4],[93.8,73.3],[98.3,73.9],[97.5,74.4],[92.5,75.1],[91.3,75.6],[93.4,75.7],[98.1,76.1],[94.2,76.2],[95.9,76.2],[90.6,76.5],[93.9,78.3],[93,79.6],[92,80.9],[95.1,82.3],[90.7,82.7],[93,82.7],[98.8,83.1],[86.5,83.4],[97.9,83.8],[97.3,84.9],[90.6,85.5],[92.2,86.7],[96.2,87],[90.1,87.4],[95.3,87.4],[94.3,87.7],[91.1,88.5],[93.5,88.5]];

  /* ---------- главная: бухта, снег, ёлочка на телефоне, табло ---------- */
  function hero() {
    const h = document.querySelector('.hero'); if (!h) return;
    const sea = h.querySelector('.hero-sea');
    if (sea && want('bay')) {
      const r = rnd(3), lit = div('wlit');
      lit.innerHTML = BAY_LIGHTS.map(([x, y]) => `<i style="left:${x}%;top:${y}%;--ph:${(r() * 3.2).toFixed(2)}s;--d:${(2.4 + r() * 2.4).toFixed(2)}s"></i>`).join('');
      sea.append(lit);
    }
    if (want('tree')) {
      const tree = new Image(); tree.className = 'wtree'; tree.alt = ''; tree.setAttribute('aria-hidden', 'true'); tree.decoding = 'async';
      tree.src = IMG + 'fir-decorated.webp'; (h.querySelector('h1') || h).append(tree);
    }
    if (want('snow')) snowfall(h, { after: sea, desk: 11000, phone: 15000 });
    const tab = h.querySelector('.next.tablo'); if (tab && want('cap')) snowcap(tab, 7);
    if (want('note')) { note(); const n = document.querySelector('.winter-note'); if (n && want('ball')) ball(n); }
  }


  /* ---------- иней по углам экрана, как на замёрзшем окне (узор: iney-a/b.webp, цвет в winter.css) ---------- */
  function frost() {
    if (document.querySelector('.wfr')) return;
    ['tl', 'tr', 'bl', 'br'].forEach(k => document.body.append(div('wfr wfr-' + k)));
  }

  /* ---------- объёмные ледяные снежинки на полях по бокам: при прокрутке плывут с разной скоростью ---------- */
  function sides() {
    if (document.querySelector('.wkr')) return;
    /* сторона, отступ от края, место по высоте, размер, скорость, номер картинки */
    const K = [['l', -22, .3, 104, .34, 1], ['l', 46, .56, 46, .16, 3], ['l', 6, .82, 74, .24, 2], ['r', 40, .26, 50, .18, 2], ['r', -26, .5, 112, .36, 3], ['r', 34, .78, 66, .25, 1]].map(([k, x, y, s, v, i]) => {
      const d = div('wkr'), im = crystal(i); im.alt = ''; d.append(im); d.style.cssText = `${k === 'l' ? 'left' : 'right'}:${x}px;width:${s}px;height:${s}px;--t:${Math.round(14 + s / 5)}s`; document.body.append(d);
      return { d, y, v, s };
    });
    let q = 0;
    const put = () => { q = 0; const H = innerHeight + 240; for (const k of K) { const y = ((k.y * innerHeight - scrollY * k.v + 120) % H + H) % H - 120; k.d.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; } };
    const ask = () => { if (!q) q = requestAnimationFrame(put); };
    if (!calm.matches) addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); put();
  }

  /* ---------- ёлочный шар с девизом на новый год ---------- */
  const WORDS = ['Только сегодня', 'Первым делом главное', 'Живи и давай жить другим', 'Тише едешь, дальше будешь', 'И это пройдёт',
    'Будь проще', 'Одного дня достаточно', 'Возвращайтесь, это работает', 'Делай, что можешь, и не беспокойся о том, чего не можешь', 'Мы вместе'];
  function ball(n) {
    if (n.querySelector('.wball')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wball';
    b.setAttribute('aria-label', 'Открыть ёлочный шар: слова на новый год');
    b.innerHTML = '<svg viewBox="0 0 60 84" aria-hidden="true"><path class="wball-s" d="M30 0v14"/><rect class="wball-cap" x="24" y="13" width="12" height="7" rx="1.5"/><circle class="wball-b" cx="30" cy="48" r="26"/><path class="wball-band" d="M5 44q25 9 50 0v8q-25 9-50 0z"/><circle class="wball-hi" cx="20" cy="38" r="6"/></svg>';
    const m = document.createElement('p'); m.className = 'wball-msg'; m.setAttribute('aria-live', 'polite'); m.hidden = true;
    let last = -1;
    b.addEventListener('click', () => {
      let i; do i = Math.floor(Math.random() * WORDS.length); while (i === last && WORDS.length > 1); last = i;
      m.innerHTML = 'Слова на новый год: <b></b>'; m.querySelector('b').textContent = '«' + WORDS[i] + '»';
      m.hidden = false; b.classList.remove('is-open'); void b.offsetWidth; b.classList.add('is-open');
    });
    n.append(b, m);
  }

  /* ---------- доска объявлений: гирлянда по раме, бумажные снежинки ---------- */
  function board(b) {
    if (b.querySelector(':scope > .wg-board')) return;
    /* снег на верхнем крае бумажек доски */
    if (want('cap')) b.querySelectorAll('.dk-note, .dk-poster, .dk-card').forEach((c, i) => snowcap(c, 40 + i, false));
    const g = div('wg wg-board'); b.append(g);
    hang(g, () => ({ span: narrow.matches ? 160 : 290, sag: narrow.matches ? 15 : 26, per: narrow.matches ? 4 : 6, y0: 7, seed: 31, drop: 1.4, fluff: narrow.matches ? 8 : 11, ball: narrow.matches ? 5.5 : 8.5 }));
    /* по углам рамы еловые ветки с шарами, бантом и мишурой (ChatGPT) */
    [['corner-rich', 'wcorner wc-r'], ['corner-left', 'wcorner wc-l']].forEach(([f, c]) => { const im = new Image(); im.className = c; im.alt = ''; im.loading = 'lazy'; im.setAttribute('aria-hidden', 'true'); im.src = IMG + f + '.webp'; b.append(im); });
  }
  function boards() {
    document.querySelectorAll('.doska').forEach(board);
    ['home-event-list', 'doska-list'].forEach(id => { const n = document.getElementById(id); if (n) new MutationObserver(() => n.querySelectorAll('.doska').forEach(board)).observe(n, { childList: true }); });
  }

  /* ---------- ёлки над подвалом: рощицы с просветами, дальние ниже и бледнее ---------- */
  function forest(foot) {
    if (foot.querySelector(':scope > .wf')) return;
    const box = div('wf'); foot.prepend(box);
    const draw = () => {
      const W = box.clientWidth; if (!W) return;
      const r = rnd(5), H = narrow.matches ? 66 : 104, base = H + 3;
      const back = [], front = [];
      let lights = '', x = -20, i = 0;
      while (x < W + 30) {
        const grove = (narrow.matches ? 3 : 2) + Math.floor(r() * 4);
        for (let g = 0; g < grove && x < W + 30; g++, i++) {
          const far = r() < .45, big = !far && r() < .3;
          const h = (far ? .3 + r() * .22 : big ? .74 + r() * .26 : .42 + r() * .3) * H;
          const f = fir(x, base - (far ? 2 : 0), h, 200 + i, big && r() < .55);
          (far ? back : front).push(f);
          f.dots.forEach(([dx, dy], j) => { lights += `<circle class="wfl wb-${COLORS[(i + j) % 5]}" cx="${f1(dx)}" cy="${f1(dy)}" r="${narrow.matches ? 1.4 : 1.8}" style="--ph:${(r() * 3.6).toFixed(2)}s"/>`; });
          x += h * (.3 + r() * .34);
        }
        x += (narrow.matches ? 18 : 70) + r() * (narrow.matches ? 46 : 220);
      }
      const join = (a, k) => a.map(f => f[k]).join('');
      box.innerHTML = `<svg width="${W}" height="${H + 4}" viewBox="0 0 ${W} ${H + 4}" aria-hidden="true">` +
        `<path class="wf-b wf-far" d="${join(back, 'body')}"/><path class="wf-s wf-far" d="${join(back, 'snow')}"/>` +
        `<path class="wf-b" d="${join(front, 'body')}"/><path class="wf-s" d="${join(front, 'snow')}"/>${lights}<path class="wfs" d="${join(front, 'star')}"/></svg>`;
    };
    onResize(box, draw); draw();
  }

  /* ---------- венок на двери в разделе «Впервые здесь» ---------- */
  function wreath() {
    const leaf = document.querySelector('.door-leaf'); if (!leaf || leaf.querySelector('.wwreath')) return;
    const r = rnd(17), G = ['#1d4a37', '#2a6448', '#357553', '#22553f', '#3f8460'], P = (a, rr) => [50 + Math.cos(a) * rr, 47 + Math.sin(a) * rr];
    let needles = '', snow = '', deco = '';
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2, rr = 31 + (r() + r() + r() - 1.5) * 9, [x, y] = P(a, rr), t = a + Math.PI / 2 + (r() - .5) * 1.6, l = 4.5 + r() * 4.5;
      needles += `<path d="M${f1(x - Math.cos(t) * l / 2)},${f1(y - Math.sin(t) * l / 2)}L${f1(x + Math.cos(t) * l / 2)},${f1(y + Math.sin(t) * l / 2)}" stroke="${G[i % 5]}"/>`;
      if (Math.sin(a) < -.15 && r() < .2) snow += `<circle cx="${f1(x)}" cy="${f1(y - 1)}" r="${f1(.9 + r() * 1.3)}"/>`;
    }
    [[-2.3, 0], [-1.2, 1], [-.2, 0], [.75, 1], [2.6, 0], [3.6, 1], [4.4, 0]].forEach(([a, k]) => {
      for (let j = 0; j < 3; j++) { const [x, y] = P(a + (j - 1) * .09, 31 + (j % 2 ? 4 : -3)); deco += k ? `<circle class="wwb" cx="${f1(x)}" cy="${f1(y)}" r="2.6"/>` : `<circle class="wwr" cx="${f1(x)}" cy="${f1(y)}" r="2.1"/>`; }
    });
    const bow = '<g class="wwbow"><path d="M50,80 C40,70 29,72 31,80 C33,87 43,85 50,80Z"/><path d="M50,80 C60,70 71,72 69,80 C67,87 57,85 50,80Z"/>' +
      '<path d="M48,81 L41,97 L45,95 L47,99 L50,82Z"/><path d="M52,81 L59,97 L55,95 L53,99 L50,82Z"/><ellipse cx="50" cy="80.5" rx="4.2" ry="3.6"/></g>';
    const n = document.createElement('span'); n.className = 'wwreath'; n.setAttribute('aria-hidden', 'true');
    n.innerHTML = `<svg viewBox="0 0 100 100"><g class="wwn" fill="none" stroke-width="2.1" stroke-linecap="round">${needles}</g><g class="wws">${snow}</g>${deco}${bow}</svg>`;
    leaf.append(n);
  }

  /* ---------- при переходе в ночь огоньки загораются по очереди ---------- */
  function lightUp() {
    if (calm.matches) return;
    const h = innerHeight;
    document.querySelectorAll('.wb').forEach(b => {
      const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > h) return;
      b.animate([{ filter: 'brightness(.25) saturate(.4)' }, { filter: 'brightness(1.6)', offset: .5 }, { filter: 'none' }],
        { duration: 700, delay: 380 + r.left / innerWidth * 900 + r.top / h * 500, easing: 'ease-out', fill: 'backwards' });
    });
  }

  function start() {
    /* на страницах городов под шапкой строка «Главная › Города»: гирлянда висит под ней, чтобы не закрывать слова */
    const head = document.querySelector('.city-crumbs') || document.querySelector('header.top');
    if (head && want('garland')) { const g = div('wg wg-head'); head.append(g); hang(g, () => narrow.matches ? { span: 125, sag: 7, per: 4, y0: 1, seed: 11, fluff: 10, thick: 8, ball: 5 } : { span: 185, sag: 11, per: 5, y0: 1, seed: 11, fluff: 14.5, thick: 9, ball: 7 }); }
    hero();
    /* лёгкий снег на всю страницу: редкий, мелкий, мимо кликов */
    if (want('snow')) snowfall(document.body, { page: true, desk: 26000, phone: 30000, alpha: .75 });
    if (want('cap')) sheets();
    if (want('board')) boards();
    if (want('wreath')) wreath();
    if (want('frost')) frost();
    if (want('ice')) sides();
    const ch = document.querySelector('.city-hero'); if (ch && want('snow')) snowfall(ch, { desk: 12000, phone: 16000 });
    const foot = document.querySelector('body > footer, footer.city-footer, footer'); if (foot && want('forest')) forest(foot);
    let was = night();
    new MutationObserver(() => { const n = night(); if (n && !was) lightUp(); was = n; }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
