/* Новогоднее оформление сайта: гирлянды, ёлки, снег, зимняя бухта.
   Выключить всё: on: false. После даты until оформление пропадёт само, ничего делать не нужно.
   Убрать отдельные украшения: перечислить их в off, например off: ['wreath', 'forest'].
     garland гирлянды, snow снег, bay зимняя бухта на первом экране, cap сугроб на табло,
     note записка о праздниках, tree ёлочка на телефоне, board украшения доски объявлений,
     wreath венок на двери «Впервые здесь», forest ёлки над подвалом, frost иней по углам,
     knit вязаные полосы и узор снежинок на фоне, ball ёлочный шар с девизом в записке,
     btn снег на кнопках, ice ледяные снежинки по бокам и среди снега.
   Посмотреть сайт без украшений: адрес с ?winter=0. */
window.AA_WINTER = { on: true, until: '2027-01-15', off: [] };
(function () {
  var w = window.AA_WINTER, root = document.documentElement;
  if (!w || !w.on) return;
  if (w.until && Date.now() >= Date.parse(w.until + 'T00:00:00+10:00')) return;
  if (/[?&]winter=0(&|$)/.test(location.search)) return;
  root.classList.add('winter');
  if (!w.off || w.off.indexOf('bay') < 0) root.classList.add('winter-bay');
  if (!w.off || w.off.indexOf('knit') < 0) root.classList.add('winter-knit');
  if (!w.off || w.off.indexOf('btn') < 0) root.classList.add('winter-btn');
  /* сами украшения рисует winter.js: качается, только когда оформление включено */
  var s = document.createElement('script');
  s.src = (document.currentScript && document.currentScript.src || '/assets/scripts/season.js').replace(/season\.js(\?.*)?$/, 'winter.js?v=20261231a');
  s.defer = true;
  document.head.appendChild(s);
})();
