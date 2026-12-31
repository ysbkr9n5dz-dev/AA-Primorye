/* ===== Правки 16.11.2026 ===== */
(()=>{
'use strict';

/* Одна дата сверки для всего сайта: меняется только здесь */
const VERIFIED=(((window.AA_CONTENT||{}).schedule||{}).verified)||'15 ноября 2026 года';
document.querySelectorAll('[data-verified]').forEach(el=>{el.textContent=VERIFIED});

/* ---------- Тест «Подходит ли вам АА?» ----------
   Вопросы хранятся на сайте (content/selftest.json). Ответы никуда не отправляются
   и не сохраняются: после закрытия окна они пропадают. */
const opener=document.getElementById('open-selftest');
if(!opener||typeof HTMLDialogElement==='undefined')return;

const dlg=document.createElement('dialog');
dlg.className='selftest ym-disable-clickmap ym-hide-content'; /* Метрика и Вебвизор не видят, что нажали в тесте; см. начало metrika.js */dlg.setAttribute('aria-labelledby','st-title');
dlg.innerHTML='<div class="st-in"><div class="st-head"><b id="st-title">Подходит ли вам АА?</b><button class="st-x" type="button" aria-label="Закрыть тест">×</button></div><div class="st-body" aria-live="polite"></div><div class="st-foot"></div></div>';
document.body.append(dlg);
const body=dlg.querySelector('.st-body'),foot=dlg.querySelector('.st-foot');
dlg.querySelector('.st-x').onclick=()=>dlg.close();
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});

let data=null,answers=[],step=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const btn=(text,cls,on)=>{const b=el('button','st-btn '+(cls||''),text);b.type='button';b.onclick=on;return b};
const link=(text,href,cls)=>{const a=el('a','st-btn '+(cls||''),text);a.href=href;return a};
function screen(nodes,actions){body.replaceChildren(...nodes);foot.replaceChildren(...actions);body.scrollTop=0}
function focusFirst(){const b=foot.querySelector('button,a');if(b)b.focus({preventScroll:true})}

async function load(){
  const local=(window.AA_CONTENT||{}).selftest;
  if(!local||!local.questions||!local.questions.length)throw Error('нет вопросов');
  data=local;return data;
}

function intro(){
  const n=data?data.questions.length:12;
  screen([el('h2',null,'Подходит ли вам АА?'),
    el('p',null,'Этот тест помогает честно ответить себе на один вопрос: есть ли у меня проблема с алкоголем. Его предлагает содружество Анонимные Алкоголики тем, кто сомневается.'),
    el('p',null,n+' вопросов о том, как выпивка влияет на вашу жизнь. На каждый ответьте «да» или «нет». Займёт 3–5 минут.'),
    el('p','st-note','Это не диагноз и не экзамен. Ответы никуда не отправляются и не сохраняются: когда вы закроете окно, они исчезнут. Решение всегда остаётся за вами.')],
   [btn('Начать тест','primary',()=>{answers=[];step=0;window.aaGoal&&aaGoal('test_start');question()})]);
  focusFirst();
}
function question(){
  const qs=data.questions,q=qs[step],bar=el('div','st-progress'),fill=el('i');
  fill.style.width=(step/qs.length*100)+'%';bar.append(fill);
  const nodes=[bar,el('p','st-count','Вопрос '+(step+1)+' из '+qs.length),el('p','st-q',q.q)];
  if(q.more){const d=el('details','st-more');d.append(el('summary',null,'Пояснение'));q.more.split('\n\n').forEach(t=>d.append(el('p',null,t)));nodes.push(d)}
  const answer=v=>{answers[step]=v;step++;step<qs.length?question():result()};
  const acts=[btn('Да','answer',()=>answer(true)),btn('Нет','answer',()=>answer(false))];
  /* прежний ответ после «Назад» подсвечиваем без класса: класс попал бы в запись Вебвизора */
  const old=answers[step]===true?acts[0]:answers[step]===false?acts[1]:null;if(old&&old.animate)old.animate([{background:'#3659a8',color:'#fff'},{background:'#3659a8',color:'#fff'}],{duration:1,fill:'forwards'});
  if(step>0)acts.push(btn('← Назад','ghost',()=>{step--;question()}));
  screen(nodes,acts);requestAnimationFrame(()=>{fill.style.width=((step+1)/qs.length*100)+'%'});focusFirst();
}
function result(){
  window.aaGoal&&aaGoal('test_done');
  const yes=answers.filter(Boolean).length,total=data.questions.length;
  const box=el('div','st-text');
  data.closing.forEach(c=>box.append(el('p',c.sign?'st-sign':null,c.text)));
  screen([el('p','st-count','Готово'),el('p','st-result','«Да» — '+yes+' из '+total),box],
   [link('Найти собрание','#schedule','primary'),link('Позвонить','#phones'),btn('Пройти заново','ghost',()=>{answers=[];step=0;question()})]);
  foot.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>dlg.close()));
  focusFirst();
}
function failed(){
  screen([el('h2',null,'Тест временно недоступен'),el('p',null,'Обновите страницу и попробуйте ещё раз.')],[btn('Попробовать снова','primary',start)]);focusFirst();
}
async function start(){
  screen([el('h2',null,'Подходит ли вам АА?'),el('p','st-note','Загружаем вопросы…')],[]);
  try{await load();intro()}catch(e){failed()}
}
/* Тест открывается и из карточки «Впервые здесь», и по ссылке на главной */
[opener,...document.querySelectorAll('[data-selftest]')].forEach(el=>el.addEventListener('click',e=>{e.preventDefault();if(!dlg.open)dlg.showModal();start()}));
})();
