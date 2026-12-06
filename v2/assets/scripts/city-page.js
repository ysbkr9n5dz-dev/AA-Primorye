/* Страница города: отметки «идёт сейчас» / прошедшие, ближайшее собрание, меню и увеличение фото.
   Расписание приходит готовым с сервера (seo.php) — скрипт только освежает его по часам. */
(() => {
  const H = 3600e3;
  const vlDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Vladivostok' }).format(new Date());

  const week = document.getElementById('week');
  function tick() {
    if (week && week.dataset.today && week.dataset.today !== vlDate()) { if (!document.hidden) location.reload(); return; }
    const now = Date.now();
    let next = null;
    document.querySelectorAll('.city-meeting[data-start]').forEach(row => {
      const t = +row.dataset.start * 1000;
      row.classList.toggle('is-past', t + H < now);
      row.classList.toggle('is-live', t <= now && now < t + H);
      if (!next && t + H > now && row.dataset.format !== 'online') next = row;
    });
    const when = document.getElementById('next-when'), info = document.getElementById('next-info'), go = document.getElementById('next-go');
    if (next && when && info) {
      const day = next.closest('.city-day').querySelector('h3').textContent;
      const live = next.classList.contains('is-live');
      when.textContent = (live ? 'Идёт сейчас' : day) + ' · ' + next.querySelector('time').textContent;
      const src = next.querySelector('.city-meeting-info');
      info.replaceChildren(src.querySelector('h3').cloneNode(true), src.querySelector('.city-muted')?.cloneNode(true) || '');
      const a = next.querySelector('.city-meeting-actions a[href^="#g-"]');
      if (go && a) go.href = a.getAttribute('href');
    }
  }
  tick();
  setInterval(tick, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  /* значки нижней панели — те же, что на главной (script-6.js) */
  const icons = { home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>', schedule:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h3m3 0h3"/>',
    newcomer:'<path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h9A1.5 1.5 0 0 1 17 4.5V21M3 21h18"/><path d="M17 7l3 1.2V21"/><path d="M13.5 12.5h.01"/>', about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
    online:'<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M1 21h22"/>' };
  document.querySelectorAll('.mobile-nav a').forEach(a => { const k = a.hash.slice(1), sp = a.querySelector('span'); if (sp && icons[k]) sp.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`; });
  document.getElementById('menu-close')?.addEventListener('click', () => document.getElementById('site-menu')?.close());

  /* меню «Меню» в нижней панели */
  const more = document.querySelector('.mobile-nav .nav-more');
  const menu = document.getElementById('site-menu');
  if (more && menu && menu.showModal) {
    more.addEventListener('click', () => { menu.showModal(); more.setAttribute('aria-expanded', 'true'); });
    menu.addEventListener('close', () => more.setAttribute('aria-expanded', 'false'));
    menu.addEventListener('click', e => {
      if (e.target.closest('a')) return menu.close();
      if (e.target === menu) {
        const r = menu.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) menu.close();
      }
    });
  }

  /* Просмотр фото: листание кнопками, свайпом влево-вправо и стрелками клавиатуры,
     закрытие — ×, Esc или свайп вниз (фото уезжает за пальцем, фон гаснет). */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lb = document.createElement('dialog');
  lb.className = 'gv'; lb.setAttribute('aria-label', 'Просмотр фото');
  lb.innerHTML = '<div class="gv-bg"></div><div class="gv-track"></div><div class="gv-top"><span class="gv-cap"></span><button type="button" class="gv-x" aria-label="Закрыть">×</button></div>'
    + '<button type="button" class="gv-nav gv-prev" aria-label="Предыдущее фото">‹</button><button type="button" class="gv-nav gv-next" aria-label="Следующее фото">›</button><div class="gv-dots"></div>';
  document.body.append(lb);
  const track = lb.querySelector('.gv-track'), bg = lb.querySelector('.gv-bg'), cap = lb.querySelector('.gv-cap'), dots = lb.querySelector('.gv-dots');
  let list = [], cur = 0, title = '', W = 0;
  const T = reduce ? 'none' : 'transform .32s cubic-bezier(.22,1,.36,1)';
  function place(dx = 0, dy = 0, anim = true) {
    track.style.transition = anim ? T : 'none';
    track.style.transform = `translate3d(${-cur * W + dx}px,${dy}px,0)`;
    const k = Math.min(Math.abs(dy) / 300, 1);
    bg.style.transition = anim ? (reduce ? 'none' : 'opacity .32s') : 'none';
    bg.style.opacity = String(1 - k * .85);
    track.style.scale = dy ? String(1 - k * .12) : '';
  }
  function info() {
    cap.textContent = (title ? title + ' · ' : '') + (cur + 1) + ' из ' + list.length;
    lb.querySelector('.gv-prev').hidden = cur === 0; lb.querySelector('.gv-next').hidden = cur === list.length - 1;
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur));
  }
  function go(k) { cur = Math.max(0, Math.min(list.length - 1, cur + k)); place(); info(); }
  function open(photos, start, name) {
    list = photos; cur = start || 0; title = name || '';
    track.replaceChildren(...list.map(src => { const f = document.createElement('div'); f.className = 'gv-slide'; const im = new Image(); im.src = src; im.alt = ''; im.draggable = false; f.append(im); return f; }));
    dots.replaceChildren(...list.map(() => document.createElement('i'))); dots.hidden = list.length < 2;
    lb.showModal(); W = lb.clientWidth; place(0, 0, false); info();
    if (!reduce) lb.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }
  function close(down) {
    if (!lb.open) return;
    if (reduce) return lb.close();
    if (down) { track.style.transition = 'transform .25s ease-in'; track.style.transform = `translate3d(${-cur * W}px,${innerHeight}px,0)`; bg.style.transition = 'opacity .25s'; bg.style.opacity = '0'; setTimeout(() => lb.close(), 230); }
    else lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = () => lb.close();
  }
  lb.querySelector('.gv-x').onclick = () => close();
  lb.querySelector('.gv-prev').onclick = () => go(-1);
  lb.querySelector('.gv-next').onclick = () => go(1);
  lb.addEventListener('cancel', e => { e.preventDefault(); close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
  addEventListener('resize', () => { if (lb.open) { W = lb.clientWidth; place(0, 0, false); } });
  /* пальцем: сначала решаем направление — по горизонтали листаем, вниз закрываем */
  let sx = 0, sy = 0, dir = '', t0 = 0, down = false;
  track.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; dir = ''; t0 = Date.now(); track.setPointerCapture(e.pointerId); });
  track.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!dir && Math.hypot(dx, dy) > 8) dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (dir === 'x') place((cur === 0 && dx > 0) || (cur === list.length - 1 && dx < 0) ? dx / 3 : dx, 0, false);
    if (dir === 'y') place(0, Math.max(0, dy), false);
  });
  const end = e => {
    if (!down) return; down = false;
    const dx = e.clientX - sx, dy = e.clientY - sy, fast = Date.now() - t0 < 250;
    if (dir === 'x' && (Math.abs(dx) > W * .18 || (fast && Math.abs(dx) > 30))) go(dx < 0 ? 1 : -1);
    else if (dir === 'y' && (dy > 120 || (fast && dy > 50))) close(true);
    else if (!dir && e.type === 'pointerup' && document.elementsFromPoint(e.clientX, e.clientY).every(n => n.tagName !== 'IMG')) close();
    else place();
  };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  document.addEventListener('click', e => {
    const b = e.target.closest('.gph[data-gallery]'); if (!b) return;
    try { open(JSON.parse(b.dataset.gallery), +b.dataset.i || 0, b.dataset.title); } catch (_) {}
  });

  /* переход по #g-<id> из 2ГИС/Яндекса — подсветить карточку группы */
  if (/^#g-/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView({ block: 'start' });
})();
