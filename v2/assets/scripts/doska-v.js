/* Три спокойных вида для событий и новостей. Данные и подписи те же, что у доски (doska.js). */
(()=>{
 const D=window.AA_doska;if(!D)return;
 const {future,past,yearAgo,el,link,words}=D;
 const main=future[0]||past[0];if(!main)return;
 const ahead=!!future.length,rest=[...future.slice(1),...past.filter(e=>e!==main)].filter((e,i)=>(i<4||D.start(e)>=yearAgo)&&!/^Информационный листок/i.test(e.t));
 const monthWord=e=>{const a=D.start(e),b=D.end(e),y=b.getFullYear()===new Date(Schedule.today()).getFullYear()?'':' '+b.getFullYear();
   return a.getMonth()===b.getMonth()?D.monthOf(a)+y:`${D.monthOf(a)} – ${b.getDate()} ${D.monthOf(b)}${y}`};
 const isPhoto=e=>D.kind(e)==='is-photo';
 function image(e,cls,lazy){const s=el('span',cls+(isPhoto(e)?' is-photo':'')),im=new Image();im.src=e.img;im.alt=e.imgAlt||'';im.decoding='async';if(lazy)im.loading='lazy';s.append(im);return s}
 function date(e,cls){const t=el('time',cls);t.dateTime=(e.eventDate||e.d).split('.').reverse().join('-');t.append(el('b','',D.numbers(e)),' ',el('span','',monthWord(e)));return t}
 /* ближайшее событие словами: дата, что, где, кнопки */
 function about(e){
   const c=el('div','av-about');
   if(!ahead)c.append(el('p','av-soon',e.eventDate?'Последнее событие':'Последняя новость'));
   const d=el('p','av-when');d.append(date(e,'av-date'));if(ahead)d.append(' ',el('span','av-left',D.left(e)));c.append(d,el('h3','',words(e.t)));
   const f=ahead?D.facts(e):[];
   if(f.length){const ul=el('ul','dk-facts');f.forEach(([ic,t])=>{const li=el('li');li.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${D.ICON[ic]}</svg>`;const s=el('span');ic==='phone'?D.phoned(s,t):s.append(words(t));li.append(s);ul.append(li)});c.append(ul)}
   else if(e.p)c.append(el('p','av-lead',words(e.p)));
   const act=el('div','dk-act'),more=link(e,'btn primary');more.textContent='Подробнее';act.append(more);
   const ext=(href,t)=>{const a=el('a','btn line',t);a.href=href;a.target='_blank';a.rel='noopener';act.append(a)};
   const r=ahead&&D.route(e);if(r)ext(r,'Как доехать');if(ahead&&/^https:/.test(e.link||''))ext(e.link,e.linkTitle||'Открыть ссылку');
   c.append(act);return c;
 }
 const small=e=>{const x=D.extras(e);return x?el('small','',x[0].toUpperCase()+x.slice(1)):''};
 const allLink=()=>{const p=el('p','av-all'),a=el('a','btn line','Все события и новости');a.href='#calendar';p.append(a);return p};

 /* ---------- 1. Программа: список с датами и одна афиша ---------- */
 function programma(root,items,home){
   const box=el('div','pg'),left=el('div','pg-text'),stage=el('div','pg-stage'),pile=el('div','pg-pile'),all=[main,...items];
   const first=el('article','pg-main');first.dataset.i=0;
   if(main.img){const a=link(main,'pg-poster');a.append(image(main,'av-pic'));first.append(a)}
   first.append(about(main));left.append(first);
   const group=(title,list)=>{if(!list.length)return;left.append(el('h3','pg-sub',title));const ol=el('ol','pg-rows');
     list.forEach(e=>{const li=el('li'),a=link(e,'pg-row'),b=el('b','pg-name'),t=el('span','pg-what');a.dataset.i=all.indexOf(e);
       b.append(el('span','pg-ink',words(e.t)));t.append(b,small(e));if(future.includes(e))t.prepend(el('span','av-left',D.left(e)));
       a.append(date(e,'pg-date'),t);if(e.img)a.append(image(e,'av-pic pg-thumb',true));else a.classList.add('no-pic');li.append(a);ol.append(li)});left.append(ol)};
   group('Потом',items.filter(e=>future.includes(e)));group(ahead?'Недавно':'Раньше',items.filter(e=>!future.includes(e)));
   if(home)left.append(allLink());
   const sheets=all.map((e,i)=>{const a=link(e,'pg-sheet');a.tabIndex=-1;a.setAttribute('aria-hidden','true');
     if(e.img)a.append(image(e,'av-pic',i>1));else{const s=el('span','pg-blank');s.append(el('b','',words(e.t)),el('span','',e.p||''));a.append(s)}
     a.append(el('span','pg-cap',D.when(e)));pile.append(a);return a});
   stage.append(pile);box.append(left,stage);root.replaceChildren(box);
   /* афиша справа всегда от той строки, что отмечена маркером */
   const rows=[...left.querySelectorAll('[data-i]')];let now=-1,over=false;
   const set=i=>{if(i===now)return;const back=i<now;sheets.forEach((s,k)=>{s.classList.toggle('is-on',k===i);s.classList.toggle('is-off',k===now);s.classList.toggle('is-back',back)});rows.forEach(r=>r.classList.toggle('is-on',+r.dataset.i===i));now=i};
   set(0);
   rows.forEach(r=>{r.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse'){over=true;set(+r.dataset.i)}});r.addEventListener('focusin',()=>set(+r.dataset.i))});
   left.addEventListener('pointerleave',()=>{over=false});
   const io=new IntersectionObserver(s=>{if(over)return;const hit=s.filter(x=>x.isIntersecting).pop();if(hit)set(+hit.target.dataset.i)},{rootMargin:'-46% 0px -46% 0px'});rows.forEach(r=>io.observe(r));
   return()=>io.disconnect();
 }

 /* ---------- 2. Полочка: афиши стоят, под каждой своя подпись ---------- */
 function polka(root,items,home){
   const box=el('div','pl'),top=el('article','pl-main');
   if(main.img){const a=link(main,'pl-big');a.append(image(main,'av-pic'));top.append(a)}
   top.append(about(main));box.append(top);
   const shelf=el('div','pl-shelf');shelf.tabIndex=-1;
   items.forEach(e=>{const a=link(e,'pl-item'),s=el('span','pl-stand'),c=el('span','pl-label');
     if(e.img)s.append(image(e,'av-pic',true));else{const n=el('span','pl-note');n.append(el('i','',e.p||''));s.append(n)}
     c.append(date(e,'pl-date'));if(future.includes(e))c.append(el('span','av-left',D.left(e)));const b=el('b');b.append(el('span','pg-ink',words(e.t)));c.append(b,small(e));a.append(s,c);shelf.append(a)});
   const n=items.length,cols=n<=5?Math.max(n,3):n===6?3:n<=8?4:5;const free=c=>(c-n%c)%c;[['--n',cols],['--rest',free(cols)],['--rest3',free(3)]].forEach(([k,v])=>shelf.style.setProperty(k,v));
   box.append(shelf);if(home)box.append(allLink());root.replaceChildren(box);
 }

 /* ---------- 3. Карточки: событие и его картинка в одной рамке ---------- */
 function kartochki(root,items,home){
   const box=el('div','kr'),top=el('article','kr-main');
   if(main.img){const a=link(main,'kr-big');a.append(image(main,'av-pic'));top.append(a)}
   top.append(about(main));box.append(top);const g=el('div','kr-grid');
   items.forEach(e=>{const a=link(e,'kr-card'+(e.img?'':' no-pic')),c=el('span','kr-text');c.append(date(e,'kr-date'));if(future.includes(e))c.append(el('span','av-left',D.left(e)));
     const b=el('b');b.append(el('span','pg-ink',words(e.t)));c.append(b,small(e));a.append(c);if(e.img)a.append(image(e,'av-pic',true));g.append(a)});
   box.append(g);if(home)box.append(allLink());root.replaceChildren(box);
 }

 const VIEWS={programma,polka,kartochki};
 const roots=[['home-event-list',4,true],['doska-list',9,false]].map(([id,n,h])=>({root:document.getElementById(id),n,h})).filter(x=>x.root);
 roots.forEach(r=>r.was=[...r.root.childNodes]);
 let stops=[];
 window.AA_doskaView=name=>{stops.forEach(f=>f&&f());stops=roots.map(({root,n,h,was})=>{root.dataset.view=name;if(!VIEWS[name]){root.replaceChildren(...was);dispatchEvent(new Event('resize'));return}return VIEWS[name](root,rest.slice(0,n),h)})};
})();
