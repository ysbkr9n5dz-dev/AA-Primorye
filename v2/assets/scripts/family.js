/* Раздел «Близким»: группы и телефоны Ал-Анон из content/contacts.json (правятся в админке). */
(() => {
  const data = (window.AA_CONTENT || {}).contacts || {};
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const shown = list => (list || []).filter(i => !i.hidden);

  const aa = shown(data.phones)[0], aaBox = document.getElementById('family-aa-phone');
  if (aa && aaBox) { const a = el('a', null, aa.value); a.href = aa.href; aaBox.append(a); if (aa.label) aaBox.append(el('span', null, ' · ' + aa.label)); }

  const box = document.getElementById('family-groups');
  if (box) {
    const byCity = new Map();
    shown(data.alanon).forEach(g => { if (!byCity.has(g.city)) byCity.set(g.city, []); byCity.get(g.city).push(g); });
    byCity.forEach((groups, city) => {
      const sec = el('div', 'family-city'); sec.append(el('h4', null, city));
      groups.forEach(g => {
        const card = el('article', 'family-group');
        card.append(el('p', 'fg-name', 'Группа ' + g.name), el('p', 'fg-when', g.when), el('p', 'fg-addr', g.address));
        if (g.entry) card.append(el('p', 'fg-entry', g.entry));
        const route = el('a', 'fg-route', 'Построить маршрут');
        route.href = 'https://2gis.ru/search/' + encodeURIComponent(city + ', ' + g.address);
        route.target = '_blank'; route.rel = 'noopener';
        card.append(route); sec.append(card);
      });
      box.append(sec);
    });
  }

  const ph = document.getElementById('family-phones');
  if (ph) shown(data.alanonPhones).forEach(p => {
    const c = el('div', 'pcard'); c.append(el('span', null, p.label));
    const a = el('a', null, p.value); a.href = p.href; c.append(a);
    if (p.note) c.append(el('em', null, p.note));
    ph.append(c);
  });
})();
