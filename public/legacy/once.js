/* One-off reminder ("เตือนครั้งเดียว", server: supabase/migrations/20261215190000_once_reminder.sql).
   The owner taps their own tag when it is NOT reminder time (no countdown running, clock reminder not near):
   instead of "confirming" anything, the item opens with quick choices (in 30 min / 1 h / 2 h / 3 h, or pick a time).
   The one-off time lives in items.once_at and never changes the item's regular reminder. Tapping the tag once the
   one-off time has come clears it. Runs after app.js and finder.js and uses their globals. */
(function(){
const OS={id:'',h:0,m:0};let ONCE_OK=false;
const now=()=>Date.now();
const fmtWhen=ms=>whenTxt(ms);
// is this tap the answer to a reminder that is running now? (then it confirms, as before)
function dueNow(it){if(it.due)return true;if(!isClock(it))return it.mode==='on';
  return it.mode==='on'&&((it.nag||0)>0||(it.nextAt&&it.nextAt-now()<=7200000))}
function regularTxt(it){if(isClock(it))return 'เตือนประจำ '+it.at+' · '+daysTxt(it.days==null?127:it.days);if(it.mode==='on')return 'นับถอยหลังทุก '+it.every+' นาที';return 'ยังไม่ได้ตั้งเตือนประจำ'}
async function saveOnce(it,ms){it.onceAt=ms||null;it.onceShown=false;save();
  if(sb&&SESS&&it.cloud){try{const {error}=await sb.from('items').update({once_at:ms?new Date(ms).toISOString():null,once_pushed_at:null}).eq('id',it.id);if(error)throw error}catch(e){if(ms)toast('บันทึกไว้ในเครื่องนี้แล้ว (ยังส่งขึ้นบัญชีไม่ได้)')}}}
// app.js calls this when the owner's own tag is tapped (link opened from the tag). true = handled here.
window.tagTapMine=it=>{
  if(it.onceAt&&it.onceAt<=now()+600000){saveOnce(it,null);if(!dueNow(it)){window.finderClearFor&&finderClearFor(it);R.ctx='';R.stack=[];R.name='home';nav('item',it.id);toast('แตะ '+it.name+' แล้ว ปิดเตือนครั้งเดียวให้แล้วนะ');return true}return false}
  if(dueNow(it))return false;
  window.finderClearFor&&finderClearFor(it);
  const t=new Date(now()+3600000);OS.id='';R.ctx='';R.stack=[];R.name='home';nav('once',it.id);return true};

S_.once=id=>{const it=byId(id);if(!it)return S_.home();
  if(OS.id!==id){OS.id=id;const t=new Date(it.onceAt&&it.onceAt>now()?it.onceAt:Math.ceil((now()+3600000)/300000)*300000);OS.h=t.getHours();OS.m=t.getMinutes()}
  const set=it.onceAt&&it.onceAt>now();
  return `<div class="abody rise oncep"><h1 class="ttl">ตั้งเตือนครั้งเดียว</h1>
    <div class="card oitem"><img src="${pic(it)}" alt=""><div><b>${esc(it.name)}</b><small>${esc(regularTxt(it))}</small><small class="okeep">${ic('check')} เวลาเตือนประจำไม่เปลี่ยน</small></div></div>
    ${set?`<div class="oset" role="status">${ic('bell')}<div><b>จะเตือน${esc(catWord(it))} ${fmtWhen(it.onceAt)}</b><small>เตือนครั้งเดียว แล้วจะหายไปเอง</small></div><button type="button" class="ocancel" data-oact="cancel" data-id="${it.id}">ยกเลิก</button></div>`
      :mrow('wave','หยิบออกไปแป๊บเดียวเหรอ ให้ลูปเตือนครั้งเดียวไหม')}
    <div class="sec">${set?'เปลี่ยนเป็น':'เตือนอีก'}</div><div class="chips ochips" role="group" aria-label="เตือนอีก">${[[30,'30 นาที'],[60,'1 ชม.'],[120,'2 ชม.'],[180,'3 ชม.']].map(([m,l])=>`<button class="chip" data-oact="in" data-m="${m}" data-id="${it.id}">${l}</button>`).join('')}</div>
    <div class="sec">หรือเลือกเวลาเอง</div>${dialHTML(OS.h,OS.m,'')}</div>
    <div class="afoot"><button class="btn" data-oact="at" data-id="${it.id}" id="oAt">${atLabel()}</button><button class="lnk" data-go="home" data-reset="1">ไม่ต้องเตือน</button></div>`};
function atMs(){const d=new Date();d.setHours(OS.h,OS.m,0,0);let t=d.getTime();if(t<=now()+60000)t+=864e5;return t}
function atLabel(){return 'เตือน'+(dayKey(atMs())===dayKey(now())?'วันนี้ ':'พรุ่งนี้ ')+fmtHM(OS.h,OS.m)}

document.addEventListener('click',async e=>{const a=e.target.closest('[data-oact]');if(!a)return;const it=byId(a.dataset.id);if(!it)return;const k=a.dataset.oact;
  if(k==='cancel'){await saveOnce(it,null);render();toast('ยกเลิกเตือนครั้งเดียวแล้ว');return}
  const ms=k==='in'?now()+(+a.dataset.m)*60000:atMs();
  await saveOnce(it,ms);try{pushSync&&pushSync(true)}catch(err){}
  R.stack=[];R.name='home';nav('item',it.id,{replace:true});toast('ลูปจะเตือน'+catWord(it)+' '+fmtWhen(ms)+' ครั้งเดียวนะ');try{pose&&pose('joy',1400)}catch(err){}});

// item page: the pending one-off, with cancel
const _render=render;
window.render=render=function(){_render();
  if(R.name==='once'&&$('#dsvg'))initDial(()=>[OS.h,OS.m],(h,m)=>{OS.h=h;OS.m=m;const b=$('#oAt');if(b)b.textContent=atLabel()});
  if(R.name==='item'){const it=byId(R.arg),d=$('#scr .dtl');if(it&&d&&!R.edit&&it.onceAt&&it.onceAt>now())d.insertAdjacentHTML('afterend',`<div class="oset">${ic('bell')}<div><b>เตือนครั้งเดียว ${fmtWhen(it.onceAt)}</b><small>ไม่เปลี่ยนเวลาเตือนประจำ</small></div><button type="button" class="ocancel" data-oact="cancel" data-id="${it.id}">ยกเลิก</button></div>`)}};

// when the time comes with the app open: the in-app banner (push covers a closed app)
setInterval(()=>{const t=now();ST.items.forEach(it=>{if(!it.onceAt||it.onceShown||it.onceAt>t)return;it.onceShown=true;save();if(it.onceAt<t-3600000)return;
  const nm=catWord(it),n=$('#notif');
  n.innerHTML=`<div class="nh"><img src="/img/applogo.webp" alt=""><span>LOOPLY</span><span>ตอนนี้</span></div><div class="nb"><div><b>ถึงเวลาแล้ว อย่าลืม${esc(nm)}นะ!</b><p>เตือนครั้งเดียวที่ตั้งไว้ แตะ TAP ของ${esc(nm)}เมื่อเก็บแล้ว</p></div><img src="${pic(it)}" alt=""></div><div class="na"><button data-nact="once" data-id="${it.id}">เปิดดู</button></div>`;
  n.classList.add('on');try{say('ถึงเวลาแล้ว อย่าลืม'+nm+'นะ')}catch(e){}try{navigator.vibrate&&navigator.vibrate([120,80,120])}catch(e){}setTimeout(()=>n.classList.remove('on'),14000)})},15000);
$('#notif').addEventListener('click',e=>{const b=e.target.closest('[data-nact=once]');if(!b)return;e.stopImmediatePropagation();$('#notif').classList.remove('on');R.ctx='';nav('item',b.dataset.id)},true);

// load once_at with the other per-account extras (after every pull)
const _li=window.loadInbox;window.loadInbox=async function(){
  if(sb&&SESS){try{const {data,error}=await sb.from('items').select('id,once_at');if(!error&&data){ONCE_OK=true;data.forEach(r=>{const it=byId(r.id);if(it){const v=r.once_at?+new Date(r.once_at):null;if(v!==it.onceAt){it.onceAt=v;it.onceShown=!!(v&&v<=now())}}});save()}}catch(e){}}
  return _li&&_li.apply(this,arguments)};
})();
