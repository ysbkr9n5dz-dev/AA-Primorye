/* Яндекс.Метрика (счётчик 114915317): обезличенная статистика посещений. Вебвизор не включён.
   Цели (JavaScript-события): call — нажали номер телефона; route — «Маршрут»/карта;
   online — «Подключиться» к онлайн-собранию; city — открыли страницу города; group — страницу группы;
   test_start / test_done — тест «Подходит ли вам АА?» (ответы и результат не отправляются). */
(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();
for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}
k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=114915317','ym');
ym(114915317,'init',{ssr:true,clickmap:true,referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true,trackHash:true});
window.aaGoal=function(g,p){try{ym(114915317,'reachGoal',g,p)}catch(_){}};
document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
  var h=a.getAttribute('href')||'';
  if(/^tel:/.test(h))return aaGoal('call',{where:location.pathname});
  if(/2gis\.ru|yandex\.ru\/maps|maps\.app|go\.2gis/.test(h))return aaGoal('route');
  if(/^\/(vladivostok|artem|nakhodka|ussuriysk|dalnegorsk|bolshoy-kamen|kraskino)\/?$/.test(h)||/^\/cities\/?$/.test(h))return aaGoal('city');
  if(/^\/gruppa\//.test(h))return aaGoal('group');
  if(/telemost|zoom\.us|jazz|meet\.|vk\.com\/call|t\.me\/\+|aa24\.online/.test(h)&&/Подключ|онлайн|в \d/i.test(a.textContent))return aaGoal('online');
},true);
