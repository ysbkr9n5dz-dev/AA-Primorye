/* Просмотр фото поверх страницы: листание стрелками, свайпом и клавишами, закрытие — Esc или ×. */
(()=>{
 const d=document.createElement('dialog');d.className='lightbox';d.setAttribute('aria-label','Просмотр фото');
 d.innerHTML='<figure class="lb-fig"><img alt=""><figcaption class="lb-cap"></figcaption></figure><button type="button" class="lb-x" aria-label="Закрыть">×</button><button type="button" class="lb-prev" aria-label="Предыдущее фото">‹</button><button type="button" class="lb-next" aria-label="Следующее фото">›</button>';
 document.body.append(d);
 const img=d.querySelector('img'),cap=d.querySelector('.lb-cap'),prev=d.querySelector('.lb-prev'),next=d.querySelector('.lb-next');
 let list=[],i=0,title='';
 const show=()=>{img.src=list[i];cap.textContent=(title?title+' · ':'')+(i+1)+' из '+list.length;prev.hidden=next.hidden=list.length<2;[i-1,i+1].forEach(k=>{if(list[k]){const p=new Image();p.src=list[k]}})};
 const go=k=>{if(list.length<2)return;i=(i+k+list.length)%list.length;show()};
 prev.onclick=()=>go(-1);next.onclick=()=>go(1);d.querySelector('.lb-x').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d||e.target.classList.contains('lb-fig'))d.close()});
 d.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')go(-1);if(e.key==='ArrowRight')go(1)});
 let x0=null;d.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});
 d.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)go(dx<0?1:-1);x0=null});
 window.AA_lightbox=(photos,start,name)=>{list=photos;i=start||0;title=name||'';show();d.showModal()};
})();
