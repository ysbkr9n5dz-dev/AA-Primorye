/* Онлайн-собрания ДОРИ: данные из dori.php (кэш календаря aadori.ru), время уже по Владивостоку. */
(() => {
  const box = document.getElementById('dori'); if (!box) return;
  const list = box.querySelector('.dori-list'), tabs = box.querySelector('.dori-days');
  const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const vlNow = () => { const p = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Vladivostok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date()); return p.replace(' ', 'T'); };
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  let items = [], day = '';
  function render() {
    const now = vlNow(); list.innerHTML = '';
    const rows = items.filter(i => i.s.slice(0, 10) === day && i.e > now);
    if (!rows.length) { list.append(el('p', 'dori-empty', 'На этот день собраний больше нет — выберите другой день.')); return; }
    rows.forEach(i => {
      const live = i.s <= now && i.e > now;
      const r = el('a', 'dori-row' + (live ? ' live' : '')); r.href = i.u; r.target = '_blank'; r.rel = 'noopener';
      r.setAttribute('aria-label', i.t + ', ' + i.s.slice(11) + ', открыть на сайте ДОРИ');
      const tm = el('span', 'dori-time', i.s.slice(11) + '–' + i.e.slice(11));
      const nm = el('span', 'dori-name', i.t);
      const meta = el('span', 'dori-meta'); if (live) meta.append(el('b', 'dori-live', 'идёт сейчас')); if (i.p) meta.append(el('span', 'dori-plat', i.p));
      r.append(tm, nm, meta, el('span', 'dori-go', 'Подключиться ↗')); list.append(r);
    });
  }
  function build() {
    const now = vlNow(), days = [...new Set(items.filter(i => i.e > now).map(i => i.s.slice(0, 10)))].slice(0, 7);
    tabs.innerHTML = '';
    days.forEach((d, k) => {
      const dt = new Date(d + 'T12:00:00'), b = el('button', 'dori-day', k === 0 && d === now.slice(0, 10) ? 'Сегодня' : WD[dt.getDay()] + ' ' + dt.getDate());
      b.type = 'button'; b.setAttribute('aria-pressed', String(k === 0));
      b.onclick = () => { day = d; tabs.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); };
      tabs.append(b);
    });
    day = days[0] || ''; render();
  }
  fetch('dori.php', {cache: 'no-cache'}).then(r => r.json()).then(d => { items = d.items || []; if (!items.length) throw 0; box.hidden = false; build(); setInterval(render, 60000); }).catch(() => { box.hidden = true; });
})();
