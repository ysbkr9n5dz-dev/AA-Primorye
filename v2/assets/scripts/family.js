/* Раздел «Близким»: группы и телефоны Ал-Анон из content/contacts.json (правятся в админке). */
(() => {
  const data = (window.AA_CONTENT || {}).contacts || {};
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const mk = (a, text) => { const s = document.createElement('span'); s.className = 'mk'; s.textContent = text; a.append(s); return a; };
  const shown = list => (list || []).filter(i => !i.hidden);

  /* телефон АА — в шаге «Дайте наш номер» и в кнопке наверху */
  const aa = shown(data.phones)[0];
  if (aa) {
    const box = document.getElementById('family-aa-phone');
    if (box) { const a = mk(el('a'), aa.value); a.href = aa.href; box.append(a); }
    const call = document.getElementById('family-aa-call'); if (call) call.href = aa.href;
  }

  /* группы Ал-Анон — строками, как в расписании */
  const list = document.getElementById('family-groups');
  if (list) shown(data.alanon).forEach(g => {
    const row = el('div', 'fa-row');
    row.append(el('span', 'fa-c', g.city), el('span', 'fa-w', g.when), el('span', 'fa-n', g.name));
    const ad = el('span', 'fa-a', g.address); if (g.entry) ad.append(el('small', null, g.entry)); row.append(ad);
    const route = mk(el('a', 'fa-m'), 'Маршрут');
    route.href = 'https://2gis.ru/search/' + encodeURIComponent(g.city + ', ' + g.address); route.target = '_blank'; route.rel = 'noopener';
    row.append(route); list.append(row);
  });

  /* телефоны Ал-Анон */
  const phones = shown(data.alanonPhones);
  const ph = document.getElementById('family-phones');
  if (ph) phones.forEach(p => {
    const c = el('div', 'fa-ph'); c.append(el('small', null, p.label));
    const a = el('a', null, p.value); a.href = p.href; c.append(a);
    if (p.note) c.append(el('em', null, p.note));
    ph.append(c);
  });
  /* на телефоне — кнопка «Позвонить в Ал-Анон», прилипает к низу, пока виден блок Ал-Анон */
  const sticky = document.getElementById('family-alanon-call');
  if (sticky && phones[0]) { const a = el('a', 'btn primary', 'Позвонить в Ал-Анон'); a.href = phones[0].href; sticky.append(a); }

  /* «Группы ниже» — плавно к блоку Ал-Анон, не меняя адрес раздела */
  document.querySelectorAll('#family [data-scroll]').forEach(a => a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }));
})();
