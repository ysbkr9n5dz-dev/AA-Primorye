/* Зимнее оформление сайта.
   Выключить досрочно: on:false. После даты until тема выключается сама. */
window.AA_WINTER = { on: true, until: '2027-01-15' };
(function () {
  var w = window.AA_WINTER;
  if (!w || !w.on) return;
  if (w.until && new Date() >= new Date(w.until + 'T00:00:00+10:00')) return;
  if (/[?&]winter=0\b/.test(location.search)) return;
  document.documentElement.classList.add('winter');
  document.addEventListener('DOMContentLoaded', function () {
    var hero = document.querySelector('.hero');
    if (hero && !hero.querySelector('.winter-snow')) {
      var s = document.createElement('div');
      s.className = 'winter-snow';
      s.setAttribute('aria-hidden', 'true');
      hero.insertBefore(s, hero.firstChild);
    }
    var fam = document.querySelector('.hero-family');
    /* на телефоне записка идёт после табло, чтобы ближайшие собрания были выше */
    if (window.matchMedia('(max-width:820px)').matches) fam = document.querySelector('.hero .next') || fam;
    if (fam && !document.querySelector('.winter-note')) {
      var n = document.createElement('div');
      n.className = 'winter-note';
      n.innerHTML = '<p class="winter-note-title">Спокойных и трезвых праздников</p>' +
        '<p>Праздничные дни бывают трудными. Если тяжело, приходите на собрание или позвоните: ' +
        '<a href="tel:+74232967957"><span class="mk">+7 (423) 296-79-57</span></a>. Вы не одни.</p>';
      fam.parentNode.insertBefore(n, fam.nextSibling);
    }
  });
})();
