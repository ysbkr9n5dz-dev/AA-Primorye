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
     const p=e.target,im=p.querySelector('.gz-color img'),go=()=>{p.classList.add('is-live');setTimeout(()=>done(p),2900)};im.loading='eager';im.decode?im.decode().then(go,go):go()}),{threshold:.45});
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

 /* ---------- перевернуть лист ---------- */
 let flying=null;
 const copy=()=>{const c=paper.cloneNode(true);c.removeAttribute('id');c.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));c.querySelectorAll('.gz-tip').forEach(n=>n.remove());c.classList.remove('is-lit');c.querySelectorAll('.gz-pic').forEach(p=>{if(p.classList.contains('is-live'))p.classList.add('is-done')});c.inert=true;return c};
 function leaf(rect){const l=el('div','gz-leaf'),c=copy();l.style.left=rect.left+'px';l.style.width=rect.width+'px';c.style.top=rect.top+'px';l.append(c);return l}
 function turn(from,to,paint){
   const a=PAGES.indexOf(from),b=PAGES.indexOf(to);if(a<0||b<0||a===b||reduced.matches||!paper.animate||document.hidden)return false;
   if(flying)flying();
   const fwd=b>a,stage=el('div','gz-fly');stage.setAttribute('aria-hidden','true');
   const r0=paper.getBoundingClientRect(),old=leaf(r0);document.body.append(stage);
   if(!fwd)stage.append(old);
   paint();
   const r1=paper.getBoundingClientRect(),cast=el('div','gz-cast');
   let sheet;if(fwd){cast.style.left=r1.left+'px';cast.style.width=r1.width+'px';cast.style.top=Math.max(0,r1.top)+'px';sheet=old;stage.append(cast,sheet)}else{sheet=leaf(r1);stage.append(sheet)}
   const shade=el('div','gz-shade');shade.style.top=Math.max(0,fwd?r0.top:r1.top)+'px';shade.style.bottom=Math.max(0,innerHeight-(fwd?r0:r1).bottom)+'px';sheet.append(shade);
   const time=innerWidth>820?820:640,k=[{transform:'rotateY(0deg) skewY(0deg)'},{transform:'rotateY(-34deg) skewY(-2.4deg)',offset:.4},{transform:'rotateY(-103deg) skewY(0deg)'}];
   const dir=fwd?'normal':'reverse',ease=fwd?'cubic-bezier(.5,0,.35,1)':'cubic-bezier(.65,0,.5,1)';
   const run=[sheet.animate(k,{duration:time,easing:ease,fill:'both',direction:dir}),shade.animate([{opacity:0},{opacity:1}],{duration:time,easing:ease,fill:'both',direction:dir})];
   if(fwd)run.push(cast.animate([{opacity:1},{opacity:0}],{duration:time,easing:'ease-in',fill:'both'}));
   const end=()=>{if(flying!==end)return;flying=null;run.forEach(x=>x.cancel());stage.remove()};flying=end;
   run[0].finished.then(end,end);setTimeout(end,time+400);
   return true;
 }
 /* пальцем: провести влево — следующая страница, вправо — предыдущая */
 let s=null;
 paper.addEventListener('touchstart',e=>{const t=e.touches[0];s=e.touches.length===1&&t.clientX>28&&t.clientX<innerWidth-14?{x:t.clientX,y:t.clientY,t:Date.now()}:null},{passive:true});
 paper.addEventListener('touchend',e=>{if(!s)return;const t=e.changedTouches[0],dx=t.clientX-s.x,dy=t.clientY-s.y,fast=Date.now()-s.t<600;s=null;
   if(!fast||Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*.5)return;const i=PAGES.indexOf(location.hash.slice(1))+(dx<0?1:-1);if(i>=0&&i<PAGES.length)location.hash=PAGES[i]},{passive:true});

 const seen=()=>{near();requestAnimationFrame(follow)};
 window.AA_gazeta={turn,seen};
 addEventListener('hashchange',seen);seen();
})();
