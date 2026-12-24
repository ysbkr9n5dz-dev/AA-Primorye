/* ---------- ДАННЫЕ: берутся из content/schedule.json и content/online.json (через content/content.js) ---------- */
const CONTENT=window.AA_CONTENT||{};
const PLACE=c=>(c==='Краскино'?'пгт ':'г. ')+c;
const SCHED=CONTENT.schedule||{cities:[],groups:[],addresses:[],meetings:[]};
const ONLINE=(CONTENT.online||[]).filter(o=>!o.hidden);
const CITIES=SCHED.cities.map(c=>c.name);
const DAYS=["","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
const DSHORT=["","Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
const GEN=["",...SCHED.cities.map(c=>c.in||c.name)];
const GROUPS={};
SCHED.groups.filter(g=>!g.hidden).forEach(g=>{GROUPS[g.id]={name:g.name,city:g.city,page:g.page||undefined,map:g.map||undefined,allOpen:!!g.allOpen,tags:g.tags||[],onlineNote:g.onlineNote||"",phone:g.phone||"",phonePerson:g.phonePerson||"",channel:g.channel||"",about:g.about||[],photos:g.photos||[]}});
const A={};
SCHED.addresses.forEach(x=>{A[x.id]=[x.address,x.entrance||"",x.map||""]});
// g: группа, d: день (1=Пн), t: время, a: адрес, type: in|online|hybrid, note, link
const M=SCHED.meetings.filter(m=>GROUPS[m.group]).map(m=>{const r={g:m.group,d:+m.day,t:m.time};if(m.address)r.a=m.address;if(m.format&&m.format!=="in")r.type=m.format;if(m.link)r.link=m.link;if(m.platform)r.plat=m.platform;if(m.note)r.note=m.note;return r});
const EVENTS=window.AA_NEWS;
/* дни события: из eventDates, а если их нет — от eventDate до eventEnd */
const evDays=e=>{if(e.eventDates&&e.eventDates.length)return e.eventDates;if(!e.eventDate)return[];const p=s=>{const[d,m,y]=s.split('.').map(Number);return new Date(y,m-1,d)},f=x=>[String(x.getDate()).padStart(2,'0'),String(x.getMonth()+1).padStart(2,'0'),x.getFullYear()].join('.');const out=[],b=p(e.eventEnd||e.eventDate);for(let x=p(e.eventDate);x<=b&&out.length<32;x.setDate(x.getDate()+1))out.push(f(x));return out};
const CAL_EVENTS=EVENTS.flatMap(e=>[...evDays(e).map(date=>({...e,eventDate:date})),...(e.relatedEvents||[]).map(r=>({...r,id:e.id}))]);

/* ---------- ВРЕМЯ ---------- */
const VL_OFFSET=10, MSK_OFFSET=3;               // часы от UTC
const mins=t=>{const[h,m]=t.split(":").map(Number);return h*60+m};
const pad=n=>String(n).padStart(2,"0");
const fmt=m=>pad(Math.floor(((m%1440)+1440)%1440/60))+":"+pad(((m%1440)+1440)%1440%60);
function nowVl(){                                // текущее время во Владивостоке
  const u=new Date(); const x=new Date(u.getTime()+VL_OFFSET*3600e3);
  return {day:x.getUTCDay()||7, min:x.getUTCHours()*60+x.getUTCMinutes()};
}
// онлайн-группы из content/online.json: время хранится в своём поясе (MSK или VL), в расписание — по Владивостоку
const TZ_OFFSET={MSK:3,VL:10};
ONLINE.filter(o=>o.inSchedule).forEach(o=>{
  GROUPS[o.id]={name:o.name,city:"Онлайн",tags:[],allOpen:false};
  const shift=(VL_OFFSET-(TZ_OFFSET[o.tz]??VL_OFFSET))*60;
  (o.times||[]).forEach(x=>x.days.forEach(d=>{
    const v=mins(x.time)+shift;
    M.push({g:o.id,d:((+d-1+Math.floor(v/1440))%7+7)%7+1,t:fmt(v),type:"online",link:o.link,plat:o.platform,note:o.tz==="MSK"?x.time+" по Москве"+(o.access?". "+o.access:""):(o.access||"")});
  }));
});
M.forEach(m=>{m.type=m.type||"in"; m.grp=GROUPS[m.g]; m.city=m.grp.city;});

function until(m,now){                            // минут до ближайшего начала; идущее сейчас (до 60 мин) = отрицательное
  let diff=(m.d-now.day)*1440+mins(m.t)-now.min;
  if(diff<=-60) diff+=7*1440;
  return diff;
}
function human(diff){
  if(diff<=0) return "идёт сейчас";
  if(diff<60) return "через "+diff+" мин";
  const h=Math.floor(diff/60), mm=diff%60;
  if(diff<1440) return "через "+h+" ч"+(mm?" "+mm+" мин":"");
  const dd=Math.floor(diff/1440);
  return dd===1?"завтра":"через "+dd+" дн.";
}
/* Маршрут ведёт к адресу ЭТОГО собрания. Онлайн — без маршрута.
   1) ссылка на карту у самого адреса; 2) ссылка группы — только если у группы один очный адрес
   (у «Пристани 611» их два: Геологическая и Менделеева); 3) иначе поиск адреса в 2ГИС. */
const PLACES={};
M.forEach(m=>{if(m.a&&m.type!=="online")(PLACES[m.g]=PLACES[m.g]||new Set).add(m.a)});
function mapUrl(m){
  if(!m||!m.a||m.type==="online"||!A[m.a]) return null;
  if(A[m.a][2]) return A[m.a][2];
  if(m.grp.map&&PLACES[m.g]&&PLACES[m.g].size===1) return m.grp.map;
  return "https://2gis.ru/search/"+encodeURIComponent(m.city+", "+A[m.a][0].split(",").slice(0,2).join(","));
}

/* ---------- ПЕРВЫЙ ЭКРАН ---------- */
const $=s=>document.querySelector(s);
const state={city:"Владивосток",fCity:"Все",fDay:"Вся неделя",scheduleDate:Schedule.today(),fType:"Все"};
try{const s=localStorage.getItem("aa25city"); if(s&&["Все",...CITIES].includes(s)){state.city=s;}}catch(e){}

const citySel=$("#city");
["Все",...CITIES].forEach(c=>citySel.add(new Option(c,c)));
citySel.value=state.city;
citySel.onchange=()=>{state.city=citySel.value;try{localStorage.setItem("aa25city",state.city)}catch(e){};renderNext()};

/* ---------- ТАБЛО «Ближайшие собрания» ----------
   Цифры — перекидные плашки: при открытии и при смене собрания «перещёлкиваются» до нужной.
   Часы тикают, двоеточие мигает раз в секунду. */
const TB_RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function flapBox(cls){const s=document.createElement('span');s.className='tb-flap '+(cls||'');s.setAttribute('aria-hidden','true');return s}
function flapSet(box,text,delay){
  // text вида "19:00": цифры в плашках, двоеточие — отдельно.
  // У каждой плашки своя цель (_to): новая команда отменяет прежнюю анимацию целиком — ничего не «подвисает».
  const chars=[...text];
  if(box.children.length!==chars.length){box.replaceChildren(...chars.map(c=>{const i=document.createElement('i');if(c===':'){i.className='tb-c';i.textContent=':'}else i.textContent='0';return i}));}
  const intro=!!box.dataset.first; box.dataset.first='';
  chars.forEach((c,k)=>{const el=box.children[k];if(c===':')return;
    if(el._to===c)return;                       // уже показывает или уже едет к этой цифре
    clearTimeout(el._d);clearInterval(el._t);el._to=c;
    if(TB_RM){el.textContent=c;return}
    let cur=+el.textContent||0;const target=+c;let steps=(target-cur+10)%10||(intro?10:0);
    if(!steps){el.textContent=c;return}
    el._d=setTimeout(()=>{el._t=setInterval(()=>{
      if(el._to!==c){clearInterval(el._t);return}
      cur=(cur+1)%10;el.textContent=cur;el.classList.remove('flip');void el.offsetWidth;el.classList.add('flip');
      if(--steps<=0){clearInterval(el._t);el.textContent=c}
    },70)},(intro?(delay||0):0)+k*(intro?90:40));
  });
}
/* если вкладка была в фоне, таймеры браузер притормаживает — по возвращении ставим цифры точно */
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;document.querySelectorAll('.tb-flap i').forEach(el=>{if(el._to){clearTimeout(el._d);clearInterval(el._t);el.textContent=el._to}})});
function tbStatus(diff,date){
  if(diff<=0) return ['идёт, ещё '+(60+diff)+'\u00a0мин','live'];
  if(diff<60) return ['через '+diff+' мин','soon'];
  const t=Schedule.today(),d=Math.round((date-t)/864e5);
  if(d===0) return ['сегодня','soon'];
  if(d===1) return ['завтра',''];
  return [date.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'}).replace('.',''),''];
}
function renderNext(){
  const now=nowVl();
  $("#next-title").textContent="Ближайшие собрания";
  const sub=$("#next-sub"); if(sub) sub.textContent=(state.city==="Все"?"Все города края":state.city)+", время местное";
  const list=M.filter(m=>state.city==="Все"||m.city===state.city).map(m=>Schedule.next(m,now)).filter(Boolean).sort((a,b)=>a.diff-b.diff).slice(0,3);
  const ul=$("#next-list"); const first=!ul.children.length&&!ul.dataset.ready; ul.dataset.ready='1';
  while(ul.children.length>list.length) ul.lastElementChild.remove();
  list.forEach(({m,diff,date},i)=>{
    let li=ul.children[i];
    if(!li){li=document.createElement("li");li.innerHTML='<button class="tb-row" type="button"><span class="tb-info"><b class="tb-name"></b><span class="tb-where"></span></span><span class="tb-st"></span></button>';
      const f=flapBox();f.dataset.first='1';li.firstChild.prepend(f);ul.append(li)}
    const b=li.firstChild; b.onclick=()=>openGroup(m.g);
    const [st,cls]=tbStatus(diff,date), open=Schedule.status(m,date)==='open';
    b.className='tb-row'+(i===0?' first':'')+(diff<=0?' is-live':'');b.style.setProperty('--live',diff<=0?-diff/60:0);
    b.setAttribute('aria-label',`${m.t}, ${st}: группа «${m.grp.name}», ${m.type==="online"?"онлайн":A[m.a][0]}`);
    b.querySelector('.tb-name').textContent='«'+m.grp.name+'»';
    b.querySelector('.tb-where').textContent=(m.type==="online"?"Онлайн, "+m.plat:(state.city==="Все"?m.city+", ":"")+A[m.a][0])+', '+(open?'открытое':'закрытое');
    const sp=b.querySelector('.tb-st'); sp.textContent=st; sp.className='tb-st '+(cls||(i===0?'next':''));
    flapSet(b.querySelector('.tb-flap'),m.t,first?250+i*220:0);
  });
  // онлайн: aa24.online каждый чётный час по Москве
  const u=new Date(); let h=(u.getUTCHours()+MSK_OFFSET)%24; let nextMsk=h+1; if(nextMsk%2) nextMsk++;
  const t=new Date(Date.UTC(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate(),u.getUTCHours()+(nextMsk-h),0));
  const loc=t.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Vladivostok"});
  $("#next-online").innerHTML=`<span>Онлайн — уже <a href="#online">в ${loc}</a> по Владивостоку</span><a class="tb-all" href="#schedule"><span class="mk">Всё расписание</span></a>`;
}
/* часы табло: ЧЧ:ММ по Владивостоку, двоеточие мигает, минуты перещёлкиваются */
(()=>{const box=document.getElementById('tb-clock');if(!box)return;
  const f=flapBox('tb-clockf');f.dataset.first='1';box.append(f);
  const fmtT=()=>new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Vladivostok'}).format(new Date());
  let last='';const tick=()=>{const v=fmtT();if(v!==last){flapSet(f,v,last?0:150);if(last)renderNext();last=v}};
  tick();setInterval(tick,1000);
})();

/* ---------- РАСПИСАНИЕ ---------- */
function chips(box,items,key){
  const el=$(box);
  items.forEach(v=>{
    const b=document.createElement("button"); b.className="chip"; b.textContent=v; b.type="button";
    b.setAttribute("aria-pressed",state[key]===v);
    b.onclick=()=>{state[key]=v;[...el.querySelectorAll(".chip")].forEach(c=>c.setAttribute("aria-pressed",c.textContent===v));renderDays()};
    el.append(b);
  });
}


chips("#f-type",["Все","Очно","Онлайн"],"fType");

function renderDays(){
  const snap=window.ScheduleAnim&&ScheduleAnim.snap();
  const today=Schedule.today(),now=nowVl(),picked=state.scheduleDate||today;
  /* неделя — с сегодняшнего дня на 7 дней вперёд, без прошедших дней */
  const week=Array.from({length:7},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()+i));
  const all=state.fDay==='Вся неделя';
  const days=all?week:[picked];
  const key=date=>[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
  const dayLabel=date=>new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(date);
  const strip=$('#f-day');strip.replaceChildren();
  week.forEach(date=>{const btn=document.createElement('button');btn.type='button';btn.dataset.scheduleDate=key(date);btn.setAttribute('aria-label',dayLabel(date));btn.setAttribute('aria-pressed',!all&&key(date)===key(picked));btn.innerHTML=`<span>${DSHORT[date.getDay()||7]}</span><b>${pad(date.getDate())}</b>`;if(key(date)===key(today))btn.setAttribute('aria-current','date');btn.onclick=()=>{state.scheduleDate=date;state.fDay='День';renderDays();document.querySelector(`[data-schedule-date="${key(date)}"]`)?.focus({preventScroll:true})};strip.append(btn)});
  $('#schedule-day-mode').setAttribute('aria-pressed',!all);$('#schedule-week-mode').setAttribute('aria-pressed',all);
  $('#schedule-day-mode').onclick=()=>{state.fDay='День';renderDays()};$('#schedule-week-mode').onclick=()=>{state.fDay='Вся неделя';renderDays()};$('#schedule-today').onclick=()=>{state.scheduleDate=Schedule.today();state.fDay='Сегодня';renderDays()};
  const accepts=m=>!(m.city==='Онлайн'&&state.fType!=='Онлайн')&&(state.fCity==='Все'||m.city===state.fCity||m.city==='Онлайн')&&!(state.fType==='Очно'&&m.type==='online')&&!(state.fType==='Онлайн'&&m.type==='in');
  const groups=days.map(date=>({date,meetings:M.filter(m=>accepts(m)&&Schedule.occurs(m,date)).sort((a,b)=>mins(a.t)-mins(b.t)||a.grp.name.localeCompare(b.grp.name,'ru'))}));
  const n=groups.reduce((sum,g)=>sum+g.meetings.length,0),word=n%10===1&&n%100!==11?'собрание':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'собрания':'собраний';
  $('#count').textContent=`${n} ${word} / ${all?'на 7 дней вперёд':key(picked)===key(today)?'сегодня':new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(picked)}`;
  const box=$('#days');box.replaceChildren();
  let priority=null;
  groups.forEach(g=>g.meetings.forEach(m=>{const distance=(g.date.getTime()-today.getTime())/86400000*1440+mins(m.t)-now.min;if(distance>-60&&(!priority||distance<priority.distance))priority={m,date:g.date,distance}}));
  if(!n){box.innerHTML='<div class="empty">По выбранным условиям собраний нет. Попробуйте другой день, сбросьте фильтры или посмотрите <a href="#online">онлайн-собрания</a>.</div>';if(window.ScheduleAnim)ScheduleAnim.play(snap);return}
  const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  groups.forEach(({date,meetings})=>{
    if(!meetings.length)return;
    const group=document.createElement('div');group.className='agenda-day planner-sheet';group.dataset.key=key(date);
    const binding=document.createElement('div');binding.className='planner-binding';binding.setAttribute('aria-hidden','true');for(let i=0;i<5;i++)binding.append(document.createElement('span'));
    const header=document.createElement('div');header.className='planner-header';
    const weekday=new Intl.DateTimeFormat('ru-RU',{weekday:'long'}).format(date),monthYear=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(date).replace(/^\d+\s/,'');
    header.innerHTML=`<span class="planner-date" aria-hidden="true">${pad(date.getDate())}</span><div class="planner-title"><span class="planner-eyebrow">Расписание собраний</span><h3>${weekday.replace(/^./,s=>s.toUpperCase())}</h3><p>${monthYear}</p></div><span class="planner-page-note">${meetings.length} ${meetings.length===1?'встреча':meetings.length<5?'встречи':'встреч'}<br>Владивосток / UTC+10</span>`;
    header.querySelector('h3').setAttribute('aria-label',dayLabel(date));group.append(binding,header);
    const list=document.createElement('ul');list.className='agenda-list';
    meetings.forEach(m=>{
      const li=document.createElement('li');li.className='agenda-meeting'+(priority&&priority.m===m&&priority.date===date?' nearest':'');li.dataset.key=[key(date),m.g,m.t,m.type].join(' ');li.dataset.start=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate(),0,mins(m.t))-VL_OFFSET*3600e3;
      const status=Schedule.status(m,date)==='open'?'Открытое':'Закрытое',type=m.type==='online'?'Онлайн':m.type==='hybrid'?'Очно и онлайн':'Очно';
      const address=m.a?(m.grp&&m.grp.city?PLACE(m.grp.city)+', ':'')+A[m.a][0]:m.plat||'Онлайн';const entry=m.a&&A[m.a][1]?A[m.a][1]:'';
      li.innerHTML=`<div class="agenda-time"><span>${m.t}</span><small>до ${fmt(mins(m.t)+60)}</small></div><div class="agenda-info"><button class="agenda-name" type="button">${esc(m.grp.name)}</button><p>${esc((state.fCity==='Все'&&m.city!=='Онлайн'?m.city+', ':'')+address)}</p>${entry?`<small class="agenda-entry">${esc(entry)}</small>`:''}<div class="agenda-meta"><span class="${status==='Открытое'?'is-open':''}" title="${status==='Открытое'?'Может прийти любой: родственник, друг, специалист':'Для всех, кто хочет бросить пить, в том числе впервые'}">${status}</span><span>${type}</span>${(m.grp.tags||[]).map(t=>`<span>${esc(t)}</span>`).join('')}</div><small class="status-hint">${status==='Открытое'?'Открытое — может прийти любой: родственник, друг, специалист':'Закрытое — для всех, кто хочет бросить пить, в том числе впервые'}</small></div><div class="agenda-actions"></div>`;
      li.querySelector('.agenda-name').onclick=()=>openGroup(m.g);
      const actions=li.querySelector('.agenda-actions');for(const[label,url]of [['Маршрут',mapUrl(m)],['Подключиться',m.link]]){if(!url)continue;const a=document.createElement('a');a.className='btn line small';a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener';actions.append(a)}list.append(li);
    });group.append(list);box.append(group);
  });
  if(window.ScheduleAnim)ScheduleAnim.play(snap);
}

/* ---------- ОНЛАЙН ---------- */
/* Дни недели коротко: «каждый день», «Пн–Пт», «Сб и Вс», «Пн, Ср, Пт» */
function daysText(list){
  const d=[...new Set(list)].sort((a,b)=>a-b);if(d.length===7)return "каждый день";
  const parts=[];for(let i=0;i<d.length;){let j=i;while(j+1<d.length&&d[j+1]===d[j]+1)j++;parts.push(j-i>=2?DSHORT[d[i]]+"–"+DSHORT[d[j]]:d.slice(i,j+1).map(x=>DSHORT[x]).join(", "));i=j+1}
  return parts.join(", ").replace(/, ([^,]+)$/,d.length===2?" и $1":", $1");
}
function renderOnline(){
  const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const where=p=>p==="MAX"?"мессенджер MAX":(p||"онлайн");
  /* номера и коды в тексте доступа — кнопки, копируются нажатием (copy.js). Пароль с буквами («Aa1234») копируется целиком */
  const access=v=>esc(v).replace(/(^|[^\p{L}\p{N}&#])(\d[\d ]{2,}\d|(?=[A-Za-z]*\d)[A-Za-z0-9]{4,})(?=[.!?]?(?:[\s,;:)»&<]|$))/gu,(s,b,n)=>`${b}<button type="button" class="copy" data-copy="${n.replace(/ /g,"")}" aria-label="Скопировать ${n}">${n}</button>`);
  const occ=[],always=[];
  ONLINE.forEach(o=>{
    if(o.everyHours){always.push(o);return}
    const shift=(VL_OFFSET-(TZ_OFFSET[o.tz]??VL_OFFSET))*60;
    (o.times||[]).forEach(x=>(x.days||[]).forEach(d=>{const v=mins(x.time)+shift;
      occ.push({d:((+d-1+Math.floor(v/1440))%7+7)%7+1,t:fmt(v),name:o.name,plat:o.platform,access:o.access,link:o.link,note:o.tz==="MSK"?x.time+" по Москве":""})}));
  });
  M.filter(m=>(m.type==="online"||m.type==="hybrid")&&m.grp.city!=="Онлайн").forEach(m=>{const g=m.grp;
    occ.push({d:m.d,t:m.t,name:g.name+(g.city!=="Владивосток"?", "+g.city:"")+((g.tags||[]).includes("женская")?", женская группа":""),plat:m.plat,link:m.link,local:true,
      note:m.type==="hybrid"?"одновременно с очным собранием":(g.onlineNote||"")})});
  const seen=new Set();const all=occ.filter(o=>{const k=o.d+"|"+o.t+"|"+o.name;if(seen.has(k))return false;seen.add(k);return true});
  const daysBox=$("#oday"),list=$("#ogrid"),night=$("#onight");
  let sel=0; // 0 = сегодня
  try{night.checked=localStorage.getItem("aa-online-night")==="hide"}catch(e){}
  function draw(){
    const now=nowVl(),day=((now.day-1+sel)%7)+1;
    daysBox.innerHTML="";
    for(let k=0;k<7;k++){const dd=((now.day-1+k)%7)+1,dt=new Date(Date.now()+VL_OFFSET*3600e3+k*864e5);
      const b=document.createElement("button");b.type="button";b.className="oday-btn";b.setAttribute("aria-pressed",String(k===sel));
      b.textContent=k===0?"Сегодня":k===1?"Завтра":DSHORT[dd]+" "+dt.getUTCDate();b.onclick=()=>{sel=k;draw()};daysBox.append(b)}
    let rows=all.filter(o=>o.d===day).sort((a,b)=>mins(a.t)-mins(b.t)||(b.local?1:0)-(a.local?1:0));
    if(sel===0)rows=rows.filter(o=>mins(o.t)+60>now.min);
    if(night.checked)rows=rows.filter(o=>mins(o.t)>=420);
    const row=(o,live)=>`<div class="orow${live?" live":""}${o.local?" local":""}"${live?` style="--live:${(now.min-mins(o.t))/60}"`:""}>
      <span class="orow-time">${o.t}</span><span class="orow-name">${esc(o.name)}</span>
      <span class="orow-meta">${live?'<b class="orow-live">идёт, ещё '+(60+mins(o.t)-now.min)+'\u00a0мин</b>':""}<span class="orow-plat">${esc(where(o.plat))}</span>${o.access?`<span>${access(o.access)}</span>`:""}${o.note?`<span>${esc(o.note)}</span>`:""}</span>
      <a class="orow-go" href="${esc(o.link)}" target="_blank" rel="noopener" aria-label="Подключиться: ${esc(o.name)}">Подключиться</a></div>`;
    const alw=always.map(o=>{const step=o.everyHours,off=TZ_OFFSET[o.tz]??VL_OFFSET,hTz=Math.floor(((now.min/60)-VL_OFFSET+off+48))%24;
      const toV=h=>pad(((h-off+VL_OFFSET)%24+24)%24)+":00";
      let first,live=false,info;
      if(sel===0){let n=hTz+1;while(n%step)n++;live=hTz%step===0;first=live?toV(hTz):toV(n);
        info="круглосуточно, каждые "+step+" ч; ближайшие: "+[0,1,2].map(k=>toV(n+k*step)).join(", ")}
      else{const vs=[];for(let h=0;h<24;h+=step)vs.push(toV(h));vs.sort();first=(night.checked&&vs.find(v=>v>="07:00"))||vs[0];info="круглосуточно, каждые "+step+" ч: "+vs.join(", ")}
      return {m:mins(first)+(live?-1:0),h:`<div class="orow${live?" live":""}"${live?` style="--live:${now.min%60/60}"`:""}><span class="orow-time">${first}</span><span class="orow-name">${esc(o.name)}</span>
      <span class="orow-meta">${live?'<b class="orow-live">идёт, ещё '+(60-now.min%60)+'\u00a0мин</b>':""}<span class="orow-plat">${esc(where(o.platform))}</span>${o.access?`<span>${access(o.access)}</span>`:""}<span>${info}</span></span><a class="orow-go" href="${esc(o.link)}" target="_blank" rel="noopener" aria-label="Подключиться: ${esc(o.name)}">Подключиться</a></div>`}});
    const items=rows.map(o=>({m:mins(o.t),h:row(o,sel===0&&mins(o.t)<=now.min)})).concat(alw).sort((x,y)=>x.m-y.m);
    let html=rows.length?items.map(x=>x.h).join(""):alw.map(x=>x.h).join("")+`<p class="orow-empty">${sel===0?"Сегодня собраний больше нет — посмотрите завтра.":"На этот день собраний нет."}</p>`;
    list.innerHTML=html;
  }
  night.onchange=()=>{try{localStorage.setItem("aa-online-night",night.checked?"hide":"")}catch(e){}draw()};
  draw();setInterval(()=>{if(sel===0)draw()},60000);
}

/* ---------- СОБЫТИЯ ---------- */

if($("#events-list"))$("#events-list").innerHTML=EVENTS.map(e=>{const[d,mo,y]=e.d.split(".");const MN=["","янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
  return `<li class="ev"><time datetime="${y}-${mo}-${d}">${+d} ${MN[+mo]}<small>${y} / публикация</small></time><div><a href="${e.u}"${/^https?:/.test(e.u)?' target="_blank" rel="noopener"':''}>${e.t}</a><p>${e.p}</p></div></li>`}).join("");

/* ---------- КАРТОЧКА ГРУППЫ ---------- */
const dlg=$("#dlg");
function openGroup(id){
  /* группа открывается своей страницей /gruppa/<id>/ — как в городах */
  /* онлайн-группы (content/online.json) своей страницы не имеют: /gruppa/<id>/ уводил на /cities/ — ведём в раздел онлайн-собраний */
  if(GROUPS[id]&&GROUPS[id].city==="Онлайн"){location.hash="#online";return}
  if(GROUPS[id]){location.href='/gruppa/'+encodeURIComponent(id)+'/';return}
  const g=GROUPS[id],ms=M.filter(m=>m.g===id).sort((a,b)=>a.d-b.d||mins(a.t)-mins(b.t));
  $('#dlg-name').textContent=g.name;
  $('#dlg-city').textContent=[g.city,...(g.tags||[])].join(' / ');
  const list=$('#dlg-meet');list.replaceChildren();
  const byDay=new Map();ms.forEach(m=>{if(!byDay.has(m.d))byDay.set(m.d,[]);byDay.get(m.d).push(m)});
  byDay.forEach((items,day)=>{
    const row=document.createElement('li'),label=document.createElement('span'),content=document.createElement('div');label.className='group-day';label.textContent=DAYS[day];
    const times=document.createElement('div');times.className='group-times';
    const byTime=new Map();items.forEach(m=>{if(!byTime.has(m.t))byTime.set(m.t,m.type)});
    byTime.forEach((type,time)=>{const span=document.createElement('span');span.textContent=time+'–'+fmt(mins(time)+60);if(type==='online'||type==='hybrid'){const tag=document.createElement('small');tag.className='group-format';tag.textContent=type==='online'?'онлайн':'очно и онлайн';span.append(tag)}times.append(span)});
    content.append(times);
    const notes=[...new Set(items.map(m=>m.note).filter(note=>note&&!note.includes('по Москве. ID')))];
    notes.forEach(note=>{const text=document.createElement('small');text.className='group-rule';text.textContent=note;content.append(text)});
    row.append(label,content);list.append(row);
  });
  const gal=$('#dlg-photos');gal.replaceChildren();gal.hidden=!g.photos.length;
  gal.dataset.count=Math.min(g.photos.length,5);
  g.photos.slice(0,5).forEach((src,i)=>{const a=document.createElement('a');a.href=src;a.setAttribute('aria-label','Фото '+(i+1)+' из '+g.photos.length+' — открыть крупно');const im=document.createElement('img');im.src=src;im.alt='';im.loading=i?'lazy':'eager';im.decoding='async';a.append(im);if(i===4&&g.photos.length>5){const more=document.createElement('span');more.className='photo-more';more.textContent='+'+(g.photos.length-5);a.append(more)}a.addEventListener('click',e=>{e.preventDefault();window.AA_lightbox&&AA_lightbox(g.photos,i,g.name)});gal.append(a)});
  const how=$('#dlg-how');how.replaceChildren();
  const addresses=[...new Set(ms.filter(m=>m.a).map(m=>m.a))];
  const heading=document.createElement('h4');heading.textContent=addresses.length?'Адрес и как пройти':'Подключение к собраниям';how.append(heading);
  addresses.forEach(key=>{const block=document.createElement('div');block.className='group-location';const address=document.createElement('p');address.textContent=PLACE(g.city)+', '+A[key][0];block.append(address);if(A[key][1]){const entry=document.createElement('small');entry.textContent=A[key][1];block.append(entry)}const m=ms.find(m=>m.a===key),url=mapUrl(m);if(url){const a=document.createElement('a');a.textContent='Построить маршрут';a.href=url;a.target='_blank';a.rel='noopener';block.append(a)}how.append(block)});
  g.about.forEach(t=>{const p=document.createElement('p');p.className='group-about';p.textContent=t;how.append(p)});
  const platforms=[...new Set(ms.map(m=>m.plat).filter(Boolean))];
  if(platforms.length){const text=document.createElement('p');text.className='group-platform';text.textContent=platforms.join(' / ');how.append(text)}
  const access=ms.find(m=>m.note&&m.note.includes('по Москве. ID'));
  if(access){const text=document.createElement('p');text.className='group-access';text.textContent=access.note.split('по Москве. ')[1];how.append(text)}
  const actions=$('#dlg-act');actions.replaceChildren();
  const links=[...new Set(ms.map(m=>m.link).filter(Boolean))];
  links.forEach((url,i)=>{const a=document.createElement('a');a.className='btn primary';a.href=url;a.target='_blank';a.rel='noopener';a.textContent=links.length>1?'Подключиться / '+(i+1):'Подключиться онлайн';actions.append(a)});
  g.phone.split(',').map(x=>x.trim()).filter(Boolean).forEach(ph=>{const a=document.createElement('a');a.className='btn line';a.href='tel:'+ph.replace(/[^\d+]/g,'');a.textContent='Позвонить: '+(g.phonePerson?g.phonePerson+', ':'')+ph;actions.append(a)});
  if(g.channel){const a=document.createElement('a');a.className='btn line';a.href=g.channel;a.target='_blank';a.rel='noopener';a.textContent=/t\.me\//.test(g.channel)?'Канал группы в Telegram':/max\.ru/.test(g.channel)?'Чат группы в MAX':'Канал группы';actions.append(a)}
  dlg.showModal();
}
$("#dlg-x").onclick=()=>dlg.close();
dlg.addEventListener("click",e=>{if(e.target===dlg) dlg.close()});

renderNext(); renderDays(); renderOnline();
/* Ссылка на карточку группы: ?group=briz — для QR-кодов на объявлениях */
{const want=new URLSearchParams(location.search).get('group');if(want&&GROUPS[want])location.replace('/gruppa/'+encodeURIComponent(want)+'/')}
// табло обновляют часы (tb-clock) раз в минуту
