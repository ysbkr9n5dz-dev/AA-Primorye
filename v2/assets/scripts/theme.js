/* Светлая и тёмная тема. Подключается в <head> без defer: тема ставится до первой отрисовки.
   Пока человек не нажимал кнопку, сайт следует теме телефона или компьютера (FOLLOW).
   Выбор хранится, только если отличается от того, что было бы и так. */
(() => {
  const FOLLOW = true, KEY = 'aa-theme';
  const root = document.documentElement;
  const sys = matchMedia('(prefers-color-scheme: dark)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const saved = () => { try { const v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : ''; } catch (e) { return ''; } };
  const usual = () => FOLLOW && sys.matches ? 'dark' : 'light';
  /* читалка открывается в рамке внутри сайта и берёт тему у него */
  const outer = () => { try { return parent !== window && parent.document.documentElement.dataset.theme || ''; } catch (e) { return ''; } };
  let running = null, lit = [];

  function paint(t) {
    root.dataset.theme = t;
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = t === 'dark' ? '#101a30' : '#1c3b7d';
    document.querySelectorAll('[data-theme-toggle]').forEach(b => b.setAttribute('aria-pressed', t === 'dark'));
    document.querySelectorAll('aa-speakers').forEach(e => e.toggleAttribute('data-dark', t === 'dark'));
  }

  /* Огни: когда граница ночи проходит мимо, табло, дверь, полка и точки на карте загораются.
     timeAt — момент, в который граница дойдёт до доли p высоты экрана; кривая та же, что в theme.css. */
  const TIME = 1400, LAMPS = '.tb-clockf,.tb-flap,.tb-row.is-live,.agenda-meeting.is-live,.orow.live,.city-meeting.is-live,.door-scene,.book-shelf,.mp-dot,.reading-sea-mark,.fh';
  const bez = (u, a, b) => 3 * u * (1 - u) * (1 - u) * a + 3 * u * u * (1 - u) * b + u * u * u;
  function timeAt(p) {
    let a = 0, b = 1;
    for (let i = 0; i < 16; i++) { const u = (a + b) / 2; bez(u, .05, 1) < (p + .224) / 1.56 ? a = u : b = u; }
    return TIME * bez(a, .45, .35);
  }
  function lamps() {
    const h = innerHeight;
    document.querySelectorAll(LAMPS).forEach(e => {
      const r = e.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > h) return;
      lit.push(e.animate([{ filter: 'brightness(.3) saturate(.5)' }, { filter: 'brightness(1.35) saturate(1.1)', offset: .4 }, { filter: 'brightness(.88) saturate(1)', offset: .55 }, { filter: 'brightness(1) saturate(1)' }],
        { duration: 750, delay: timeAt(Math.min(1, Math.max(0, r.top + Math.min(r.height, 200) / 2) / h)) + 40 + lit.length % 5 * 45, fill: 'backwards', easing: 'ease-out', composite: 'add' }));
    });
  }

  function change(t, from) {
    if (t === root.dataset.theme) return;
    if (running) running.skipTransition();
    lit.forEach(a => a.cancel()); lit = [];
    if (calm.matches || outer() || document.visibilityState !== 'visible') return paint(t);
    if (!document.startViewTransition) {
      root.classList.add('theme-fade'); paint(t);
      return void setTimeout(() => root.classList.remove('theme-fade'), 700);
    }
    const line = document.createElement('div');
    line.className = 'theme-line'; line.setAttribute('aria-hidden', 'true');
    root.style.setProperty('--sun', (from && from.width ? Math.round((from.left + from.width / 2) / innerWidth * 100) : 80) + '%');
    root.dataset.themeMove = t === 'dark' ? 'dusk' : 'dawn';
    const vt = running = document.startViewTransition(() => { paint(t); document.body.append(line); if (t === 'dark') lamps(); });
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).then(() => { line.remove(); if (running === vt) { running = null; delete root.dataset.themeMove; } });
  }

  function toggle(e) {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark', b = e.currentTarget;
    try { t === usual() ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t); } catch (err) {}
    change(t, (b.closest('dialog') ? document.querySelector('.theme-btn') : b).getBoundingClientRect());
  }

  paint(outer() || saved() || usual());
  sys.addEventListener('change', () => { if (!saved()) change(usual()); });
  addEventListener('storage', e => { if (e.key === KEY) change(saved() || usual()); });
  addEventListener('pageshow', e => { if (e.persisted) paint(saved() || usual()); });
  document.addEventListener('DOMContentLoaded', () => {
    paint(root.dataset.theme);
    document.querySelectorAll('[data-theme-toggle]').forEach(b => b.addEventListener('click', toggle));
  });
})();
