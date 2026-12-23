/* Книга с полки: нажали — выходит вперёд и открывается, второе нажатие, Esc или нажатие мимо закрывает. */
(() => {
  const books = [...document.querySelectorAll('button.book-volume')];
  const set = (b, open) => { b.setAttribute('aria-expanded', String(open)); b.closest('.library-book').classList.toggle('is-open', open); };
  const close = () => books.forEach(b => set(b, false));
  document.addEventListener('click', e => {
    const b = e.target.closest('button.book-volume'), open = b && b.getAttribute('aria-expanded') !== 'true';
    close();
    if (open) set(b, true);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();
