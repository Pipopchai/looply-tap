/* First-use tutorial: 7 short scenes with น้องลูป (brief approved 2026-12-14).
   It reuses the real screens' parts — the glass tag, the painted envelope with 8 code boxes, the sky dial — so what the
   customer learns here looks exactly like what they meet in the app. Shown once to a new account with no items; the
   drawer menu and account settings have "ดูวิธีใช้อีกครั้ง" to replay it. Runs after app.js and uses its globals. */
(function(){
const KEY='looply.tut';
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const N=7;
const ITEMS=['keys','bag','bottle','umb','glass','lunch'];
const POS=[[8,24],[39,20],[69,25],[12,40],[44,36],[71,42]];
const catName=k=>(CATS.find(c=>c[0]===k)||[k,k])[1];
let root=null,cur=-1,timers=[],state={};
const later=(ms,f)=>{timers.push(setTimeout(f,RM?Math.min(ms,60):ms))};
const every=(ms,f)=>{const t=setInterval(f,ms);timers.push(t);return t};
const clearT=()=>{timers.forEach(t=>{clearTimeout(t);clearInterval(t)});timers=[]};
const q=(s,el)=>(el||root).querySelector(s),qa=(s,el)=>[...(el||root).querySelectorAll(s)];
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const G='<div class="tg2"><div class="tgm"><img src="/img/s_w0.webp" alt=""></div><div class="tsay" aria-hidden="true"></div></div>';

function scenes(){
  const box='K7Q2M8XA'.split('').map((c,k)=>`<span data-c="${c}"></span>${k===3?'<i>-</i>':''}`).join('');
  const pr=presets().slice(0,3).map((p,i)=>`<button class="pchip" type="button" data-i="${i}" data-t="${p.t}"><b>${esc(p.l)}</b><span>${p.t}</span></button>`).join('');
  return [
  `<div class="ts t0"><img class="big" src="/img/tut/hd_open.webp" alt=""><div class="logo"><img src="/img/logobig.webp" alt=""></div><div class="wm"><img src="/img/logo.webp" alt="Looply"></div><div class="runner"><img src="/img/s_w0.webp" alt=""></div><div class="tsay"></div><h2 class="ttl">มาเริ่มกันเลย</h2><p class="hint">ใช้เวลาไม่ถึง 1 นาที</p></div>`,
  `<div class="ts t1"><h2 class="ttl">แตะแท็กแรกของคุณ</h2><div class="found">TAP #A7K2 · ยังไม่เปิดใช้งาน</div><div class="tstage"><i class="ring"></i><i class="ring"></i><i class="ring"></i><i class="boom"></i><button class="tag3d" type="button" aria-label="ลองแตะแท็ก"><img src="/img/tag.webp" alt=""><i class="glint"></i></button></div><p class="hint">แตะแท็กกับด้านหลังมือถือ<br>ลองแตะที่แท็กนี้ดูก่อนก็ได้</p>${G}</div>`,
  `<div class="ts t2"><h2 class="ttl">ใส่เลขเปิดใช้งาน</h2><p class="hint top">อยู่ในซองที่มากับแพ็กแท็ก</p><div class="envw"><div class="ei"><img class="back" src="/img/env/back.webp" alt=""><img class="flap" src="/img/env/flap.webp" alt=""><div class="slip"><small>เลขเปิดใช้งาน</small><b>K7Q2-M8XA</b><small>ใช้กับแท็กทุกชิ้นในซองนี้</small></div><img class="front" src="/img/env/front.webp" alt=""><img class="seal" src="/img/applogo.webp" alt=""></div></div><div class="boxes">${box}</div><div class="pack">${[['A7K2','แตะแล้ว'],['B3P9','รอแตะ'],['C8M1','รอแตะ']].map((t,k)=>`<div class="pt${k?'':' first'}"><img src="/img/tag.webp" alt=""><b>#${t[0]}</b><small>${t[1]}</small></div>`).join('')}</div>${G}</div>`,
  `<div class="ts t3"><h2 class="ttl">แท็กนี้ติดกับอะไร?</h2>${ITEMS.map((k,i)=>`<button class="bub" type="button" data-k="${k}" style="left:${POS[i][0]}%;top:${POS[i][1]}%;animation-delay:-${i*.7}s"><img src="/img/${k}.webp" alt="${esc(catName(k))}"></button>`).join('')}<div class="mini"><img src="/img/tag.webp" alt=""></div><div class="lbl"></div>${G}</div>`,
  `<div class="ts t4"><h2 class="ttl">เตือนให้หยิบตอนกี่โมง?</h2><div class="dwrap">${dialHTML(7,30,'จันทร์–ศุกร์')}<div class="pchips">${pr}</div></div>${G}</div>`,
  `<div class="ts t5"><div class="lock"><div class="lt"><div>${new Date().toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long'})}</div><b>17:30</b></div><div class="noti"><img src="/img/applogo.webp" alt=""><p><small>ตอนนี้</small><b>Looply Tap</b><br>อย่าลืมพวงกุญแจนะ! แตะแท็กก่อนออกจากออฟฟิศ</p></div>${G}</div><div class="ios"><h2 class="ttl">เพิ่ม Looply Tap ไว้ที่หน้าโฮม</h2><div class="steps"><div>1. แตะปุ่มแชร์ด้านล่าง</div><div>2. เลือก "เพิ่มไปยังหน้าจอโฮม"</div><div>3. กด "เพิ่ม" แล้วเปิดจากไอคอน</div></div>${G.replace('tg2','tg2 mid')}<div class="bar"><i></i><i></i><span class="share"><span class="pulse"></span><svg viewBox="0 0 26 28" aria-hidden="true"><path d="M13 2v15M7 8l6-6 6 6" fill="none" stroke="#2f6bff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 12H4v14h18V12h-4" fill="none" stroke="#2f6bff" stroke-width="2.4" stroke-linejoin="round"/></svg></span><i></i><i></i></div><div class="isheet"><div>คัดลอก</div><div>เพิ่มบุ๊กมาร์ก</div><div class="hl">เพิ่มไปยังหน้าจอโฮม <span>＋</span></div></div></div></div>`,
  `<div class="ts t6"><div class="badge"><svg viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="tutG" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#5ee7ff"/><stop offset=".5" stop-color="#7B5CFF"/><stop offset="1" stop-color="#ff7ad9"/></linearGradient></defs><circle cx="80" cy="80" r="70" fill="rgba(255,255,255,.6)" stroke="rgba(106,76,245,.15)" stroke-width="12"/><circle class="pr" cx="80" cy="80" r="70"/></svg><small>วันที่</small><div class="n"><span>1</span></div></div><h2 class="ttl">ไม่ลืมของ วันที่ 1<small>พรุ่งนี้มาต่อวันที่ 2 กัน</small></h2>${G}<canvas></canvas></div>`];
}
const CTA=['เริ่มเลย','ต่อไป','ต่อไป','ใช่ อันนี้แหละ','ตั้งเวลานี้','เปิดการแจ้งเตือน',''];

/* guide: small น้องลูป walks in from the left and speaks (bubble + her recorded voice) */
function gSay(el,txt,pose,clip){const g=q('.tg2',el);if(!g)return;if(pose)q('img',g).src='/img/'+pose+'.webp';const s=q('.tsay',g);s.classList.remove('on');void s.offsetWidth;s.textContent=txt;s.classList.add('on');if(clip!==false)voice(clip||txt)}
function gWalk(el,pose,txt,clip){const g=q('.tg2',el);if(!g)return;const gm=q('.tgm',g),im=q('img',gm);gm.getAnimations().forEach(a=>a.cancel());let f=0;const iv=every(90,()=>{im.src='/img/s_w'+(f++%7)+'.webp'});
  const an=gm.animate([{transform:'translateX(-170%)'},{transform:'none'}],{duration:RM?1:900,easing:'cubic-bezier(.3,.7,.4,1)',fill:'forwards'});
  an.onfinish=()=>{clearInterval(iv);im.src='/img/'+pose+'.webp';gSay(el,txt,null,clip)}}
function burstAt(host,x,y){if(RM)return;const cols=['#7B5CFF','#5ee7ff','#ff7ad9','#ffd45e'];for(let k=0;k<18;k++){const b=document.createElement('span');b.className='bit';b.style.left=x+'px';b.style.top=y+'px';b.style.background=cols[k%4];host.appendChild(b);const a=k/18*Math.PI*2,d=70+Math.random()*60;
  b.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d}px)) scale(.3)`,opacity:0}],{duration:800,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>b.remove()}}

/* ---- scene actions ---- */
function hitTag(){const el=sc(1);if(state.hit)return;state.hit=1;el.classList.add('hit');const st=q('.tstage',el);st.classList.remove('hit');void st.offsetWidth;st.classList.add('hit');
  const r=q('.tag3d',el).getBoundingClientRect(),h=el.getBoundingClientRect();burstAt(el,r.left-h.left+r.width/2,r.top-h.top+r.height/2);gSay(el,'เจอแล้ว! ต่อไปใส่เลขในซองนะ','s_jump');vib(35)}
function pick(k){const el=sc(3),b=q(`.bub[data-k="${k}"]`,el);if(!b||state.picked)return;state.picked=k;const m=q('.mini',el),br=b.getBoundingClientRect(),mr=m.getBoundingClientRect();
  const dx=mr.left+mr.width/2-(br.left+br.width/2),dy=mr.top+mr.height/2-(br.top+br.height/2);b.style.animation='none';
  const an=b.animate([{transform:'none'},{transform:`translate(${dx*.6}px,${dy*.6-40}px) scale(1.1)`,offset:.55},{transform:`translate(${dx}px,${dy}px) scale(.15)`,opacity:.2}],{duration:RM?1:750,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'});
  an.onfinish=()=>{m.classList.remove('gulp');void m.offsetWidth;m.classList.add('gulp');const l=q('.lbl',el);l.textContent=catName(k);l.classList.add('on');qa('.bub',el).forEach(x=>{if(x!==b)x.style.opacity=.35});
    const n=catName(k);gSay(el,n+'!','s_joy',n+'เหรอ เก็บไว้ให้ดีนะ ฉันช่วยดูเอง');vib(15)}}
function sweep(to){const from=state.h==null?7.5:state.h,st=performance.now(),D=RM?1:900;cancelAnimationFrame(state.raf);
  (function f(){const p=Math.min(1,(performance.now()-st)/D),e=1-Math.pow(1-p,3),h=from+(to-from)*e;setDial(h);if(p<1)state.raf=requestAnimationFrame(f)})()}
function setDial(h){h=((h%24)+24)%24;scr._dial&&scr._dial.put(Math.round(h*60/5)*5)}
function step5(n){qa('.steps div',sc(5)).forEach((d,k)=>d.classList.toggle('on',k===n));q('.isheet',sc(5)).classList.toggle('on',n>=1)}
function confetti(){if(RM)return;const el=sc(6),cv=q('canvas',el),cx=cv.getContext('2d'),W=cv.width=el.clientWidth*2,H=cv.height=el.clientHeight*2,cols=['#7B5CFF','#5ee7ff','#ff7ad9','#ffd45e','#9bf0c4'];
  const P=Array.from({length:90},()=>({x:W/2,y:H*.3,vx:(Math.random()-.5)*28,vy:-Math.random()*26-8,r:Math.random()*6.28,s:8+Math.random()*10,c:cols[Math.random()*5|0]}));const st=performance.now();
  (function f(){const t=performance.now()-st;cx.clearRect(0,0,W,H);P.forEach(p=>{p.vy+=.9;p.vx*=.985;p.x+=p.vx;p.y+=p.vy;p.r+=.2;cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.globalAlpha=Math.max(0,1-t/1800);cx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);cx.restore()});if(t<1800&&root)requestAnimationFrame(f);else cx.clearRect(0,0,W,H)})()}
const sc=i=>root.querySelectorAll(':scope>.ts')[i];

/* ---- play one scene ---- */
function run(i){clearT();hush();cancelAnimationFrame(state.raf);state={h:state.h};cur=i;
  qa(':scope>.ts').forEach((s,k)=>{s.classList.toggle('on',k===i);s.setAttribute('aria-hidden',k===i?'false':'true');if('inert' in s)s.inert=k!==i});
  qa('.tdots b').forEach((d,k)=>d.classList.toggle('on',k===i));
  const el=sc(i),cta=q('.tcta');cta.textContent=CTA[i];cta.hidden=!CTA[i];root.classList.toggle('dark',i===5);
  el.classList.remove('go','hit','ph2','end','lg','open','out','lift','ok');qa('.tsay',el).forEach(s=>s.classList.remove('on'));
  qa('.tgm',el).forEach(gm=>{gm.getAnimations().forEach(a=>a.cancel());q('img',gm).src='/img/s_w0.webp'});void el.offsetWidth;
  if(i===0){cta.classList.add('wait');const big=q('.big',el),rn=q('.runner',el),ri=q('img',rn);rn.getAnimations().forEach(a=>a.cancel());rn.classList.remove('flip');ri.src='/img/s_w0.webp';big.src='/img/tut/hd_open.webp';big.className='big';void big.offsetWidth;big.className='big in';
    const blink=t=>{later(t,()=>big.src='/img/tut/hd_half.webp');later(t+70,()=>big.src='/img/tut/hd_closed.webp');later(t+160,()=>big.src='/img/tut/hd_half.webp');later(t+230,()=>big.src='/img/tut/hd_open.webp')};
    blink(1000);blink(1800);later(2500,()=>big.className='big out');later(3000,()=>el.classList.add('lg'));
    later(3600,()=>{rn.classList.add('flip');let f=0;const iv=every(75,()=>{ri.src='/img/s_w'+(f++%7)+'.webp'});
      rn.animate([{transform:'translateX(190%)'},{transform:'translateX(-6%)',offset:.85},{transform:'none'}],{duration:RM?1:1200,easing:'cubic-bezier(.2,.6,.3,1)',fill:'forwards'}).onfinish=()=>{clearInterval(iv);rn.classList.remove('flip');ri.src='/img/s_wave.webp';
        const nm=nameNorm(ST.user),s=q(':scope>.tsay',el);s.textContent=nm?'สวัสดีคุณ'+nm+'!':'สวัสดี! ยินดีต้อนรับนะ';s.classList.add('on');
        if(nm&&ST.callName!==false)voiceName('ยินดีต้อนรับนะ!');else voice('ยินดีต้อนรับนะ!')}});
    later(5200,()=>{el.classList.add('end');cta.classList.remove('wait')})}
  else cta.classList.remove('wait');
  if(i===1)later(250,()=>gWalk(el,'s_nfc','แตะแท็กที่หลังมือถือเลย ฉันรออยู่','แตะสติกเกอร์ที่หลังมือถือเลย ฉันรออยู่'));
  if(i===2){const bx=qa('.boxes span',el);q('.boxes',el).classList.remove('ok');bx.forEach(x=>{x.textContent='';x.className=''});
    later(500,()=>el.classList.add('open'));later(1150,()=>el.classList.add('out'));later(2050,()=>el.classList.add('lift'));
    later(300,()=>gWalk(el,'s_talk','อ่านรหัสทีละตัวนะ ฉันดูให้'));later(2300,()=>{bx[0].className='cur'});
    bx.forEach((x,k)=>later(2600+k*300,()=>{x.textContent=x.dataset.c;x.className='f';if(bx[k+1])bx[k+1].className='cur'}));
    later(5100,()=>{el.classList.add('ok');q('.boxes',el).classList.add('ok');gSay(el,'ได้แล้ว! TAP พร้อมใช้งาน','s_joy');vib([20,40,20])})}
  if(i===3){qa('.bub',el).forEach(b=>{b.getAnimations().forEach(a=>{if(!(window.CSSAnimation&&a instanceof CSSAnimation))a.cancel()});b.style.animation='';b.style.opacity=''});q('.lbl',el).classList.remove('on');
    later(250,()=>gWalk(el,'s_talk','แท็กนี้ติดกับอะไรดี?'))}
  if(i===4){initDial(()=>{const t=Math.round((state.h==null?7.5:state.h)*60/5)*5;return [Math.floor(t/60)%24,t%60]},(h,m)=>{state.h=h+m/60;qa('.pchip',el).forEach(c=>c.classList.toggle('on',c.dataset.t===fmtHM(h,m)))});
    setDial(7.5);later(250,()=>gWalk(el,'s_talk','หมุนเข็มเลือกเวลาได้เลย'));
    if(!RM){later(1500,()=>sweep(13));later(2700,()=>sweep(21));later(3900,()=>sweep(17.5))}else later(0,()=>setDial(17.5))}
  if(i===5){el.classList.add('go');step5(-1);later(1300,()=>gWalk(q('.lock',el),'s_talk','เปิดการแจ้งเตือนไว้ ลูปจะเตือนได้แม้อยู่หน้าอื่น'))}
  if(i===6){el.classList.add('go');later(200,()=>gWalk(el,'s_joy','ลูปภูมิใจในตัวคุณจัง!'));later(1300,confetti);later(3200,()=>gSay(el,'พรุ่งนี้เจอกันนะ','s_wave'));
    later(1800,()=>{cta.hidden=false;cta.textContent=ST.items.length?'ไปหน้าหลัก':'เพิ่ม TAP ชิ้นแรก'})}
}

/* the one button of each scene */
function next(){const i=cur,el=sc(i);
  if(i===1&&!state.hit){hitTag();later(1100,()=>run(2));return}
  if(i===3&&!state.picked){pick('keys');later(1500,()=>run(4));return}
  if(i===4){gSay(el,'ตั้งเวลาเรียบร้อย ถึงเวลาแล้วฉันจะเตือนเองนะ','s_joy');vib(15);later(1600,()=>run(5));return}
  if(i===5&&!el.classList.contains('ph2')){askPerm(true);
    if(IS_IOS&&!IS_STANDALONE){el.classList.add('ph2');root.classList.remove('dark');step5(0);q('.tcta').textContent='ต่อไป';later(300,()=>gWalk(q('.ios',el),'s_idle','เฉพาะ iPhone นะ ทำครั้งเดียวพอ'));later(1900,()=>step5(1));later(3700,()=>step5(2));return}
    later(400,()=>run(6));return}
  if(i>=6)return finish(true);
  run(i+1)}

function finish(toAdd){done();close();if(toAdd&&!ST.items.length&&SESS)setTimeout(()=>openOnb(),RM?0:420)}
function done(){try{localStorage.setItem(KEY,'1')}catch(e){}}
function close(){if(!root)return;clearT();hush();cancelAnimationFrame(state.raf);const r=root;root=null;cur=-1;r.classList.remove('show');setTimeout(()=>r.remove(),RM?0:400);
  if(R.name==='item'||R.name==='remset')render()}

function openTut(){if(root)return;if(!SESS)return;if(R.name==='item'||R.name==='remset'){R.stack=[];R.name='home';R.arg=null;render()}
  drawer(false);closeOnb();hush();syncName();
  root=document.createElement('div');root.className='tut';root.id='vTut';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','วิธีใช้ Looply Tap');
  root.innerHTML=`${scenes().join('')}<div class="ttop"><div class="tdots" aria-hidden="true">${'<b></b>'.repeat(N)}</div><button class="tskip" type="button">ข้าม</button></div><button class="tcta" type="button"></button>`;
  $('#app').appendChild(root);
  q('.tskip').addEventListener('click',()=>{done();close()});
  q('.tcta').addEventListener('click',next);
  q('.tag3d',sc(1)).addEventListener('click',()=>{clearT();hitTag()});
  qa('.bub',sc(3)).forEach(b=>b.addEventListener('click',()=>{clearT();pick(b.dataset.k)}));
  qa('.pchip',sc(4)).forEach(c=>c.addEventListener('click',()=>{clearT();const [h,m]=hm(c.dataset.t);sweep(h+m/60)}));
  sc(4).addEventListener('click',e=>{const b=e.target.closest('[data-act=dh]');if(b){clearT();scr._dh&&scr._dh(+b.dataset.v)}});
  sc(4).addEventListener('pointerdown',e=>{if(e.target.closest('#dsvg')){clearT();cancelAnimationFrame(state.raf)}},true);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){done();close()}});
  requestAnimationFrame(()=>{root&&root.classList.add('show');run(0);q('.tcta').focus({preventScroll:true})})}

/* shown once, on its own, to a signed-in account that has nothing yet (not over a tag link that is being opened) */
let checkT=0;
function tutMaybe(){if(root||!SESS||R.name!=='home'||ST.items.length||!window.PROF||!PROF.terms_version)return;try{if(localStorage.getItem(KEY))return;if(sessionStorage.getItem('looply.pendingTag'))return}catch(e){return}
  if($('#vOnb').classList.contains('show'))return;
  clearTimeout(checkT);checkT=setTimeout(()=>{if(R.name==='home'&&SESS&&!ST.items.length&&!$('#vOnb').classList.contains('show')&&!localStorage.getItem(KEY))openTut()},1600)}

window.openTut=openTut;window.tutMaybe=tutMaybe;
document.addEventListener('click',e=>{if(e.target.closest('[data-tut]')){e.preventDefault();openTut()}});
tutMaybe();
})();
