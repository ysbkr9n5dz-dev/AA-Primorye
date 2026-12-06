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

  /* фото входа — во весь экран по нажатию */
  document.addEventListener('click', e => {
    const img = e.target.closest('img[data-zoom]');
    if (!img) return;
    const d = document.createElement('dialog');
    d.style.cssText = 'border:0;padding:0;background:transparent;max-width:96vw;max-height:94vh';
    d.innerHTML = '<img alt="" style="display:block;max-width:96vw;max-height:94vh;border-radius:6px">';
    d.firstChild.src = img.src; d.firstChild.alt = img.alt;
    d.addEventListener('click', () => d.close());
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  });

  /* переход по #g-<id> из 2ГИС/Яндекса — подсветить карточку группы */
  if (/^#g-/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView({ block: 'start' });
})();
