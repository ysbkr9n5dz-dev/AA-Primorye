(() => {
  const pageIds=['home','daily','home-events','schedule','online','newcomer','family','about','calendar','phones','events','library','reader'];
  const routes={home:['home','daily','home-events'],schedule:['schedule'],online:['online'],newcomer:['newcomer'],family:['family'],about:['about'],calendar:['calendar'],phones:['phones'],events:['events'],library:['library'],journals:['library'],reader:['reader'],speakers:[]};
  /* «Об АА»: газета на пять страниц, у каждой свой адрес; угол и вкладки ведут по порядку */
  const PAPER=['about','chas','shagi','primorye','specialistam'];PAPER.forEach(p=>routes[p]=['about']);
  function paintPaper(id){
    document.querySelectorAll('#gazeta .gz-page').forEach(p=>p.hidden=p.dataset.p!==id);
    document.querySelectorAll('#gazeta .gz-tabs a').forEach(a=>{if(a.dataset.p===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    document.querySelector('#gazeta .gz-corner').setAttribute('href','#'+(PAPER[PAPER.indexOf(id)+1]||'about'));
  }
  const dateVl=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Vladivostok'}));
  let cursor=dateVl(); cursor=new Date(cursor.getFullYear(),cursor.getMonth(),1); let selected=null;
  function paintRoute(){
    let id=location.hash.slice(1)||'home'; if(id==='top') id='home'; if(!routes[id]) id='home';
    pageIds.forEach(key=>{let el=document.getElementById(key);if(el)el.hidden=!routes[id].includes(key)});
    const speakers=document.getElementById('speakers');
    speakers.toggleAttribute('collapsed',id!=='speakers');
    if(id==='speakers')speakers.focus({preventScroll:true});
    document.querySelectorAll('.committee').forEach(el=>el.hidden=true);
    if(PAPER.includes(id))paintPaper(id);
    const menu=PAPER.includes(id)?'about':id;
    document.querySelectorAll('.main a,.mobile-nav a').forEach(a=>{let active=a.getAttribute('href')==='#'+menu;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    if(id==='calendar')renderCalendar();
    window.scrollTo({top:0,behavior:'instant'});
    const heading=document.querySelector('#'+id+' h1, #'+id+' h2');if(heading){heading.id='main-content';heading.tabIndex=-1;heading.focus({preventScroll:true})}
    document.querySelectorAll('main h1,main h2').forEach(h=>{if(h!==heading&&h.id==='main-content')h.removeAttribute('id')});
    if(id==='journals')document.getElementById('journals').scrollIntoView({block:'start',behavior:'instant'});
  }
  let firstRoute=true,transition=null,shown='';
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function route(){
    const from=shown;shown=location.hash.slice(1);
    if(PAPER.includes(from)&&PAPER.includes(shown)&&window.AA_gazeta){if(transition){transition.skipTransition();transition=null}if(AA_gazeta.turn(from,shown,paintRoute))return}
    if(transition){transition.skipTransition();transition=null;}
    if(firstRoute||motion.matches){firstRoute=false;paintRoute();return;}
    if(document.startViewTransition){
      transition=document.startViewTransition(()=>paintRoute());
      const current=transition;
      current.finished.catch(()=>{}).finally(()=>{if(transition===current)transition=null});
    }else{
      paintRoute();const main=document.querySelector('main');
      main.getAnimations().forEach(a=>a.cancel());
      main.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
  const meetingStatus=Schedule.status;
  function renderCalendar(monthDirection=0){
    const __snap=window.CalAnim?window.CalAnim.before(monthDirection):null;
    const title=document.querySelector('#cal-title'),grid=document.querySelector('#cal-grid'),result=document.querySelector('#cal-results');
    title.textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(cursor);grid.innerHTML='';
    ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(day=>{let x=document.createElement('div');x.className='weekday';x.textContent=day;grid.append(x)});
    const start=(cursor.getDay()+6)%7;for(let i=0;i<start;i++)grid.append(document.createElement('div'));
    const count=new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate();
    for(let d=1;d<=count;d++){
      let date=new Date(cursor.getFullYear(),cursor.getMonth(),d),key=[String(d).padStart(2,'0'),String(cursor.getMonth()+1).padStart(2,'0'),cursor.getFullYear()].join('.'),ev=CAL_EVENTS.filter(e=>e.eventDate===key);
      let btn=document.createElement('button');btn.type='button';btn.textContent=d;btn.setAttribute('aria-label',`${key}: ${ev.length?'событий '+ev.length:'событий нет'}`);btn.setAttribute('aria-pressed',selected===key);if(date.toDateString()===Schedule.today().toDateString())btn.setAttribute('aria-current','date');let dots=document.createElement('span');dots.className='cal-dots';dots.setAttribute('aria-hidden','true');
      [ev.length?'event':''].filter(Boolean).forEach(type=>{let dot=document.createElement('i');dot.className=type;dot.textContent=type==='event'?'◆':type==='open'?'○':'●';dots.append(dot)});btn.dataset.date=key;btn.append(dots);
      /* дни события обведены маркером, несколько дней подряд одной полосой */
      if(ev.length){const by=n=>{const x=new Date(cursor.getFullYear(),cursor.getMonth(),d+n),k=[String(x.getDate()).padStart(2,'0'),String(x.getMonth()+1).padStart(2,'0'),x.getFullYear()].join('.');return x.getMonth()===cursor.getMonth()&&CAL_EVENTS.some(e=>e.eventDate===k&&ev.some(v=>v.id===e.id))},wd=date.getDay()||7;btn.classList.add('has-mark');if(wd>1&&by(-1))btn.classList.add('mark-from');if(wd<7&&by(1))btn.classList.add('mark-to')}
      btn.onclick=()=>{selected=key;renderCalendar();document.querySelector(`[data-date="${key}"]`)?.focus({preventScroll:true})};grid.append(btn);
    }
    if(window.CalAnim){window.CalAnim.after(__snap,monthDirection)}else if(monthDirection&&!motion.matches){const panel=document.querySelector('.calendar-month-panel');panel.getAnimations().forEach(animation=>animation.cancel());panel.animate([{opacity:.25,transform:`translateY(${monthDirection*7}px)`},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'})}
    /* справа: что за событие в выбранный день или что есть в этом месяце; «событий нет» пишем один раз и сразу ведём туда, где они есть */
    const monthEvents=document.querySelector('#cal-month-events');monthEvents.replaceChildren();result.className='calendar-results';result.replaceChildren();
    const at=v=>{const[d,m,y]=v.split('.').map(Number);return new Date(y,m-1,d)},say=(v,o)=>new Intl.DateTimeFormat('ru-RU',o).format(at(v)).replace(/\s*г\.$/,'');
    const inMonth=CAL_EVENTS.filter(e=>{if(!e.eventDate)return false;const d=at(e.eventDate);return d.getMonth()===cursor.getMonth()&&d.getFullYear()===cursor.getFullYear()});
    const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
    const found=selected?inMonth.filter(e=>e.eventDate===selected):[];
    const monthName=new Intl.DateTimeFormat('ru-RU',{month:'long'}).formatToParts(cursor).find(p=>p.type==='month').value;
    if(!inMonth.length){
      monthEvents.append(make('h3','',monthName[0].toUpperCase()+monthName.slice(1)+' '+cursor.getFullYear()),make('p','data-note','Событий в этом месяце нет.'));
      const go=(label,list)=>{const b=make('button','dk-cal-go',label);b.type='button';b.onclick=()=>{const d=at(list[0].eventDate),dir=d>cursor?1:-1;cursor=new Date(d.getFullYear(),d.getMonth(),1);selected=list[0].eventDate;renderCalendar(dir)};monthEvents.append(b)};
      const dated=CAL_EVENTS.filter(e=>e.eventDate);
      const later=dated.filter(e=>at(e.eventDate)>=new Date(cursor.getFullYear(),cursor.getMonth()+1,1)).sort((a,b)=>at(a.eventDate)-at(b.eventDate)),before=dated.filter(e=>at(e.eventDate)<cursor).sort((a,b)=>at(b.eventDate)-at(a.eventDate));
      const near=later.length?later:before;if(near.length)go((later.length?'Следующее: ':'Последнее: ')+say(near[0].eventDate,{day:'numeric',month:'long'}),near);
      return;
    }
    if(found.length){
      result.append(make('h3','',say(selected,{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase())));
      found.forEach(e=>{const a=make('a','cal-event dk-in-cal'),src=e.img||(EVENTS.find(x=>x.id===e.id)||{}).img;a.href='?news='+e.id;a.dataset.news=e.id;if(src){const im=new Image();im.src=src;im.alt='';im.decoding='async';a.append(im)}else a.classList.add('no-pic');const s=make('span'),tie=x=>x.replace(/(\d) (?=\S)/g,'$1\u00a0').replace(/ — /g,'\u00a0— ').replace(/ (ул|им|г)\. /g,' $1.\u00a0');s.append(make('b','',tie(e.t)));if(e.p)s.append(make('small','',tie(e.p)));a.append(s);result.append(a)});
    }
    /* остальные события месяца: каждое один раз, несколько дней пишем как «8–9 января» */
    const runs=new Map();inMonth.filter(e=>!found.some(f=>f.id===e.id&&f.t===e.t)).forEach(e=>{const r=runs.get(e.id+e.t);r?r.push(e):runs.set(e.id+e.t,[e])});
    if(runs.size){
      result.append(make('h3',found.length?'cal-more':'',found.length?'Ещё в этом месяце':'События месяца'));
      runs.forEach(days=>{const e=days[0],b=make('button','month-event-button',(days.length>1?at(e.eventDate).getDate()+'–':'')+say(days[days.length-1].eventDate,{day:'numeric',month:'long'})+': '+e.t);b.type='button';b.onclick=()=>{selected=e.eventDate;renderCalendar()};result.append(b)});
    }
  }
  function syncCity(city){
    if(!['Все',...CITIES].includes(city))return;
    state.city=city;state.fCity=city;citySel.value=city;document.querySelector('#calendar-city').value=city;
    document.querySelector('#schedule-city').value=city;
    try{localStorage.setItem('aa25city',city)}catch(e){}
    renderNext();renderDays();renderCalendar();
    const cp=document.getElementById('home-city-page');
    if(cp){const s=city&&city!=='Все'?citySlug(city):'';cp.href=s?'/'+s+'/':'/cities/';cp.innerHTML='<span class="mk"></span>';cp.firstChild.textContent=s?'Страница города '+city:'Все города'}
  }
  citySel.onchange=()=>syncCity(citySel.value);
  document.querySelector('#schedule-city').onchange=()=>syncCity(document.querySelector('#schedule-city').value);
  {const want=new URLSearchParams(location.search).get('city');if(want&&SCHED.cities.some(c=>c.name===want)){setTimeout(()=>{syncCity(want);if(!location.hash||location.hash==='#')location.hash='#schedule'},250)}}
  document.querySelector('#reset-filters').onclick=()=>{
    state.fDay='Вся неделя';state.scheduleDate=Schedule.today();state.fType='Все';
    for(const [selector,value] of [['#f-type','Все']])document.querySelectorAll(selector+' .chip').forEach(b=>b.setAttribute('aria-pressed',b.textContent===value));
    syncCity('Все');
  };
  document.querySelector('#cal-today').onclick=()=>{const date=Schedule.today();cursor=new Date(date.getFullYear(),date.getMonth(),1);selected=[String(date.getDate()).padStart(2,'0'),String(date.getMonth()+1).padStart(2,'0'),date.getFullYear()].join('.');renderCalendar()};
  document.querySelector('#cal-prev').onclick=()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()-1,1);selected=null;renderCalendar(-1)};
  document.querySelector('#cal-next').onclick=()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1);selected=null;renderCalendar(1)};
  document.querySelector('#calendar-city').onchange=()=>syncCity(document.querySelector('#calendar-city').value);
  /* календарь открывается на ближайшем событии; если впереди пусто, на сегодняшнем дне */
  const today=Schedule.today(),dmy=v=>{const[d,m,y]=v.split('.').map(Number);return new Date(y,m-1,d)};
  const nearest=CAL_EVENTS.filter(e=>e.eventDate&&dmy(e.eventDate)>=today).sort((a,b)=>dmy(a.eventDate)-dmy(b.eventDate))[0];
  selected=nearest?nearest.eventDate:[String(today.getDate()).padStart(2,'0'),String(today.getMonth()+1).padStart(2,'0'),today.getFullYear()].join('.');
  if(nearest){const d=dmy(nearest.eventDate);cursor=new Date(d.getFullYear(),d.getMonth(),1)}
  syncCity(state.city);window.addEventListener('hashchange',route);route();
})();

/* Адрес страницы города — так же, как в seo.php (slug): новый город из админки получает свою страницу сам */
function citySlug(c){const F={'Владивосток':'vladivostok','Артём':'artem','Находка':'nakhodka','Уссурийск':'ussuriysk','Дальнегорск':'dalnegorsk','Большой Камень':'bolshoy-kamen','Краскино':'kraskino'};if(F[c])return F[c];const t={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ы:'y',э:'e',ю:'yu',я:'ya',ь:'',ъ:''};return c.toLowerCase().split('').map(x=>x in t?t[x]:x).join('').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
