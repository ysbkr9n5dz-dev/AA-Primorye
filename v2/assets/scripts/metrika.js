/* Яндекс.Метрика (счётчик 114915317): статистика посещений и Вебвизор (включён 01.01.2027 по решению Романа).

   ЧТО СЧИТАЕМ
   1) Цели: reachGoal, список в файле tools/metrika-celi.md. Старые идентификаторы (call, route, online, city, group,
      test_start, test_done) НЕ менять: в кабинете условие «содержит», и новый идентификатор не должен содержать старый
      (например, city_select попал бы и в цель city).
   2) Подробности: params, в кабинете это отчёт «Параметры визитов», дерево по-русски:
      Звонки, Маршруты, Онлайн-собрания, Города, Группы, Расписание, Прокрутка, Дочитали до блока, Кнопки и т. д.

   ЧЕГО НЕ ОТПРАВЛЯЕМ НИКОГДА: ответы и вопросы теста, текст из полей (поиск, пароль), сами номера телефонов,
   названия спикерских записей.
   ВЕБВИЗОР: окно теста и спикерские помечены ym-hide-content (в записи вместо текста каракули). Координаты нажатий он
   пишет и там, поэтому нажатия внутри теста до Метрики не доходят совсем: см. блок ниже, он обязан стоять ДО загрузки tag.js. */
