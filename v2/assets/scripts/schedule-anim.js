/* Движение в расписании: плашка переезжает к выбранной кнопке, число собраний перелистывается,
   листы и строки сдвигаются на новые места, полоса показывает, сколько собрание уже идёт.
   Подключается до script-3.js: renderDays() зовёт ScheduleAnim.snap() и ScheduleAnim.play(). */
window.ScheduleAnim = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.22,1,.36,1)', HOUR = 3600e3;
  const still = () => reduced.matches || document.hidden;
  const $ = s => document.querySelector(s);

  /* ---------- список ---------- */
  function snap() {
    const at = new Map();
    document.querySelectorAll('#days [data-key]').forEach(n => at.set(n.dataset.key, n.getBoundingClientRect().top));
    return at;
  }
  const enter = n => n.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
  function shift(n, dy) {
    if (Math.abs(dy) < 1) return;
    dy = Math.max(-innerHeight, Math.min(innerHeight, dy));
    n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: EASE });
  }
  function play(before) {
    live(); count();
    if (!before || !before.size || still() || !$('#days').offsetHeight) return;
    /* сначала замеры, потом анимации: иначе сдвиг листа исказит места строк */
    const plan = [...document.querySelectorAll('#days .planner-sheet')].map(sheet => {
      const top = sheet.getBoundingClientRect().top, old = before.get(sheet.dataset.key);
      return { sheet, dy: old === undefined ? null : old - top, rows: [...sheet.querySelectorAll('[data-key]')].map(row => {
        const was = before.get(row.dataset.key);
        return { row, dy: was === undefined ? null : was - row.getBoundingClientRect().top };
      }) };
    });
    plan.forEach(({ sheet, dy, rows }) => {
      if (dy === null) return enter(sheet);
      shift(sheet, dy);
      rows.forEach(r => r.dy === null ? enter(r.row) : shift(r.row, r.dy - dy));
    });
  }

  /* ---------- число собраний ---------- */
  let shown = null;
  function count() {
    const box = $('#count'), m = box.textContent.match(/^(\d+)(.*)$/s);
    if (!m) return;
    const from = shown === null ? m[1] : String(shown); shown = m[1];
    const sr = document.createElement('span'), num = document.createElement('span'), rest = document.createElement('span');
    sr.className = 'count-sr'; sr.textContent = m[0];
    num.className = 'count-num'; rest.textContent = m[2];
    num.setAttribute('aria-hidden', 'true'); rest.setAttribute('aria-hidden', 'true');
    [...m[1]].forEach((d, i) => {
      const cell = document.createElement('span'), was = +(from.padStart(m[1].length, '0').slice(-m[1].length)[i]);
      const lo = Math.min(was, +d), hi = Math.max(was, +d);
      for (let k = lo; k <= hi; k++) { const b = document.createElement('b'); b.textContent = k; cell.append(b); }
      num.append(cell);
      const at = k => `translateY(${-(k - lo) * 100 / (hi - lo + 1)}%)`;
      cell.style.transform = at(+d);
      if (lo !== hi && !still()) cell.animate([{ transform: at(was) }, { transform: at(+d) }], { duration: 450, easing: EASE });
    });
    box.replaceChildren(sr, num, rest);
  }

  /* ---------- собрание идёт ---------- */
  function live() {
    const now = Date.now();
    document.querySelectorAll('.agenda-meeting[data-start]').forEach(row => {
      const past = now - row.dataset.start, on = past >= 0 && past < HOUR, note = row.querySelector('.agenda-time small');
      if (!row.dataset.until) row.dataset.until = note.textContent;
      row.classList.toggle('is-live', on);
      row.style.setProperty('--live', on ? past / HOUR : 0);
      note.textContent = on ? 'идёт, ещё ' + Math.ceil((HOUR - past) / 60e3) + '\u00a0мин' : row.dataset.until;
    });
  }
  setInterval(live, 30e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) live(); });

  /* ---------- плашка под выбранной кнопкой ---------- */
  function pill(box) {
    if (!box) return;
    const p = document.createElement('i');
    p.className = 'pill'; p.setAttribute('aria-hidden', 'true');
    let last = null;
    const place = move => {
      if (p.parentNode !== box) box.append(p);
      const b = box.querySelector('[aria-pressed="true"]');
      box.classList.add('has-pill');
      if (!b || !b.offsetWidth) { p.style.opacity = 0; last = null; return; }
      const r = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight };
      if (last && r.x === last.x && r.y === last.y && r.w === last.w && r.h === last.h) return;
      const css = q => ({ transform: `translate(${q.x}px,${q.y}px)`, width: q.w + 'px', height: q.h + 'px' });
      const from = last; last = r;
      Object.assign(p.style, css(r), { opacity: 1 });
      p.getAnimations().forEach(a => a.cancel());
      if (move && from && !still()) p.animate([css(from), css(r)], { duration: 320, easing: EASE });
    };
    new MutationObserver(() => place(true)).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    new ResizeObserver(() => place(false)).observe(box);
  }
  document.addEventListener('DOMContentLoaded', () => ['#f-type', '#f-day', '.schedule-mode', '#oday'].forEach(s => pill($(s))));

  return { snap, play };
})();
