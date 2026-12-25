/* «Об АА»: газета на пять страниц. Страницы переключает paintRoute в script-4.js, здесь всё живое:
   лист переворачивается, картинки один раз оживают в цвете, часы идут вместе с чтением,
   цифры, карта, неделя и ближайшее собрание берутся из расписания сайта. */
(()=>{
 const paper=document.getElementById('gazeta');if(!paper)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const $$=(s,r=paper)=>[...r.querySelectorAll(s)];
 const PAGES=['about','chas','shagi','primorye','specialistam'];
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const glue=s=>s.replace(/(^|[\s,(])(ул|пр|пер|д|стр|корп|каб|оф|эт|пос|с|г)\. /g,'$1$2.\u00a0');
 const plural=(n,one,few,many)=>{const a=n%10,b=n%100;return a===1&&b!==11?one:a>1&&a<5&&(b<12||b>14)?few:many};

 /* ---------- картинки ---------- */
 const done=p=>p.classList.add('is-done');
 if(reduced.matches||!('IntersectionObserver' in window))$$('.gz-pic').forEach(done);
 else{const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);
     const p=e.target,im=p.querySelector('.gz-color img'),go=()=>{p.classList.add('is-live');setTimeout(()=>done(p),2900)};im.loading='eager';const start=()=>im.decode?im.decode().then(go,go):go();flying?landed.push(start):start()}),{threshold:.45});
   $$('.gz-pic').forEach(p=>io.observe(p))}

 /* ---------- час на собрании: стрелки показывают то место, которое читают ---------- */
 const steps=$$('.gz-steps li'),dial=paper.querySelector('.gz-dial'),now=paper.querySelector('.gz-now'),arc=paper.querySelector('.gz-arc');
 let on=null;
 function step(li){if(li===on)return;on=li;steps.forEach(x=>x.classList.toggle('is-on',x===li));const{m,a,b}=li.dataset;
   dial.style.setProperty('--m',m);arc.style.strokeDasharray=`${b-a} ${60-(b-a)}`;arc.style.strokeDashoffset=-a;
   now.firstChild.textContent=li.querySelector('time').textContent;now.lastChild.textContent=li.querySelector('h3').textContent}
 function follow(){if(!steps.length||!steps[0].offsetParent)return;const y=innerHeight*(innerWidth>820?.5:.42);let cur=steps[0];for(const s of steps){if(s.getBoundingClientRect().top<y)cur=s}step(cur)}
 let tick=0;addEventListener('scroll',()=>{if(tick)return;tick=requestAnimationFrame(()=>{tick=0;follow()})},{passive:true});
 if(matchMedia('(hover:hover)').matches)steps.forEach(s=>s.addEventListener('mouseenter',()=>step(s)));

 /* ---------- шаги и традиции на телефоне ---------- */
 const twelve=paper.querySelector('.gz-twelve'),sw=$$('.gz-switch button');
 sw.forEach(b=>b.onclick=()=>{twelve.dataset.show=b.dataset.show;sw.forEach(x=>x.setAttribute('aria-pressed',x===b));
   const top=twelve.getBoundingClientRect().top-sw[0].parentNode.offsetHeight;if(top<0)scrollBy({top,behavior:'instant'})});

 /* ---------- ближайшее собрание ---------- */
 function near(){
   const box=document.getElementById('gz-near'),t=nowVl(),city=state.city;
   const list=M.filter(m=>m.type!=='online'&&(city==='Все'||m.city===city)).map(m=>Schedule.next(m,t)).filter(Boolean).filter(x=>x.diff>=0).sort((a,b)=>a.diff-b.diff);
   if(!list.length){box.hidden=true;return}
   const{m,date}=list[0],d=Math.round((date-Schedule.today())/864e5),day=d===0?'Сегодня':d===1?'Завтра':date.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase());
   box.hidden=false;box.querySelector('.gz-near-t').textContent=`${day} в\u00a0${m.t}`;
   box.querySelector('.gz-near-w').textContent=`Группа «${m.grp.name}», ${m.city}, ${glue(A[m.a][0])}. Собрание ${Schedule.status(m,date)==='open'?'открытое, прийти может любой':'закрытое, для тех, кто сам хочет бросить пить'}.`;
   const act=box.querySelector('.gz-btns');act.replaceChildren();
   const g=el('button','btn primary','О группе');g.type='button';g.onclick=()=>openGroup(m.g);act.append(g);
   const u=mapUrl(m);if(u){const a=el('a','btn line','Как доехать');a.href=u;a.target='_blank';a.rel='noopener';act.append(a)}
   const all=el('a','btn line','Всё расписание');all.href='#schedule';act.append(all);
 }

 /* ---------- Приморье: цифры, карта, неделя ---------- */
 const live=M.filter(m=>CITIES.includes(m.city)),groups=Object.entries(GROUPS).filter(([,g])=>CITIES.includes(g.city));
 (()=>{
   const c=new Set(groups.map(([,g])=>g.city)).size,g=groups.length,m=live.length,b='\u00a0';
   document.getElementById('gz-totals').textContent=`${g}${b}${plural(g,'группа','группы','групп')} в${b}${c}${b}${c===1?'городе':'городах и посёлках'}, ${m}${b}${plural(m,'собрание','собрания','собраний')} каждую неделю`;
   document.getElementById('gz-n').textContent=g;
   $$('.gz-map a').forEach(a=>{const n=groups.filter(([,x])=>x.city===a.dataset.city).length;if(!n){a.remove();return}a.querySelector('.gz-dot-c').setAttribute('r',(4.4+Math.sqrt(n)*2.3).toFixed(1));a.setAttribute('aria-label',`${a.dataset.city}: ${n} ${plural(n,'группа','группы','групп')}`)});
 })();
 (()=>{
   const box=document.getElementById('gz-week'),hours=M.map(m=>+m.t.slice(0,2)),h0=Math.min(...hours),h1=Math.max(...hours),today=nowVl().day;
   const t=el('table','gz-grid'),hr=el('tr');t.setAttribute('aria-label','Собрания по дням и часам');hr.append(el('td'));hr.firstChild.style.cssText='border:0;height:auto;width:34px';
   for(let h=h0;h<=h1;h++){const th=el('th','',String(h));th.scope='col';hr.append(th)}
   const head=el('thead');head.append(hr);const body=el('tbody');
   for(let d=1;d<=7;d++){const tr=el('tr',d===today?'is-today':''),th=el('th','',DSHORT[d]);th.scope='row';tr.append(th);
     for(let h=h0;h<=h1;h++){const td=el('td');M.filter(m=>m.d===d&&+m.t.slice(0,2)===h&&(m.type==='online'||CITIES.includes(m.city))).sort((a,b)=>a.t.localeCompare(b.t)).forEach(m=>{
         const b=el('button','gz-dot'+(m.type==='online'?' o':''));b.type='button';const where=m.type==='online'?'онлайн':m.city;
         b.setAttribute('aria-label',`${DAYS[d]}, ${m.t}: группа «${m.grp.name}», ${where}`);b._t=[`«${m.grp.name}»`,`${DAYS[d]}, ${m.t}, ${where}`];b.onclick=()=>{hide();openGroup(m.g)};td.append(b)});tr.append(td)}
     body.append(tr)}
   t.append(head,body);box.append(t);
   const days=new Set(M.map(m=>m.d)).size;if(days<7)box.parentNode.querySelector('h3').textContent='Когда собираются группы';
   /* подсказка у кружка: на компьютере по наведению, с клавиатуры по фокусу */
   const tip=el('div','gz-tip');tip.hidden=true;tip.setAttribute('aria-hidden','true');paper.append(tip);
   function show(b){tip.replaceChildren(el('b','',b._t[0]),el('span','',b._t[1]));tip.hidden=false;const r=b.getBoundingClientRect(),p=paper.getBoundingClientRect();
     const x=Math.min(Math.max(r.left-p.left+r.width/2-tip.offsetWidth/2,8),p.width-tip.offsetWidth-8);tip.style.left=x+'px';tip.style.top=(r.top-p.top-tip.offsetHeight-9)+'px'}
   const hide=()=>{tip.hidden=true};
   t.addEventListener('pointerover',e=>{const b=e.target.closest('.gz-dot');if(b&&e.pointerType==='mouse')show(b)});t.addEventListener('pointerout',hide);
   t.addEventListener('focusin',e=>{if(e.target.matches('.gz-dot:focus-visible'))show(e.target)});t.addEventListener('focusout',hide);
 })();
 /* ближайшее событие с доски объявлений */
 (()=>{const f=window.AA_doska&&AA_doska.future[0],p=document.getElementById('gz-event');if(!f||!p)return;
   const a=el('a');a.href='?news='+f.id;a.dataset.news=f.id;a.append(el('span','mk',f.t));const w=AA_doska.when(f);p.prepend(`${w[0].toUpperCase()+w.slice(1)}: `,a,'. ')})();
 if(!(window.AA_NEWS||[]).some(n=>n.id==='n-kraskino'))document.querySelector('#gz-kraskino [data-news]')?.closest('p').remove();

 /* ---------- перевернуть лист ----------
    Лист поворачивается на месте, там, где читатель нажал. Новая страница ждёт под ним с самого начала:
    если верх газеты ушёл за край экрана, он встаёт к этому краю, поэтому шапка сайта сверху не выскакивает.
    Если старый лист кончается посреди экрана, подвал под ним уезжает вниз, а не пропадает. */
 let flying=null,eye=0,eyeAt=-1e4;const landed=[];
 /* место чтения запоминаем в миг нажатия: Safari при «Назад» прокручивает экран раньше, чем приходит hashchange */
 const mark=()=>{eye=scrollY;eyeAt=performance.now()};
 addEventListener('click',mark,true);addEventListener('popstate',()=>{if(performance.now()-eyeAt>200)mark()});
 const box=(n,dy=0)=>{const r=n.getBoundingClientRect();return{left:r.left,width:r.width,top:r.top+dy,bottom:r.bottom+dy}};
 const ground=n=>{for(;n;n=n.parentElement){const c=getComputedStyle(n);if(c.backgroundImage!=='none'||!/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor))return c.background}return '#fff'};
 /* имена в копии убираем, а штриховке моря даём новое: без имени море на карте в полёте пустеет */
 let copies=0;
 const clean=c=>{c.removeAttribute('id');c.querySelectorAll('[id]').forEach(n=>{const k=n.id;if(n.localName!=='pattern')return n.removeAttribute('id');n.id=`${k}-${++copies}`;
   c.querySelectorAll(`[fill="url(#${k})"]`).forEach(x=>x.setAttribute('fill',`url(#${n.id})`))});c.inert=true;return c};
 /* у листа своя закладка, остальные остаются на месте */
 const tabs=paper.querySelector('.gz-tabs');
 function copy(){const c=paper.cloneNode(false);for(const n of paper.children)if(!n.hidden)c.append(n.cloneNode(true));c.classList.remove('is-lit');
   c.querySelectorAll('.gz-tabs a:not([aria-current])').forEach(a=>{a.style.visibility='hidden'});c.querySelectorAll('.gz-pic.is-live').forEach(done);c.querySelectorAll('img').forEach(i=>{i.loading='eager';i.decoding='sync'});return clean(c)}
 /* сам лист стоит на целых точках, дробный остаток внутри: иначе буквы вздрагивают в первый кадр */
 function leaf(r){const l=el('div','gz-leaf'),c=copy(),x=Math.floor(r.left);l.style.left=x+'px';l.style.width=Math.ceil(r.left+r.width)-x+'px';c.style.cssText=`left:${r.left-x}px;top:${r.top}px;width:${r.width}px`;l.append(c);
   for(const k of ['shade','back']){const n=l[k]=el('div','gz-'+k);n.style.top=Math.max(0,r.top)+'px';n.style.bottom=Math.max(0,innerHeight-r.bottom)+'px';l.append(n)}return l}
 /* всё, что ниже старого листа: край бумаги с тенью и подвал сайта */
 function strip(r,dy){const f=document.querySelector('footer'),s=el('div','gz-strip'),edge=clean(paper.cloneNode(false)),c=clean(f.cloneNode(true));edge.classList.remove('is-lit');
   edge.style.cssText=`left:${r.left}px;width:${r.width}px;box-shadow:${getComputedStyle(paper).boxShadow}`;s.style.top=r.bottom+'px';s.style.background=ground(paper.parentElement);c.style.top=box(f,dy).top-r.bottom+'px';s.append(edge,c);return s}
 function turn(from,to,paint){
   const a=PAGES.indexOf(from),b=PAGES.indexOf(to);if(a<0||b<0||a===b)return false;
   if(flying)flying();
   const y=performance.now()-eyeAt<500?eye:scrollY,dy=scrollY-y,r0=box(paper,dy),phone=innerWidth<=820,seat=r0.top>0?y:Math.max(0,r0.top+y-tabs.offsetHeight-(phone?10:16));
   const place=()=>{paint();scrollTo({top:seat,behavior:'instant'});follow()};
   if(reduced.matches||!paper.animate||document.hidden){place();return true}
   const fwd=b>a,stage=el('div','gz-fly'),old=leaf(r0),foot=r0.bottom<innerHeight-1?strip(r0,dy):null;stage.setAttribute('aria-hidden','true');
   place();
   const r1=box(paper),sheet=fwd?old:leaf(r1),cast=el('div','gz-cast'),under=fwd?r1:r0;
   cast.style.cssText=`left:${under.left}px;width:${under.width}px;top:${Math.max(0,under.top)}px;bottom:${Math.max(0,innerHeight-under.bottom)}px`;
   stage.append(...(fwd?[cast,foot,old]:[foot,old,cast,sheet]).filter(Boolean));paper.closest('section').append(stage);
   paper.classList.toggle('is-blank',!fwd);
   const time=phone?640:820,o={duration:time,easing:fwd?'cubic-bezier(.5,0,.35,1)':'cubic-bezier(.65,0,.5,1)',fill:'both',direction:fwd?'normal':'reverse'};
   const run=[sheet.animate([{transform:'rotateY(0deg) skewY(0deg)',opacity:1},{transform:'rotateY(-34deg) skewY(-2.4deg)',offset:.4},{opacity:1,offset:.86},{transform:'rotateY(-103deg) skewY(0deg)',opacity:0}],o),
     sheet.shade.animate([{opacity:0},{opacity:1}],o),sheet.back.animate([{opacity:0},{opacity:0,offset:.885},{opacity:1,offset:.89},{opacity:1}],o),cast.animate(fwd?[{opacity:1},{opacity:0}]:[{opacity:0},{opacity:1,offset:.45},{opacity:0,offset:.85},{opacity:0}],{duration:time,easing:fwd?o.easing:'linear',fill:'both'})];
   if(foot)run.push(foot.animate([{transform:'none'},{transform:`translateY(${Math.max(0,Math.min(r1.bottom,innerHeight+40)-r0.bottom)}px)`}],{duration:time*.62,easing:'cubic-bezier(.45,0,.2,1)',fill:'both'}));
   if(!fwd)run.push(old.animate([{opacity:1},{opacity:1,offset:.7},{opacity:0}],{duration:time,fill:'both'}));
   const end=()=>{if(flying!==end)return;flying=null;paper.classList.remove('is-blank');run.forEach(x=>x.cancel());stage.remove();landed.splice(0).forEach(f=>f())};flying=end;
   run[0].finished.then(end,end);run[0].ready.then(()=>setTimeout(end,time+400),end);setTimeout(end,time+3000); // отсчёт от первого кадра: на слабом устройстве лист долетает, а не обрывается
   return true;
 }
 /* пальцем: провести влево — следующая страница, вправо — предыдущая */
 let s=null;
 paper.addEventListener('touchstart',e=>{const t=e.touches[0];s=e.touches.length===1&&t.clientX>28&&t.clientX<innerWidth-14?{x:t.clientX,y:t.clientY,t:Date.now()}:null},{passive:true});
 paper.addEventListener('touchend',e=>{if(!s)return;const t=e.changedTouches[0],dx=t.clientX-s.x,dy=t.clientY-s.y,fast=Date.now()-s.t<600;s=null;
   if(!fast||Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*.5)return;const i=PAGES.indexOf(location.hash.slice(1))+(dx<0?1:-1);if(i>=0&&i<PAGES.length)location.hash=PAGES[i]},{passive:true});

 /* рисунок соседней страницы загружаем заранее: иначе под листом, пока он летит, видна пустая рамка */
 const ahead=(id,how)=>$$(`.gz-page[data-p="${id}"] .gz-print>picture:not(.gz-color) img`).forEach(i=>{if(i.loading!=='lazy')return;i.fetchPriority=how;i.decoding='sync';i.loading='eager'});
 const around=()=>{const i=PAGES.indexOf(location.hash.slice(1));if(i>=0&&!navigator.connection?.saveData)[PAGES[i+1],PAGES[i-1]].forEach(p=>p&&ahead(p,'low'))};
 paper.addEventListener('pointerover',e=>{const a=e.target.closest('a[href^="#"]');if(a&&PAGES.includes(a.hash.slice(1)))ahead(a.hash.slice(1),'high')},{passive:true});

 const seen=()=>{near();requestAnimationFrame(follow);document.readyState==='complete'?around():addEventListener('load',around,{once:true})};
 window.AA_gazeta={turn,seen};
 addEventListener('hashchange',seen);seen();
})();
