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
