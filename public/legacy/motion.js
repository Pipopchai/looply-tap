/* Premium motion: the moments people see most.
   1. a TAP that works: light rings spread from the tag, a check pops, the phone buzzes
   2. got an item back: น้องลูป goes from sad to a happy jump toward you, hearts and confetti
   3. streak: a flame that grows with the days, and a celebration at 7, 30, 60, 100 and 365 days
   4. an item card grows into its page (and shrinks back when you go back)
   Everything is CSS/WAAPI, nothing to download. Reduced motion: no movement, the same information. */
(function(){
const hap=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild};
const later=(ms)=>new Promise(r=>setTimeout(r,ms));

/* ---------- 1. TAP success ---------- */
window.tapFx=function(){
  hap([14,46,26]);
  if(RM)return;
  const ti=document.querySelector('#scr .tapscene .ti'),ar=app.getBoundingClientRect();
  let x=ar.left+ar.width/2,y=ar.top+ar.height*.38;
  if(ti){const r=ti.getBoundingClientRect();if(r.width){x=r.left+r.width/2;y=r.top+r.height/2}}
  const sp=Array.from({length:12},(_,i)=>`<i class="tfx-sp" style="--a:${i*30+(i%2?8:0)}deg;--d:${i%3?92:120}px;--t:${i%4*30}ms"></i>`).join('');
  const o=el(`<div class="tfx" aria-hidden="true" style="--x:${x}px;--y:${y}px"><i class="tfx-fl"></i><i class="tfx-r"></i><i class="tfx-r" style="animation-delay:.13s"></i><i class="tfx-r" style="animation-delay:.26s"></i>${sp}<i class="tfx-ok"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></i></div>`);
  document.body.appendChild(o);setTimeout(()=>o.remove(),1500);
};

/* ---------- confetti on a canvas (shared) ---------- */
function confetti(host,o={}){
  if(RM)return;const cv=document.createElement('canvas');cv.className='mcf';cv.setAttribute('aria-hidden','true');host.appendChild(cv);
  const dpr=Math.min(2,window.devicePixelRatio||1),W=host.clientWidth||innerWidth,H=host.clientHeight||innerHeight;cv.width=W*dpr;cv.height=H*dpr;const cx=cv.getContext('2d');cx.scale(dpr,dpr);
  const cols=o.cols||['#7B5CFF','#5EE7FF','#FF7AD9','#FFD45E','#9BF0C4','#FF9A5C'];const N=o.n||110,t0=performance.now(),dur=o.dur||2800;
  const P=Array.from({length:N},()=>({x:o.x!=null?o.x:Math.random()*W,y:o.y!=null?o.y:-20-Math.random()*H*.3,vx:o.x!=null?(Math.random()-.5)*9:(Math.random()-.5)*2,vy:o.x!=null?-6-Math.random()*7:2+Math.random()*3,r:Math.random()*6.28,vr:(Math.random()-.5)*.3,w:6+Math.random()*6,h:8+Math.random()*8,c:cols[Math.random()*cols.length|0],s:Math.random()<.25}));
  (function f(t){const k=(t-t0)/dur;cx.clearRect(0,0,W,H);
    for(const p of P){p.vy+=.16;p.vx*=.992;p.x+=p.vx+Math.sin((t+p.r*300)/260)*.6;p.y+=p.vy*.9;p.r+=p.vr;cx.save();cx.globalAlpha=Math.max(0,1-Math.max(0,k-.7)/.3);cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;
      if(p.s){cx.beginPath();cx.arc(0,0,p.w/2.4,0,6.28);cx.fill()}else cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.r*2)));cx.restore()}
    if(k<1&&cv.isConnected)requestAnimationFrame(f);else cv.remove()})(t0);
}
window.mConfetti=confetti;

function hearts(m,n=9){if(RM||!m)return;const r=m.getBoundingClientRect();
  for(let i=0;i<n;i++){const h=el(`<i class="mht" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg></i>`);
    h.style.left=(r.left+r.width*(.25+Math.random()*.5))+'px';h.style.top=(r.top+r.height*.3)+'px';document.body.appendChild(h);
    const dx=(Math.random()-.5)*160,up=120+Math.random()*120,s=.7+Math.random()*.7;
    h.animate([{transform:'translate(-50%,0) scale(.2)',opacity:0},{transform:`translate(calc(-50% + ${dx*.4}px),-${up*.35}px) scale(${s})`,opacity:1,offset:.25},{transform:`translate(calc(-50% + ${dx}px),-${up}px) scale(${s*.9}) rotate(${dx/8}deg)`,opacity:0}],{duration:1500+Math.random()*700,delay:i*90,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}).onfinish=()=>h.remove()}}

