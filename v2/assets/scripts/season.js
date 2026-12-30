/* Новогоднее оформление сайта: гирлянды, ёлки, снег, зимняя бухта.
   Выключить: on: false. После даты until оформление пропадёт само, ничего делать не нужно.
   Посмотреть сайт без украшений: адрес с ?winter=0. */
window.AA_WINTER = { on: true, until: '2027-01-15' };
(function () {
  var w = window.AA_WINTER, root = document.documentElement;
  if (!w || !w.on) return;
  if (w.until && Date.now() >= Date.parse(w.until + 'T00:00:00+10:00')) return;
  if (/[?&]winter=0(&|$)/.test(location.search)) return;
  root.classList.add('winter');
  /* сами украшения рисует winter.js: качается, только когда оформление включено */
  var s = document.createElement('script');
  s.src = (document.currentScript && document.currentScript.src || '/assets/scripts/season.js').replace(/season\.js(\?.*)?$/, 'winter.js?v=20261231a');
  s.defer = true;
  document.head.appendChild(s);
})();
