/* Доска объявлений: события и новости вместе (главная и раздел «События»).
   Ничего отдельно заполнять не нужно: доска берёт записи из админки и раскладывает их сама.
   Впереди что-то есть: афиша висит крупно, рядом листок с датой, местом, спикером и телефоном
   (строки «Когда:», «Где:», «Спикер —», «Телефон…:» из текста новости). Событие прошло: афиша
   сама становится маленькой. Старше года уходит в «Раньше».
   Окно новости открывает news-archive.js по data-news. */
(()=>{
 const NEWS=window.AA_NEWS||[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const parse=v=>{const[d,m,y]=v.split('.').map(Number);return new Date(y,m-1,d)};
 const start=e=>parse(e.eventDate||e.d),end=e=>parse(e.eventEnd||e.eventDate||e.d);
 const today=Schedule.today(),days=d=>Math.round((d-today)/864e5);
 const part=(d,opt,type)=>new Intl.DateTimeFormat('ru-RU',opt).formatToParts(d).find(p=>p.type===type).value;
 const monthOf=d=>part(d,{day:'numeric',month:'long'},'month');
 const plural=(n,one,few,many)=>{const a=n%10,b=n%100;return a===1&&b!==11?one:a>1&&a<5&&(b<12||b>14)?few:many};
 const dated=NEWS.filter(e=>e.eventDate||e.d);
 const future=dated.filter(e=>e.eventDate&&end(e)>=today).sort((a,b)=>start(a)-start(b));
 const past=dated.filter(e=>!future.includes(e)).sort((a,b)=>start(b)-start(a));
 const yearAgo=new Date(today.getFullYear()-1,today.getMonth(),today.getDate());

 /* ---------- подписи ---------- */
 const numbers=e=>{const a=start(e),b=end(e);return +a===+b?String(a.getDate()):a.getMonth()===b.getMonth()?`${a.getDate()}–${b.getDate()}`:`${a.getDate()}`};
 const when=e=>{const a=start(e),b=end(e),y=b.getFullYear()===today.getFullYear()?'':' '+b.getFullYear();
   return a.getMonth()===b.getMonth()?`${numbers(e)} ${monthOf(a)}${y}`:`${a.getDate()} ${monthOf(a)} – ${b.getDate()} ${monthOf(b)}${y}`};
 const left=e=>{const n=days(start(e));return n<0?'идёт сейчас':n===0?'сегодня':n===1?'завтра':`через ${n} ${plural(n,'день','дня','дней')}`};
 const isSum=e=>!!e.file&&(/svodka/i.test(e.file)||/сводк/i.test(e.fileTitle||''));
 const extras=e=>{const out=[],a=e.audio||[],p=[e.img,...(e.gallery||[])].filter(Boolean).length;
   if(a.length===1){const t=/\(([^)]*(?:ч|мин)[^)]*)\)/.exec(a[0].title||'');out.push('запись'+(t?' '+t[1]:''))}else if(a.length)out.push(`${a.length} ${plural(a.length,'запись','записи','записей')}`);
   if(isSum(e))out.push('краткая сводка');if(p>1)out.push(p+' фото');return out.join(', ')};
 /* предлоги, числа, «ул.» и номер дома не остаются в конце или начале строки одни; «1/2026/27» рвётся после черты */
 const tie=/(^|[\s«(])([А-Яа-яё]{1,2}|\d+|(?:ул|им|пр|пер|стр|каб)\.|г\.) (?=\S)/g;
 const words=t=>t.replace(tie,'$1$2\u00a0').replace(tie,'$1$2\u00a0').replace(/, (?=\d+[а-я]?(?:[,.]|$))/g,',\u00a0').replace(/\/(?=\d)/g,'/\u200b');
 const dot=s=>s.replace(/([а-яёa-z\d]{2,})\.$/i,'$1');                                  // точка в конце строки не нужна, а в «Нина М.» нужна

 /* ---------- листок с данными о событии: из строк самой новости ---------- */
 const ICON={time:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.4 2"/>',place:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',who:'<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20.5c.6-4 3.4-6 7.2-6s6.6 2 7.2 6"/>',money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>',phone:'<path d="m7 3 3 5-2 2a14 14 0 0 0 6 6l2-2 5 3c0 3-2 5-5 4C9 19 5 15 3 8 2 5 4 3 7 3Z"/>'};
 const line=(e,re)=>{for(const s of e.body||[]){const m=re.exec(s);if(m)return m[1].trim()}return''};
 const first=s=>{const m=/^(.*?[а-яёa-z]{3,})\.\s+(?=[А-ЯЁA-Z0-9])/.exec(s);return dot(m?m[1]:s)};
 function facts(e){
   const out=[];
   const w=line(e,/^Когда:\s*(.+)/i).replace(/^\d{1,2}(\s*[–—-]\s*\d{1,2})?\s+[а-яё]+(\s+\d{4}(\s*(года|г\.))?)?,?\s*/i,'');if(w)out.push(['time',dot(w[0].toUpperCase()+w.slice(1))]);
   const p=dot(line(e,/^Где:\s*(.+)/i));if(p)out.push(['place',p]);
   const s=line(e,/^Спикеры?\s*[—–:-]\s*(.+)/i);if(s)out.push(['who',(/^Спикеры/i.test((e.body||[]).find(x=>/^Спикер/i.test(x))||'')?'Спикеры: ':'Спикер ')+first(s)]);
   const m=line(e,/(взнос[^.]*?\d[\d\s]*(?:₽|руб))/i);if(m){const n=/(\d[\d\s]*)(₽|руб)/.exec(m);out.push(['money',(/рекоменд/i.test((e.body||[]).join(' '))?'Рекомендованный взнос ':'Взнос ')+n[1].trim()+'\u00a0₽'])}
   const t=dot(line(e,/^Телефон[^:]*:\s*(.+)/i));if(t)out.push(['phone',t]);
   return out;
 }
 const route=e=>{const p=line(e,/^Где:\s*(.+)/i),s=/((?:ул\.|улица|пр-т|проспект|просп\.|пер\.|переулок|шоссе|бульвар|наб\.)[^,]*,\s*\d+[^\s,.]*)/i.exec(p);if(!s)return'';const c=CITIES.find(x=>p.includes(x))||'Владивосток';return'https://2gis.ru/search/'+encodeURIComponent(c+', '+s[1])};
 /* телефон в тексте превращается в ссылку */
 function phoned(node,text){const m=/\+?[78][\d\s()–-]{9,16}\d/.exec(text);if(!m){node.append(text);return node}const a=el('a','',m[0].replace(/ /g,'\u00a0'));a.href='tel:'+m[0].replace(/[^\d+]/g,'').replace(/^8/,'+7');node.append(text.slice(0,m.index),a,text.slice(m.index+m[0].length));return node}

 /* ---------- бумага на доске ---------- */
 const pin=(cls='')=>{const s=el('span','dk-pin '+cls);s.setAttribute('aria-hidden','true');return s};
 const PINS=['','w','m','','m','w'];
 const kind=e=>{if(!e.img)return'is-text';if(/журнал|жаар|дайджест/i.test(e.t)&&/обложк/i.test(e.imgAlt||''))return'is-mag';return e.imgFit==='contain'||/афиш|обложк|плакат/i.test(e.imgAlt||'')?'is-poster':'is-photo'};
 function picture(e,lazy){const p=el('span','dk-pic'),im=new Image();im.src=e.img;im.alt=e.imgAlt||'';im.decoding='async';if(lazy)im.loading='lazy';p.append(im);return p}
 const link=(e,cls)=>{const a=el('a',cls);a.href='?news='+e.id;a.dataset.news=e.id;return a};
 function caption(e,tag='span'){
   const c=el(tag,'dk-cap');if(future.includes(e)){const n=el('span','dk-next',left(e));c.append(n)}
   const t=el('time','',when(e));t.dateTime=(e.eventDate||e.d).split('.').reverse().join('-');c.append(t,el('b','',words(e.t)));
   const x=extras(e);if(x)c.append(el('small','',x[0].toUpperCase()+x.slice(1)));return c}
 const CLIP='<svg class="dk-clip" viewBox="0 0 15 42" fill="none" stroke="#8d9ab0" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M11.5 11v20.5a4.2 4.2 0 0 1-8.4 0V6.8a3 3 0 0 1 6 0v22.7a1.5 1.5 0 0 1-3 0V12"/><path d="M10.9 11v20.5a3.6 3.6 0 0 1-7.2 0V6.8a2.4 2.4 0 0 1 4.8 0" stroke="#dfe6f0" stroke-width=".6"/></svg>';
 function note(e,i){
   const k=kind(e),a=link(e,'dk-note '+k);
   if(e.img)a.append(picture(e,true));
   a.append(caption(e));if(k==='is-text')a.append(el('p','',e.p||(e.body||[])[0]||''));
   a.prepend(pin(PINS[i%PINS.length]));
   if(isSum(e)){a.classList.add('has-sheet');a.insertAdjacentHTML('beforeend',CLIP)}
   return a;
 }
 function mainEvent(e,isFuture){
   const box=el('article','dk-main'+(e.img?'':' is-bare'));
   if(e.img){const a=link(e,'dk-poster');a.setAttribute('aria-label','Открыть: '+e.t);a.append(pin('l'),pin('r'),picture(e));box.append(a)}
   const c=el('div','dk-card');
   if(!isFuture)c.append(el('p','dk-soon',e.eventDate?'Последнее событие':'Последняя новость'));
   const d=el('time','dk-date');d.dateTime=(e.eventDate||e.d).split('.').reverse().join('-');
   const same=start(e).getMonth()===end(e).getMonth();
   d.append(el('b','',numbers(e)),el('span','',monthOf(start(e))+(same?'':` – ${end(e).getDate()} ${monthOf(end(e))}`)+(isFuture?'':' '+start(e).getFullYear())));c.append(d);
   if(isFuture)c.append(el('span','dk-left',left(e)));
   c.append(el('h3','',words(e.t)));
   const f=isFuture?facts(e):[];
   if(f.length){const ul=el('ul','dk-facts');f.forEach(([ic,t])=>{const li=el('li');li.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[ic]}</svg>`;const s=el('span');ic==='phone'?phoned(s,t):s.append(words(t));li.append(s);ul.append(li)});c.append(ul)}
   else if(e.p)c.append(el('p','',words(e.p)));
   const act=el('div','dk-act'),more=link(e,'btn primary');more.textContent='Подробнее';act.append(more);
   const r=isFuture&&route(e);if(r){const a=el('a','btn line','Как доехать');a.href=r;a.target='_blank';a.rel='noopener';act.append(a)}
   if(isFuture&&/^https:/.test(e.link||'')){const a=el('a','btn line',e.linkTitle||'Открыть ссылку');a.href=e.link;a.target='_blank';a.rel='noopener';act.append(a)}
   c.append(act);box.append(c);return box;
 }

 /* ---------- раскладка: каждый листок занимает столько строк сетки, сколько ему нужно ---------- */
 const boards=[];
 function layout(grid){
   const gap=innerWidth>820?34:22,cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
   for(const n of grid.children){n.style.gridRowEnd='';const h=n.classList.contains('dk-main')?Math.max(...[...n.children].map(c=>c.offsetTop+c.offsetHeight-n.offsetTop),n.offsetHeight):n.offsetHeight;if(h)n.style.gridRowEnd='span '+Math.ceil((h+gap)/2)}
   grid.dataset.cols=cols;
 }
 function build(root,{notes,all}){
   const main=future[0]||past[0];if(!main){root.replaceChildren(el('p','data-note','Записей пока нет.'));return}
   const rest=[...future.slice(1),...past.filter(e=>e!==main)];
   const fresh=rest.filter((e,i)=>i<4||start(e)>=yearAgo).filter(e=>!/^Информационный листок/i.test(e.t));
   const shown=fresh.slice(0,notes);
   const board=el('div','doska is-waiting'),felt=el('div','dk-felt'),grid=el('div','dk-grid');
   grid.append(mainEvent(main,!!future.length));shown.forEach((e,i)=>grid.append(note(e,i)));
   if(all){const a=el('a','dk-note is-all');a.href='#calendar';const more=dated.length-1-shown.length;
     a.append(pin('m'),el('b','','Вся доска'),el('span','',(more>0?`Ещё ${more} ${plural(more,'запись','записи','записей')}, `:'')+'календарь и всё, что было раньше'),el('span','dk-allb','Открыть'));grid.append(a)}
   felt.append(grid);board.append(felt);root.replaceChildren(board);
   const ready=Promise.race([Promise.all([...board.querySelectorAll('img')].slice(0,4).map(im=>im.complete?0:new Promise(r=>{im.onload=im.onerror=r}))),new Promise(r=>setTimeout(r,1600))]);
   board.querySelectorAll('img').forEach(im=>im.addEventListener('load',()=>layout(grid)));
   new ResizeObserver(()=>layout(grid)).observe(grid);
   ready.then(()=>{layout(grid);appear(board)});
   boards.push(grid);return new Set([main,...shown]);
 }
 document.fonts&&document.fonts.ready.then(()=>boards.forEach(layout));

 /* листки прикалываются по одному, когда доска появляется на экране; один раз */
 function appear(board){
   const items=[...board.querySelectorAll('.dk-poster,.dk-card,.dk-note')];
   const show=()=>{board.classList.remove('is-waiting');if(reduced.matches)return;
     items.forEach((n,i)=>{const t=getComputedStyle(n).transform,base=t==='none'?'':t;
       n.animate([{opacity:0,transform:`${base} translateY(-16px) rotate(${i%2?3:-3}deg) scale(1.05)`},{opacity:1,offset:.45},{transform:`${base} translateY(0) rotate(${i%2?-.7:.7}deg) scale(.995)`,offset:.72},{opacity:1,transform:base||'none'}],{duration:520,delay:Math.min(i,8)*70,easing:'cubic-bezier(.3,0,.25,1)',fill:'backwards'});
       n.querySelectorAll('.dk-pin').forEach(p=>p.animate([{transform:'translate(5px,-16px) scale(1.35)',opacity:0},{transform:'translate(5px,-16px) scale(1.35)',opacity:0,offset:.55},{transform:'none',opacity:1}],{duration:560,delay:Math.min(i,8)*70,easing:'cubic-bezier(.5,0,.3,1)',fill:'backwards'}))})};
   if(!('IntersectionObserver' in window)){show();return}
   const io=new IntersectionObserver(s=>{if(s.some(x=>x.isIntersecting)){io.disconnect();show()}},{rootMargin:'0px 0px -12% 0px'});io.observe(board);
 }

 /* ---------- афиша раскрывается в окно новости ---------- */
 let busy=false;
 addEventListener('click',ev=>{
   const t=ev.target.closest('.doska [data-news],.dk-was [data-news]');
   if(!t||ev.button||ev.metaKey||ev.ctrlKey||ev.shiftKey||!window.AA_openNews||!document.startViewTransition||reduced.matches||busy)return;
   const pic=(t.querySelector('.dk-pic img,.dk-row-pic img')||t.closest('.dk-main')?.querySelector('.dk-pic img'));
   ev.preventDefault();ev.stopPropagation();busy=true;
   const root=document.documentElement,dlg=document.querySelector('.news-reader');root.dataset.doskaMove='';
   if(pic)pic.style.viewTransitionName='dk-afisha';
   const vt=document.startViewTransition(()=>{if(pic)pic.style.viewTransitionName='';AA_openNews(t.dataset.news);dlg.style.viewTransitionName='dk-okno';const im=dlg.querySelector('.nr-main img');if(im&&pic)im.style.viewTransitionName='dk-afisha';return im&&!im.complete?Promise.race([im.decode().catch(()=>{}),new Promise(r=>setTimeout(r,160))]):undefined});   // пока ждём картинку, экран стоит: дольше 0,16 с не ждём
   const stop=setTimeout(()=>vt.skipTransition(),1600);
   vt.finished.catch(()=>{}).finally(()=>{clearTimeout(stop);busy=false;delete root.dataset.doskaMove;dlg.style.viewTransitionName='';const im=dlg.querySelector('.nr-main img');if(im)im.style.viewTransitionName=''});
 },true);

 /* ---------- раньше ---------- */
 function earlier(root,shown){
   const old=[...past,...future].filter(e=>!shown.has(e));if(!old.length){root.hidden=true;return}
   root.append(el('h3','','Раньше'));
   const years=[...new Set(old.map(e=>start(e).getFullYear()))].sort((a,b)=>b-a);
   const sheets=old.filter(e=>/^Информационный листок/i.test(e.t)),sheetYear=sheets.length?start(sheets[0]).getFullYear():0;
   years.forEach(y=>{
     const list=old.filter(e=>start(e).getFullYear()===y&&!sheets.includes(e));if(!list.length&&y!==sheetYear)return;
     const sec=el('section','dk-year'),col=el('div');sec.append(el('h4','',String(y)),col);
     list.forEach(e=>{const a=link(e,'dk-row'),p=el('span','dk-row-pic');if(e.img){const im=new Image();im.src=e.img;im.alt='';im.loading='lazy';im.decoding='async';p.append(im)}a.append(p,caption(e));col.append(a)});
     if(y===sheetYear){
       const f=el('div','dk-folder'),pic=el('span','dk-fold'),c=el('div','dk-cap');pic.setAttribute('aria-hidden','true');
       sheets.slice(0,3).reverse().forEach(e=>{const i=el('i');if(e.img)i.style.backgroundImage=`url("${e.img}")`;pic.append(i)});
       c.append(el('time','',`${sheets.length} ${plural(sheets.length,'выпуск','выпуска','выпусков')}`),el('b','',words('Информационные листки Регионального комитета')));
       const s=el('div','dk-sheets');sheets.forEach(e=>{const a=link(e,'');const n=/№\s*\d+/.exec(e.t);a.textContent=(n?n[0].replace(/\s+/,'\u00a0'):e.t)+', '+start(e).getFullYear();a.setAttribute('aria-label',e.t);s.append(a)});
       c.append(s);f.append(pic,c);col.append(f)}
     root.append(sec)});
 }

 const home=document.getElementById('home-event-list');if(home)build(home,{notes:4,all:true});
 const full=document.getElementById('doska-list');
 if(full){const shown=build(full,{notes:9});const was=document.getElementById('doska-was');if(was&&shown)earlier(was,shown)}
 window.AA_doska={future,past,yearAgo,left,when,facts,numbers,monthOf,start,end,extras,words,route,phoned,kind,link,el,ICON,reduced,dated};
})();
