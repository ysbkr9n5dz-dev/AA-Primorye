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
      const live = t <= now && now < t + H;
      row.classList.toggle('is-live', live);
      if (live) { row.style.setProperty('--live', (now - t) / H); row.querySelector('time').dataset.left = 'идёт, ещё ' + Math.ceil((t + H - now) / 60e3) + '\u00a0мин'; }
      if (!next && t + H > now && row.dataset.format !== 'online') next = row;
    });
    const when = document.getElementById('next-when'), info = document.getElementById('next-info'), go = document.getElementById('next-go');
    if (next && when && info) {
      const day = next.closest('.city-day').querySelector('h3').textContent;
      const live = next.classList.contains('is-live');
      when.textContent = (live ? 'Идёт сейчас' : day) + ', ' + next.querySelector('time').textContent;
      const src = next.querySelector('.city-meeting-info');
      info.replaceChildren(src.querySelector('h3').cloneNode(true), src.querySelector('.city-muted')?.cloneNode(true) || '');
      const a = next.querySelector('.city-meeting-info h3 a');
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

  /* Просмотр фото. Листание — родная прокрутка браузера с «примагничиванием» (scroll-snap):
     так свайп влево-вправо одинаково надёжно работает на iPhone и Android.
     Свайп вниз — закрывает (фото уезжает за пальцем, фон гаснет). Ещё: ‹ ›, стрелки, ×, Esc. */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lb = document.createElement('dialog');
  lb.className = 'gv'; lb.setAttribute('aria-label', 'Просмотр фото');
  lb.innerHTML = '<div class="gv-bg"></div><div class="gv-stage"><div class="gv-track"></div></div><div class="gv-top"><span class="gv-cap"></span><button type="button" class="gv-x" aria-label="Закрыть">×</button></div>'
    + '<button type="button" class="gv-nav gv-prev" aria-label="Предыдущее фото">‹</button><button type="button" class="gv-nav gv-next" aria-label="Следующее фото">›</button><div class="gv-dots"></div>';
  document.body.append(lb);
  const stage = lb.querySelector('.gv-stage'), track = lb.querySelector('.gv-track'), bg = lb.querySelector('.gv-bg'), cap = lb.querySelector('.gv-cap'), dots = lb.querySelector('.gv-dots');
  let list = [], cur = 0, title = '';
  function info() {
    cap.textContent = (title ? title + ', ' : '') + (cur + 1) + ' из ' + list.length;
    lb.querySelector('.gv-prev').hidden = cur === 0; lb.querySelector('.gv-next').hidden = cur === list.length - 1;
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur));
  }
  const to = (i, smooth = true) => { cur = Math.max(0, Math.min(list.length - 1, i)); track.scrollTo({ left: cur * track.clientWidth, behavior: smooth && !reduce ? 'smooth' : 'auto' }); info(); };
  track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== cur && i >= 0 && i < list.length) { cur = i; info(); } }, { passive: true });
  function drag(dy, anim) {
    const k = Math.min(Math.max(dy, 0) / 300, 1);
    stage.style.transition = bg.style.transition = anim && !reduce ? 'transform .3s cubic-bezier(.22,1,.36,1), opacity .3s' : 'none';
    stage.style.transform = dy ? `translate3d(0,${dy}px,0) scale(${1 - k * .12})` : '';
    bg.style.opacity = String(1 - k * .85);
  }
  function open(photos, start, name) {
    list = photos; title = name || '';
    track.replaceChildren(...list.map(src => { const f = document.createElement('div'); f.className = 'gv-slide'; const im = new Image(); im.src = src; im.alt = ''; im.draggable = false; f.append(im); return f; }));
    dots.replaceChildren(...list.map(() => document.createElement('i'))); dots.hidden = list.length < 2;
    drag(0, false); lb.showModal(); document.documentElement.style.overflow = 'hidden';
    to(start || 0, false);
    if (!reduce) lb.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }
  function close(down) {
    if (!lb.open) return;
    const done = () => { lb.close(); drag(0, false); };
    if (reduce) return done();
    if (down) { stage.style.transition = bg.style.transition = 'transform .25s ease-in, opacity .25s'; stage.style.transform = `translate3d(0,${innerHeight}px,0)`; bg.style.opacity = '0'; setTimeout(done, 230); }
    else lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = done;
  }
  lb.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  lb.querySelector('.gv-x').onclick = () => close();
  lb.querySelector('.gv-prev').onclick = () => to(cur - 1);
  lb.querySelector('.gv-next').onclick = () => to(cur + 1);
  lb.addEventListener('cancel', e => { e.preventDefault(); close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); to(cur - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); to(cur + 1); } });
  addEventListener('resize', () => { if (lb.open) to(cur, false); });
  /* вертикальный жест: браузер его не забирает (touch-action: pan-x), ведём фото пальцем сами.
     Горизонтальный жест браузер берёт себе и присылает pointercancel — тогда просто сбрасываем. */
  let p = null;
  track.addEventListener('pointerdown', e => { p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), dir: '' }; });
  track.addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.dir && Math.hypot(dx, dy) > 10) p.dir = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
    if (p.dir === 'y') drag(dy, false);
  });
  const end = e => {
    if (!p || e.pointerId !== p.id) return;
    const dy = e.clientY - p.y, dx = e.clientX - p.x, fast = Date.now() - p.t < 250, dir = p.dir; p = null;
    if (e.type === 'pointercancel') return drag(0, true);
    if (dir === 'y' && (dy > 110 || (fast && dy > 45))) return close(true);
    if (dir === 'y') return drag(0, true);
    if (!dir && Math.hypot(dx, dy) < 10 && document.elementsFromPoint(e.clientX, e.clientY).every(n => n.tagName !== 'IMG')) close();
  };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);

  document.addEventListener('click', e => {
    const b = e.target.closest('.gph[data-gallery]'); if (!b) return;
    try { open(JSON.parse(b.dataset.gallery), +b.dataset.i || 0, b.dataset.title); } catch (_) {}
  });

  /* старые ссылки вида /vladivostok/#g-<id> (2ГИС, Яндекс) — на страницу группы */
  { const m = location.hash.match(/^#g-([a-z0-9-]+)$/); if (m) location.replace('/gruppa/' + m[1] + '/'); }
})();