(()=>{
  const TEST='dialog.selftest',inTest=e=>{const t=e.target;return !!(t&&t.closest&&t.closest(TEST))};
  ['mousemove','mouseover','mouseout','mousedown','mouseup','pointermove','pointerover','pointerout','pointerdown','pointerup','touchstart','touchmove','touchend',
   'keydown','keypress','keyup','focus','blur','focusin','focusout','contextmenu','selectionchange'].forEach(n=>addEventListener(n,e=>{if(inTest(e))e.stopImmediatePropagation()},{capture:true,passive:true}));
  /* click: действие кнопки выполняем сами (все кнопки теста назначены через onclick), дальше событие не пускаем */
  addEventListener('click',e=>{if(!inTest(e))return;const b=e.target.closest('button,summary');if(!b)return;e.stopImmediatePropagation();if(b.onclick)b.onclick(e)},true);
})();
(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();
for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}
k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=114915317','ym');
ym(114915317,'init',{ssr:true,webvisor:true,clickmap:true,referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true,trackHash:true});
(()=>{
const ID=114915317, KEY='aa-ym-wait';
const send=q=>q.forEach(([p,goals])=>{try{ym(ID,'params',p);goals.forEach(g=>ym(ID,'reachGoal',g))}catch(_){}});
window.aaGoal=(g,p)=>{try{ym(ID,'reachGoal',g,p)}catch(_){}};

/* Нажатие, после которого открывается другая страница сайта, браузер может не успеть отправить.
   Такое событие ждёт в sessionStorage: его отправит эта страница, если осталась, или следующая. */
const take=()=>{try{const q=JSON.parse(sessionStorage.getItem(KEY)||'[]');sessionStorage.removeItem(KEY);return q}catch(_){return[]}};
const later=item=>{try{const q=JSON.parse(sessionStorage.getItem(KEY)||'[]');q.push(item);sessionStorage.setItem(KEY,JSON.stringify(q));setTimeout(()=>send(take()),1500)}catch(_){send([item])}};
send(take());
addEventListener('pageshow',e=>{if(e.persisted)send(take())});

/* ---------- названия ---------- */
const clean=s=>String(s||'').replace(/\s+/g,' ').trim().replace(/\+?\d[\d\s()–-]{8,}\d/g,'телефон').slice(0,70);
const txt=(root,sel)=>{const n=root&&root.querySelector(sel);return n?clean(n.textContent):''};
const TOWN={vladivostok:'Владивосток',artem:'Артём',nakhodka:'Находка',ussuriysk:'Уссурийск',dalnegorsk:'Дальнегорск','bolshoy-kamen':'Большой Камень',kraskino:'Краскино'};
const SECT={'':'Главная',top:'Главная',home:'Главная',schedule:'Расписание',online:'Онлайн-собрания',newcomer:'Впервые здесь',family:'Близким',calendar:'События',events:'События',
  library:'Литература',journals:'Журналы',reader:'Читалка',speakers:'Спикерские',phones:'Контакты',about:'Об АА',chas:'Час на собрании',shagi:'Шаги и Традиции',primorye:'АА в Приморье',specialistam:'Врачам, полиции и прессе'};
const page=()=>{const p=location.pathname,g=/^\/gruppa\//.test(p),c=/^\/([a-z0-9-]+)\/$/.exec(p);
  if(p==='/cities/')return'Все города';
  if(g)return clean(document.querySelector('h1')?.textContent)||'Группа';
  if(c)return'Город '+(TOWN[c[1]]||c[1]);
  return SECT[location.hash.slice(1)]||'Главная'};
const groupName=id=>{try{if(GROUPS[id])return GROUPS[id].name}catch(_){}return''};
const isOnlineGroup=n=>{try{return Object.values(GROUPS).some(g=>g.name===n&&g.city==='Онлайн')}catch(_){return false}};
const bare=s=>clean(s).replace(/^Группа /,'').replace(/^«(.*)»$/,'$1');
/* где на странице нажали: шапка, меню, табло или ближайший заголовок блока */
const block=el=>{
  for(const[sel,n]of[['header.top','Шапка'],['footer','Подвал'],['.mobile-nav','Нижняя панель'],['#site-menu','Меню'],['.news-reader','Окно новости'],['dialog.selftest','Окно теста'],['.tablo','Табло ближайших собраний'],
    ['.schedule-toolbar,[data-schedule-date],#schedule-day-mode,#schedule-week-mode,#schedule-today,#reset-filters','Фильтры'],['#days','Список собраний'],['.doska','Доска объявлений'],['.city-crumbs','Путь вверху страницы'],['.hero,.city-hero','Первый экран'],['.city-next','Ближайшее собрание'],['#week','Собрания на неделю'],['.city-directory','Карточки городов'],['.city-map,.gz-mapbox','Карта']])if(el.closest(sel))return n;
  if(el.closest('.city-other'))return'Другие города';
  for(let b=el.closest('section,article,aside');b;b=b.parentElement?.closest('section,article,aside')){const h=txt(b,'h2,h3');if(h)return h}
  return'Прочее'};
/* у какого собрания, группы или события стоит кнопка */
const owner=el=>{
  const row=el.closest('.agenda-meeting,.orow,.city-meeting,.city-place-card,.fa-row,.dk-main,.news-reader');
  if(row){
    if(row.matches('.fa-row'))return'Ал-Анон: '+txt(row,'.fa-n');
    if(row.matches('.dk-main,.news-reader'))return'Событие: '+txt(row,'h3,h2');
    return bare(row.querySelector('.agenda-name,.orow-name,h3 a')?.textContent);
  }
  const li=el.closest('.city-family li'),q=li&&/«([^»]+)»/.exec(li.textContent);if(q)return q[1];
  return bare(page())};
const callee=el=>{
  const card=el.closest('.pcard');if(card)return txt(card,'span');
  const al=el.closest('.fa-ph');if(al)return'Ал-Анон: '+txt(al,'small').replace(/^Ал-Анон,? */,'');
  if(el.closest('#family-alanon-call'))return'Ал-Анон';
  if(el.closest('header.top'))return txt(document,'.header-contact-meta span')||'Шапка';
  const town=el.closest('.city-card');if(town)return txt(town,'h2');
  return owner(el)};
const label=el=>{
  if(el.matches('.copy'))return'Скопировать код';
  if(el.matches('.tb-row'))return'Собрание: '+bare(txt(el,'.tb-name'));
  if(el.matches('[data-schedule-date],.oday-btn'))return'День недели';
  if(el.matches('[data-date]'))return'День в календаре';
  if(el.matches('.gph,.photo-more')||el.closest('.nr-grid,#dlg-photos,.nr-main'))return'Фото';
  if(el.matches('[data-theme-toggle]'))return'Светлая или тёмная тема';
  if(el.matches('.city-card-ph'))return'Город '+txt(el,'h2');
  if(el.matches('.mp-pt'))return'Город '+txt(el,'.mp-nm');
  if(el.dataset&&el.dataset.news)return'Новость: '+news(el.dataset.news);
  if(/^tel:/.test(el.getAttribute('href')||''))return'Телефон';
  return clean(el.getAttribute('aria-label')||el.textContent)||'Без подписи'};
const news=id=>clean(((window.AA_NEWS||[]).find(n=>n.id===id)||{}).t||id);

/* ---------- нажатия ---------- */
/* window и capture: доска (doska.js) останавливает нажатие раньше, чем оно дойдёт до document */
const READ={digest:'Дайджест',bigbook:'Анонимные Алкоголики',steps:'12 шагов и 12 традиций',living:'Жить трезвыми'};
const DECK={'audio-play':'Слушать или пауза','mini-play':'Слушать или пауза','audio-back':'Назад 15 секунд','audio-forward':'Вперёд 15 секунд','audio-more':'Показать ещё'};
let played=false;
addEventListener('click',e=>{
  const at=e.composedPath&&e.composedPath()[0]||e.target;
  const el=at&&at.closest&&at.closest('a[href],button,summary,[role="button"]');if(!el)return;
  const root=el.getRootNode();
  if(root!==document){                     // спикерские: ни имён, ни названий записей, ни пароля
    const n=DECK[el.id]||(el.closest('#audio-records')?'Выбрать запись':'');if(!n)return;
    const first=!played&&(el.id==='audio-play'||el.closest('#audio-records'));if(first)played=true;
    return send([[{'Кнопки':{'Спикерские':{'Плеер':n}}},first?['audio_play']:[]]]);
  }
  if(el.closest('dialog.selftest')&&!el.matches('a'))return;      // тест: ни вопросов, ни ответов

  const P=page(),B0=block(el),B=B0===P?'Сам раздел':B0,L=label(el),p={'Кнопки':{[P]:{[B]:L}}},goals=[],from=B0===P?P:P+', '+B;
  const h=el.getAttribute('href')||'';let u=null;try{u=h?new URL(h,location.href):null}catch(_){}
  const inside=u&&u.origin===location.origin&&/^https?:$/.test(u.protocol);
  const leaves=inside&&u.pathname!==location.pathname&&!el.getAttribute('target')&&!el.hasAttribute('download');
  let wait=leaves;

  if(/^tel:/.test(h)){const w=callee(el);p['Звонки']={[w]:from};goals.push('call');if(!/^Ал-Анон/.test(w))goals.push('contact_any')}
  else if(/2gis\.ru|yandex\.ru\/maps|maps\.app|go\.2gis/.test(h)){const w=owner(el);p['Маршруты']={[w]:from};goals.push('route');if(!/^(Ал-Анон|Событие)/.test(w))goals.push('contact_any')}
  else if(u&&!inside&&/^подключиться/i.test(L)){p['Онлайн-собрания']={'Подключились':{[owner(el)]:from}};goals.push('online','contact_any')}
  else if(leaves&&/^\/gruppa\//.test(u.pathname)){const id=u.pathname.split('/')[2];p['Группы']={[groupName(id)||(el.closest('.city-meeting,.city-place-card')?owner(el):'')||(el.id==='next-go'?bare(txt(document,'#next-info h3')):'')||(/^(Страница группы|Как пройти)$/.test(L)?id:bare(L))]:from};goals.push('group')}
  else if(leaves&&u.pathname==='/cities/'){goals.push('city')}
  else if(leaves&&/^\/[a-z0-9-]+\/$/.test(u.pathname)){const s=u.pathname.slice(1,-1);p['Города']={'Открыли страницу':{[TOWN[s]||s]:from}};goals.push('city')}
  else if(el.matches('.tb-row,.agenda-name')){const n=bare(el.matches('.tb-row')?txt(el,'.tb-name'):el.textContent);p['Группы']={[n]:from};if(!isOnlineGroup(n))goals.push('group');wait=true}

  if(el.closest('.schedule-toolbar')||el.matches('[data-schedule-date],#schedule-day-mode,#schedule-week-mode,#schedule-today,#reset-filters')){
    const d=el.dataset.scheduleDate;
    p['Расписание']=d?{'День':txt(el,'span')}:el.closest('#f-type')?{'Формат':L}:{'Вид':L};goals.push('sched_filter')}
  if(el.matches('.oday-btn'))p['Онлайн-собрания']={'Смотрели день':clean(el.textContent).replace(/ \d+$/,'')};
  if(el.matches('summary'))p['Вопросы']={[P]:L};
  if(el.matches('.copy')){p['Онлайн-собрания']={'Скопировали код':owner(el)};goals.push('copy_code')}
  if(el.dataset&&el.dataset.news){p['Новости и события']={'Открыли':news(el.dataset.news)};goals.push('news_open')}
  if(el.dataset&&el.dataset.read){p['Литература']={'Читать':READ[el.dataset.read]||el.dataset.read};goals.push('book_open')}
  else if(inside&&/library-files\/.+\.pdf$/.test(u.pathname))p['Литература']={'Скачать или открыть файл':u.pathname.split('/').pop()};
  (wait?later:i=>send([i]))([p,goals]);
},true);

/* ---------- выбор города и дня в списках ---------- */
const LIST={city:'Главная',  'schedule-city':'Расписание','calendar-city':'Календарь'};
addEventListener('change',e=>{
  const el=e.target;if(!el||!el.id)return;
  if(LIST[el.id]){const v=clean(el.value);const p={'Города':{'Выбрали в списке':{[v]:LIST[el.id]}}};if(el.id==='schedule-city')p['Расписание']={'Город':v};
    send([[p,v==='Все'?[]:el.id==='schedule-city'?['pick_town','sched_filter']:['pick_town']]])}
  else if(el.id==='onight')send([[{'Онлайн-собрания':{'Скрыть ночные':el.checked?'Да':'Нет'}},[]]]);
},true);

/* ---------- запись в новости ---------- */
const heard=new Set();
addEventListener('play',e=>{const a=e.target;if(!a||a.tagName!=='AUDIO'||heard.has(a))return;heard.add(a);send([[{'Новости и события':{'Слушали запись':txt(a.closest('.news-reader'),'h2')||'Запись'}},['audio_play']]])},true);

/* ---------- открытый раздел ---------- */
const OPEN={schedule:'sched_open',newcomer:'newbie_open',family:'family_open'},opened=new Set();
const open=()=>{const g=location.pathname==='/'&&OPEN[location.hash.slice(1)];if(g&&!opened.has(g)){opened.add(g);aaGoal(g)}};

/* ---------- прокрутка: четверти страницы и блоки, до которых дошли ----------
   Считаем только после движения самого человека (колесо, палец, клавиши, полоса прокрутки). */
let moved=false,quiet=0,seen=new Set();const read=new Set();
const HEADS='main h2,#family h3,#newcomer h3,#about h3,.contact-sub,.city-subtitle';
const SKIP='.city-card,.city-place-card,.city-meeting,.city-next,#reading-body,.dk-main,.dk-note';
let eye=null;
function watch(){
  if(eye||!('IntersectionObserver'in window))return;
  const timers=new Map();
  eye=new IntersectionObserver(list=>list.forEach(x=>{const h=x.target;clearTimeout(timers.get(h));
    if(x.isIntersecting)timers.set(h,setTimeout(()=>{if(scrollY<50||!moved)return;const P=page(),t=clean(h.textContent),k=P+'|'+t;if(!t||read.has(k))return;read.add(k);eye.unobserve(h);send([[{'Дочитали до блока':{[P]:t}},[]]])},1000))}),{threshold:1});
  document.querySelectorAll(HEADS).forEach(h=>{if(!h.closest(SKIP))eye.observe(h)});
}
const touch=()=>{if(!moved){moved=true;watch()}};
['wheel','touchmove','pointerdown'].forEach(t=>addEventListener(t,touch,{passive:true,capture:true}));
addEventListener('keydown',e=>{if(/^(Arrow(Up|Down)|Page|Home|End| )/.test(e.key))touch()},true);
let tick=0;
function depth(){
  tick=0;if(!moved||Date.now()<quiet)return;
  const room=document.documentElement.scrollHeight-innerHeight;if(room<200)return;
  const k=scrollY/room,P=page();
  for(const[at,name,goal]of[[.25,'25%'],[.5,'50%','scroll_50'],[.75,'75%'],[.97,'100%','scroll_100']])
    if(k>=at&&!seen.has(name)){seen.add(name);send([[{'Прокрутка':{[P]:name}},goal?[goal]:[]]])}
}
addEventListener('scroll',()=>{if(!tick)tick=setTimeout(depth,250)},{passive:true});
let was=page();
addEventListener('hashchange',()=>{open();const now=page();if(now===was)return;was=now;moved=false;seen=new Set();quiet=Date.now()+700});
open();
})();