/* ---------- 2. got the item back: sad → notices you → happy jump toward you ---------- */
async function gotFx(){
  const m=document.querySelector('#scr .fjoy .mas');if(!m||m._got)return;m._got=1;
  const pg=document.querySelector('#scr .fgot');
  if(RM){livePose(m,'joy');hap([20,60,20]);return}
  m._hold=1;livePose(m,'sad');pg&&pg.classList.add('sadin');
  await later(950);if(!m.isConnected)return;
  livePose(m,'ant');await m.animate([{scale:'.8 .8'},{scale:'.86 .72'}],{duration:170,easing:'ease-out',fill:'forwards'}).finished.catch(()=>{});
  pg&&pg.classList.remove('sadin');pg&&pg.classList.add('joyin');
  livePose(m,'jump');hap([18,50,30,50,60]);
  const j=m.animate([{translate:'0 0',scale:'.84 .96'},{translate:'0 -58px',scale:'1.06 1.1',offset:.45},{translate:'0 0',scale:'1.14 1.14',offset:.8},{translate:'0 0',scale:'1 1'}],{duration:820,easing:'cubic-bezier(.3,.7,.4,1)'});
  m.getAnimations().forEach(a=>{if(a!==j&&a.effect&&a.effect.getKeyframes().some(k=>k.scale))a.cancel()});
  setTimeout(()=>{hearts(m,10);confetti(document.body,{n:130})},380);
  await j.finished.catch(()=>{});if(!m.isConnected)return;
  livePose(m,'land');await later(200);livePose(m,'joy');m.dataset.pose='joy';await later(900);m._hold=0;
}

