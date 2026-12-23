/* Копирование нажатием: любая кнопка .copy с data-copy. Буквы сменяются на «Скопировано» и возвращаются. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new WeakMap();
  const say = document.createElement('span');
  say.className = 'count-sr'; say.setAttribute('role', 'status');
  document.body.append(say);

  function put(btn, text) {
    btn.replaceChildren(...[...text].map((c, i) => {
      const s = document.createElement('span');
      s.textContent = c;
      if (!reduced.matches) s.animate([{ opacity: 0, transform: 'translateY(-10px) rotate(-8deg)' }, { opacity: 1, transform: 'none' }],
        { duration: 240, delay: i * 18, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      return s;
    }));
  }
  async function write(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* старый браузер или запрет */ }
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* останется false */ }
    t.remove(); return ok;
  }
  document.addEventListener('click', async e => {
    const btn = e.target.closest('.copy');
    if (!btn) return;
    e.preventDefault();
    const label = btn.dataset.label ??= btn.textContent;
    clearTimeout(timers.get(btn));
    const ok = await write(btn.dataset.copy);
    btn.focus({ preventScroll: true });
    btn.classList.toggle('is-done', ok);
    put(btn, ok ? 'Скопировано' : 'Не вышло');
    say.textContent = ok ? 'Скопировано: ' + btn.dataset.copy : 'Не удалось скопировать';
    timers.set(btn, setTimeout(() => { btn.classList.remove('is-done'); put(btn, label); say.textContent = ''; }, 1600));
  });
})();
