/* Архив новостей и окно чтения новости: текст, фото, аудио, файлы.
   Новость открывается по ссылке ?news=<id> и по любому элементу с data-news. */
(()=>{
 const NEWS=window.AA_NEWS||[];
 const parse=v=>{const[d,m,y]=v.split('.').map(Number);return new Date(y,m-1,d)};
 const fmt=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'});
 const label=e=>{if(!e.eventDate)return e.d?fmt.format(parse(e.d)):'';if(!e.eventEnd)return fmt.format(parse(e.eventDate));const a=parse(e.eventDate),b=parse(e.eventEnd);return a.getMonth()===b.getMonth()?`${a.getDate()}–${fmt.format(b)}`:`${fmt.format(a).replace(/ \d{4}.*$/,'')} – ${fmt.format(b)}`};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const photos=e=>[e.img,...(e.gallery||[])].filter(Boolean);
 const counts=e=>{const p=photos(e).length,a=(e.audio||[]).length,out=[];if(p>1)out.push(p+' фото');if(a)out.push(a+' аудио');if(e.file)out.push(/svodka/i.test(e.file)?'краткая сводка':'файл');return out.join(', ')};

 /* ---------- Окно новости ---------- */
 const dlg=el('dialog','news-reader');dlg.setAttribute('aria-labelledby','nr-title');
 dlg.innerHTML='<div class="nr-in"><button type="button" class="nr-x" aria-label="Закрыть новость">×</button><article class="nr-body"></article></div>';
 document.body.append(dlg);
 const body=dlg.querySelector('.nr-body');
 dlg.querySelector('.nr-x').onclick=()=>dlg.close();
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
 dlg.addEventListener('close',()=>{dlg.querySelectorAll('audio').forEach(a=>a.pause());const u=new URL(location.href);if(u.searchParams.has('news')){u.searchParams.delete('news');history.replaceState(null,'',u)}});
 function open(id){
  const e=NEWS.find(x=>x.id===id);if(!e)return false;
  body.replaceChildren();
  const t=el('time','nr-date',label(e));body.append(t,el('h2','nr-title',e.t));body.querySelector('h2').id='nr-title';
  const pics=[e.img,...(e.gallery||[])].filter((v,k,a)=>v&&a.indexOf(v)===k);const zoom=src=>{window.AA_lightbox&&AA_lightbox(pics,Math.max(0,pics.indexOf(src)),e.t)};
  if(e.img){const f=el('figure','nr-main zoomable'+(e.imgFit==='contain'?' contain':''));const im=document.createElement('img');im.src=e.img;im.alt=e.imgAlt||'';f.append(im);f.tabIndex=0;f.setAttribute('role','button');f.setAttribute('aria-label','Открыть фото крупно');f.onclick=()=>zoom(e.img);f.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();zoom(e.img)}};body.append(f)}
  const text=e.body&&e.body.length?e.body:(e.p?[e.p]:[]);
  text.forEach(p=>body.append(el('p','nr-p',p)));
  /* Краткая сводка: заметная карточка между текстом и аудио */
  const isSum=e.file&&(/svodka/i.test(e.file)||/сводк/i.test(e.fileTitle||''));
  if(isSum){
   const c=el('a','nr-summary');c.href=e.file;c.target='_blank';c.rel='noopener';
   const pic=el('span','nr-sum-pic');if(e.fileCover){const im=document.createElement('img');im.src=e.fileCover;im.alt='';im.loading='lazy';pic.append(im)}else pic.classList.add('doc');
   const tx=el('span','nr-sum-text');
   tx.append(el('span','nr-sum-kicker','Краткая сводка'),el('span','nr-sum-title',e.audio&&e.audio.length?'Не хотите слушать запись целиком?':'Коротко о главном'),
     el('span','nr-sum-lead','Прочитайте краткую сводку: кто выступал, главные мысли, вопросы и ответы. 2–3 страницы — 5–10 минут.'),el('span','nr-sum-btn','Открыть сводку (PDF)'));
   c.append(pic,tx);body.append(c);
  }
  if(e.audio&&e.audio.length){
   const box=el('section','nr-audio');box.append(el('h3',null,'Аудиозаписи'));
   e.audio.forEach((a,i)=>{const row=el('div','nr-track');row.append(el('span','nr-track-title',a.title||('Запись '+(i+1))));const au=document.createElement('audio');au.controls=true;au.preload='none';au.src=a.src;au.addEventListener('play',()=>box.querySelectorAll('audio').forEach(o=>{if(o!==au)o.pause()}));row.append(au);box.append(row)});
   body.append(box);
  }
  if(e.gallery&&e.gallery.length){
   const g=el('section','nr-gallery');g.append(el('h3',null,'Фото'));const grid=el('div','nr-grid');
   e.gallery.forEach((src,i)=>{const a=el('a');a.href=src;a.addEventListener('click',ev=>{ev.preventDefault();zoom(src)});a.setAttribute('aria-label','Фото '+(i+1)+' — открыть крупно');const im=document.createElement('img');im.src=src;im.alt='';im.loading='lazy';im.decoding='async';a.append(im);grid.append(a)});
   g.append(grid);body.append(g);
  }
  const act=el('div','nr-actions');
  if(/^https:/.test(e.link||'')){const a=el('a','btn primary',e.linkTitle||'Открыть ссылку');a.href=e.link;a.target='_blank';a.rel='noopener';act.append(a)}
  if(e.file&&!isSum){const a=el('a','btn',e.fileTitle||(/\.pdf$/i.test(e.file)?'Скачать PDF':'Скачать файл'));a.href=e.file;a.download='';act.append(a)}
  if(/^https?:/.test(e.u||'')){const a=el('a','btn line','Подробнее на сайте источника');a.href=e.u;a.target='_blank';a.rel='noopener';act.append(a)}
  if(e.source)body.append(el('p','nr-source','Источник: '+e.source));
  if(act.childElementCount)body.append(act);
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;dlg.querySelector('.nr-in').scrollTop=0;
  const u=new URL(location.href);u.searchParams.set('news',id);history.replaceState(null,'',u);
  return true;
 }
 window.AA_openNews=open;
 document.addEventListener('click',ev=>{const t=ev.target.closest('[data-news]');if(!t||ev.button||ev.metaKey||ev.ctrlKey||ev.shiftKey)return;if(open(t.dataset.news))ev.preventDefault()});
 const want=new URLSearchParams(location.search).get('news');if(want)setTimeout(()=>open(want),200);

 /* ---------- Архив ---------- */
 const list=document.getElementById('news-archive-list');if(!list)return;
 const key=e=>parse(e.eventDate||e.d);
 NEWS.filter(e=>e.eventDate||e.d).sort((a,b)=>key(b)-key(a)).forEach(e=>{
   const card=el('article','news-card'+(e.img?' has-photo':''));
   const link=el('a','news-card-hit');link.href='?news='+e.id;link.dataset.news=e.id;link.setAttribute('aria-label','Читать: '+e.t);
   if(e.img){const f=el('figure','news-card-photo'+(e.imgFit==='contain'?' contain':''));const im=document.createElement('img');im.src=e.img;im.alt=e.imgAlt||'';im.loading='lazy';im.decoding='async';f.append(im);card.append(f)}
   const b=el('div','news-card-body');
   const t=el('time','news-card-date',label(e));t.dateTime=(e.eventDate||e.d).split('.').reverse().join('-');
   const h=el('h4','news-card-title');h.append(link);link.textContent=e.t;
   b.append(t,h,el('p','news-card-text',e.p));
   const meta=counts(e);const more=el('span','news-card-more-link','Читать'+(meta?' ('+meta+')':''));b.append(more);
   card.append(b);list.append(card);
 });
})();