/* ---------- 3. streak: tiers, progress to the next milestone, the celebration ---------- */
const MS=[7,30,60,100,365];
const tierOf=n=>n>=30?5:n>=14?4:n>=7?3:n>=3?2:1;
const nextMs=n=>MS.find(v=>v>n)||null;
const FLAME=`<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="#ID#o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--f1)"/><stop offset="1" style="stop-color:var(--f2)"/></linearGradient><linearGradient id="#ID#i" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFF6C9"/><stop offset="1" style="stop-color:var(--f3)"/></linearGradient></defs><path class="fo" fill="url(##ID#o)" d="M32 3c3.4 10.6 17 16.6 17 33.4A17 17 0 0 1 15 36.4c0-7.6 4.4-12.6 8.6-15.8.6 5.4 3.2 8.6 7 10C29.6 20.4 27.8 12 32 3z"/><path class="fi" fill="url(##ID#i)" d="M32 29c2.2 5.6 8.6 8.4 8.6 16a8.6 8.6 0 0 1-17.2 0c0-4.2 2.2-6.6 4.4-8.4.5 3 2.2 4.4 3.8 5C31.2 38 30 33.6 32 29z"/></svg>`;
let fid=0;const flame=()=>FLAME.replace(/#ID#/g,'fl'+(++fid));
window.streakHTML=function(n,best){if(n<1)return '';const t=tierOf(n),nx=nextMs(n),prev=[0,...MS].filter(v=>v<=n).pop();
  const pct=nx?Math.round((n-prev)/(nx-prev)*100):100;
  const em=t>=3?'<i class="em"></i><i class="em"></i><i class="em"></i>':'';
  return `<div class="streak s${t}" role="status" style="--fs:${[0,.78,.9,1,1.1,1.2][t]}"><span class="fl" aria-hidden="true">${flame()}${em}</span><div class="sx"><b>${n>=2?`ไม่ลืมของมา ${n} วันติดแล้ว!`:'เริ่มนับวันไม่ลืมของแล้ว!'}</b><span>${n>=2?'เก่งมาก รักษาไว้นะ':'พรุ่งนี้มาต่อกัน'}${best>n?` · สถิติ ${best} วัน`:''}</span>${nx?`<span class="sbar" aria-hidden="true"><i style="width:${pct}%"></i></span><small>อีก ${nx-n} วัน ครบ ${nx} วัน</small>`:''}</div></div>`};

const MS_TXT={7:['ครบ 1 สัปดาห์เต็ม!','7 วันติดไม่ลืมของเลย เก่งสุด ๆ'],30:['ครบ 1 เดือนเต็ม!','30 วันติด ไม่ลืมของจนเป็นนิสัยแล้ว'],60:['ครบ 2 เดือนแล้ว!','60 วันติด น้องลูปภูมิใจมาก'],100:['ครบ 100 วัน!','ร้อยวันไม่ลืมของ ตำนานชัด ๆ'],365:['ครบ 1 ปีเต็ม!','365 วันไม่ลืมของ ขอบคุณที่อยู่ด้วยกันนะ']};
window.streakMilestone=function(n,force){if(!MS.includes(n))return false;
  const k='looply.ms.'+n+'.'+(ST.streakLast||'');try{if(!force&&localStorage.getItem(k))return false;localStorage.setItem(k,'1')}catch(e){}
  const [ti,su]=MS_TXT[n],t=tierOf(n);
  const o=el(`<div class="msc s${t}" role="dialog" aria-modal="true" aria-labelledby="mscT"><div class="msc-bg" aria-hidden="true"><i></i><i></i></div><div class="msc-in"><div class="msc-badge" aria-hidden="true"><i class="msc-rays"></i><span class="msc-fl">${flame()}</span><b class="msc-n">0</b></div><p class="msc-k">${n} วันติด</p><h2 id="mscT">${ti}</h2><p class="msc-s">${su}</p><div class="msc-m" aria-hidden="true"><img src="${SP.joy}" alt=""></div><button class="btn msc-ok">เย้! ไปต่อกัน</button></div></div>`);
  document.body.appendChild(o);const nb=o.querySelector('.msc-n'),ok=o.querySelector('.msc-ok');
  const close=()=>{o.classList.add('out');setTimeout(()=>o.remove(),380);document.removeEventListener('keydown',esc)};
  const esc=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',esc);
  ok.addEventListener('click',close);setTimeout(()=>ok.focus({preventScroll:true}),60);
  if(RM){nb.textContent=n;return true}
  requestAnimationFrame(()=>o.classList.add('on'));hap([30,60,30,60,120]);
  const t0=performance.now(),d=Math.min(1400,500+n*25);(function f(t){const k=Math.min(1,(t-t0)/d);nb.textContent=Math.round(n*(1-Math.pow(1-k,3)));if(k<1&&o.isConnected)requestAnimationFrame(f)})(t0);
  setTimeout(()=>{if(o.isConnected)confetti(o,{n:160,dur:3400})},500);
  setTimeout(()=>{if(o.isConnected)confetti(o,{n:70,dur:2600,x:o.clientWidth/2,y:o.clientHeight*.32})},700);
  return true};

/* ---------- 4. an item card grows into its page ---------- */
let FL=null,BK=null;
document.addEventListener('click',e=>{const c=e.target.closest('#scr [data-act="item"]');if(!c||RM)return;
  const img=c.querySelector('img');FL={id:String(c.dataset.id),card:c.getBoundingClientRect(),rad:getComputedStyle(c).borderRadius,img:img?img.getBoundingClientRect():null,src:img?img.currentSrc||img.src:'',fit:img?getComputedStyle(img).objectFit:'contain',t:Date.now()}},true);
window.mBefore=function(){BK=null;if(RM)return;const hp=document.querySelector('#scr .dtl .hpic img');
  if(hp&&lastView.startsWith('item|')){const r=hp.getBoundingClientRect();if(r.width)BK={id:lastView.slice(5),r,src:hp.currentSrc||hp.src}}};
function flyImg(src,from,to,fit,dur,onEnd){const g=new Image();g.src=src;g.className='mfly';g.alt='';g.style.objectFit=fit||'contain';
  Object.assign(g.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'});document.body.appendChild(g);
  const a=g.animate([{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'},{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'}],{duration:dur,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
  a.onfinish=()=>{onEnd&&onEnd();g.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}).onfinish=()=>g.remove()};return a}
window.mAfter=function(){
  if(RM){FL=null;BK=null;return}
  if(R.name==='gotback'&&!reView)gotFx();
  const fl=FL;FL=null;const bk=BK;BK=null;if(reView)return;
  if(fl&&R.name==='item'&&String(R.arg)===fl.id&&Date.now()-fl.t<1500){
    const host=document.querySelector('#scr')||app,hr=host.getBoundingClientRect();
    const gh=el('<div class="mgh" aria-hidden="true"></div>');gh.style.borderRadius=fl.rad;document.body.appendChild(gh);
    gh.animate([{left:fl.card.left+'px',top:fl.card.top+'px',width:fl.card.width+'px',height:fl.card.height+'px',borderRadius:fl.rad,opacity:1},{left:hr.left+'px',top:hr.top+'px',width:hr.width+'px',height:hr.height+'px',borderRadius:'0px',opacity:.95,offset:.62},{left:hr.left+'px',top:hr.top+'px',width:hr.width+'px',height:hr.height+'px',borderRadius:'0px',opacity:0}],{duration:520,easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish=()=>gh.remove();
    const body=document.querySelector('#scr .abody');if(body){body.classList.remove('rise');body.animate([{opacity:0,transform:'translateY(18px) scale(.98)'},{opacity:0,offset:.35},{opacity:1,transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.8,.2,1)'})}
    const tg=document.querySelector('#scr .dtl .hpic img');
    if(tg&&fl.img&&fl.src){const to=tg.getBoundingClientRect();if(to.width){tg.style.opacity='0';flyImg(fl.src,fl.img,to,fl.fit,540,()=>{tg.style.opacity=''})}}
    return}
  if(bk&&R.name!=='item'){const t=document.querySelector(`#scr [data-act="item"][data-id="${CSS.escape(bk.id)}"]`),ti=t&&t.querySelector('img');
    if(!ti)return;const to=ti.getBoundingClientRect();if(!to.width||to.bottom<0||to.top>innerHeight)return;
    ti.style.opacity='0';flyImg(bk.src,bk.r,to,getComputedStyle(ti).objectFit,460,()=>{ti.style.opacity='';t.animate([{transform:'scale(.96)'},{transform:'scale(1.02)'},{transform:'none'}],{duration:320,easing:'ease-out'})})}
};
})();
