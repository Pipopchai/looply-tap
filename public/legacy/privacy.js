/* PDPA: the owner's privacy rights inside the app (server: supabase/migrations/20261215200000_pdpa_rights.sql).
   - "ความเป็นส่วนตัวและข้อมูลของฉัน" screen: policy links, marketing consent on/off, download my data, delete account
   - account deletion: password re-check, item photos removed from Storage, then delete_my_account()
   - a banner when the privacy policy / terms changed since the owner last accepted them
   - an anonymous finder can erase the chat they sent (finder_forget)
   Runs after app.js and finder.js and uses their globals. */
(function(){
// Who to contact for rights the app cannot do by itself. Placeholder until the company details are final.
const PRIVACY_EMAIL='support@looplyth.com';
const P={busy:false,err:''};
const sbtn='style="min-height:44px;font-size:16px;padding:0 14px"';
const prof=()=>window.PROF||null;
// accounts made with Google/LINE have no password: they confirm deletion by typing a word instead
const hasPw=()=>{const u=SESS&&SESS.user||{},a=u.app_metadata||{},ps=a.providers||(a.provider?[a.provider]:[]),ids=u.identities||[];if(!ps.length&&!ids.length)return true;return ps.includes('email')||ids.some(i=>i.provider==='email')};
const DEL_WORD='ลบบัญชี';

/* ---------- policy changed: ask to accept the new version ---------- */
window.termsBanner=()=>{const p=prof();if(!SESS||!p||p.terms_version===TERMS_VERSION)return '';
  return `<div class="card pban" role="region" aria-label="นโยบายมีการปรับปรุง"><b>${p.terms_version?'เราปรับปรุงนโยบายความเป็นส่วนตัวและข้อกำหนดการใช้งาน':'ช่วยอ่านนโยบายความเป็นส่วนตัวของเราหน่อยนะ'}</b>
    <p class="mut">อ่าน <a href="/privacy" data-legal="privacy">นโยบายความเป็นส่วนตัว</a> และ <a href="/terms" data-legal="terms">ข้อกำหนดการใช้งาน</a> แล้วกดยอมรับเพื่อใช้งานต่อ</p>
    <button class="btn" data-pact="accept" ${sbtn}>อ่านแล้ว ยอมรับ</button></div>`};

/* ---------- privacy & my data ---------- */
S_.mydata=()=>{const p=prof()||{};return `<div class="abody rise"><h1 class="ttl">ความเป็นส่วนตัวและข้อมูลของฉัน</h1><p class="mut">ดู ดาวน์โหลด หรือลบข้อมูลของคุณได้เองที่นี่ ตามกฎหมายคุ้มครองข้อมูลส่วนบุคคล (PDPA)</p><div style="height:12px"></div>
  <div class="rows">
    <a class="setrow setlink" href="/privacy" data-legal="privacy"><div><b>นโยบายความเป็นส่วนตัว</b><span>เราเก็บอะไร ใช้ทำอะไร เก็บนานแค่ไหน</span></div>${ic('chev','chev')}</a>
    <a class="setrow setlink" href="/terms" data-legal="terms"><div><b>ข้อกำหนดการใช้งาน</b><span>${p.terms_accepted_at?'คุณยอมรับเมื่อ '+new Date(p.terms_accepted_at).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'}):'ข้อตกลงการใช้ Looply Tap'}</span></div>${ic('chev','chev')}</a>
    ${SESS?`<div class="setrow"><div><b>รับข่าวสารและโปรโมชัน</b><span>ถอนความยินยอมได้ทุกเมื่อ ไม่กระทบการใช้งาน</span></div><button class="sw" role="switch" aria-checked="${!!p.marketing_opt_in}" aria-label="รับข่าวสารและโปรโมชัน" data-pact="mkt"></button></div>
    <div class="setrow"><div><b>ดาวน์โหลดข้อมูลของฉัน</b><span>ไฟล์ JSON ของทุกอย่างที่เราเก็บไว้ในบัญชีนี้</span></div><button class="btn ghost" ${sbtn} data-pact="export">ดาวน์โหลด</button></div>
    <button class="setrow setlink" data-go="profile"><div><b>แก้ไขข้อมูลส่วนตัว</b><span>ชื่อ ชื่อเล่น เบอร์มือถือ (ไม่บังคับ)</span></div>${ic('chev','chev')}</button>`:''}
  </div>
  <p class="err" id="pderr" role="alert">${esc(P.err)}</p>
  <div class="card pcontact"><b>สิทธิอื่น ๆ ของคุณ</b><p class="mut">ขอคัดค้าน ขอระงับการใช้ หรือร้องเรียนเรื่องข้อมูลส่วนบุคคล ติดต่อ <b>${esc(PRIVACY_EMAIL)}</b> เราจะตอบภายใน 30 วัน และคุณร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (สคส.) ได้</p></div>
  ${SESS?`<button class="btn danger" data-go="delacct" style="margin-top:18px">ลบบัญชีและข้อมูลทั้งหมด</button>`:''}</div>`};

S_.delacct=()=>`<div class="abody rise"><h1 class="ttl">ลบบัญชี</h1><p class="mut">ลบแล้วกู้คืนไม่ได้</p>${mrow('sad','ไปจริงเหรอ… ลูปจะคิดถึงนะ')}
  <div class="card"><b>สิ่งที่จะถูกลบทันที</b><ul class="pdlist"><li>บัญชี อีเมล รหัสผ่าน ชื่อ เบอร์มือถือ (ถ้าใส่ไว้) และการเชื่อมกับ Google หรือ LINE</li><li>สิ่งของ รูป ข้อความถึงผู้พบ และเวลาเตือนทั้งหมด</li><li>แชทกับคนที่เจอของ และการแจ้งเตือนในทุกเครื่อง</li></ul>
  <p class="mut fsm">TAP ที่คุณเปิดใช้งานจะถูกปลดออกจากบัญชี ใช้เลขเปิดใช้งานในซองเดิมเปิดใช้ใหม่ได้ ข้อมูลในระบบสำรองของผู้ให้บริการคลาวด์จะหมดไปเองภายในรอบการสำรองข้อมูล</p>
  ${hasPw()?`<label class="lab" for="dpw">ใส่รหัสผ่านเพื่อยืนยันว่าเป็นคุณ</label><div class="pwf"><input class="inp" id="dpw" type="password" autocomplete="current-password"><button type="button" class="pweye" data-act="pweye" data-for="dpw" aria-label="แสดงรหัสผ่าน" aria-pressed="false">${ic('eye')}</button></div>`
  :`<label class="lab" for="dpw">พิมพ์คำว่า <b>${DEL_WORD}</b> เพื่อยืนยัน</label><input class="inp" id="dpw" autocomplete="off" placeholder="${DEL_WORD}">`}
  <p class="err" id="derr" role="alert"></p></div>
  <p class="mut fsm" style="margin-top:12px">อยากเก็บข้อมูลไว้ก่อน? <button class="lnk dim" style="width:auto;min-height:0" data-pact="export">ดาวน์โหลดข้อมูลของฉัน</button></p></div>
  <div class="afoot"><button class="btn danger" data-pact="delete">ลบบัญชีถาวร</button><button class="lnk" data-act="backk" style="margin-top:8px;width:100%">ยกเลิก</button></div>`;

/* ---------- actions ---------- */
const errOut=(id,m)=>{const e=$('#'+id);if(e)e.textContent=m};
async function accept(btn){if(!sb||!SESS)return;btn&&btn.setAttribute('aria-disabled','true');
  try{const {error}=await sb.rpc('accept_terms',{p_version:TERMS_VERSION});if(error)throw error;
    window.PROF=Object.assign({},prof(),{terms_version:TERMS_VERSION,terms_accepted_at:new Date().toISOString()});render();toast('ขอบคุณที่อ่านนะ')}
  catch(e){toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง')}finally{btn&&btn.setAttribute('aria-disabled','false')}}
async function setMkt(sw){if(!sb||!SESS)return;const on=sw.getAttribute('aria-checked')!=='true';sw.setAttribute('aria-checked',String(on));
  try{const {error}=await sb.rpc('set_marketing',{p_on:on});if(error)throw error;window.PROF=Object.assign({},prof(),{marketing_opt_in:on});toast(on?'จะส่งข่าวสารให้นะ':'หยุดส่งข่าวสารแล้ว')}
  catch(e){sw.setAttribute('aria-checked',String(!on));toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง')}}
// what this device keeps (settings and pictures stay in the browser; the account copy comes from the server)
function deviceData(){const out={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^looply/.test(k)&&!/^looply\.f\./.test(k))out[k]=k==='looply.photos'?'(รูปที่ย่อไว้ในเครื่อง '+Object.keys(PH||{}).length+' รูป)':localStorage.getItem(k)}}catch(e){}return out}
async function doExport(btn){if(!sb||!SESS||P.busy)return;P.busy=true;btn&&btn.setAttribute('aria-disabled','true');errOut('pderr','');
  try{const {data,error}=await sb.rpc('my_data_export');if(error)throw error;
    const all={about:'ข้อมูลของคุณใน Looply Tap ตามสิทธิขอเข้าถึงและขอรับข้อมูล (PDPA มาตรา 30–31)',account_data:data,this_device:deviceData()};
    const blob=new Blob([JSON.stringify(all,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=u;a.download='looply-tap-data-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
    window.__exported=all;toast('ดาวน์โหลดข้อมูลแล้ว')}
  catch(e){const m='ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง';errOut('pderr',m);errOut('derr',m)}
  finally{P.busy=false;btn&&btn.setAttribute('aria-disabled','false')}}
async function doDelete(btn){if(!sb||!SESS||P.busy)return;const pw=($('#dpw')||{}).value||'';
  const pwAcct=hasPw();
  if(!pwAcct&&pw.trim()!==DEL_WORD){errOut('derr','พิมพ์คำว่า '+DEL_WORD+' ให้ตรงก่อนนะ');$('#dpw')&&$('#dpw').focus();return}
  if(!pw){errOut('derr','ใส่รหัสผ่านก่อนนะ');$('#dpw')&&$('#dpw').focus();return}
  if(!await confirmBox('ลบบัญชีถาวร?','บัญชี สิ่งของ รูป และแชททั้งหมดจะหายไปและกู้คืนไม่ได้','ลบบัญชี','ยกเลิก',true))return;
  P.busy=true;btn&&btn.setAttribute('aria-disabled','true');errOut('derr','');
  try{if(pwAcct){const em=SESS.user&&SESS.user.email;const chk=await sb.auth.signInWithPassword({email:em,password:pw});
    if(chk.error){errOut('derr','รหัสผ่านไม่ถูกต้อง');return}
    if(chk.data&&chk.data.session)SESS=chk.data.session}
    const uid=SESS.user.id,b=sb.storage.from('item-photos');let paths=ST.items.map(i=>uid+'/'+i.id+'.jpg');
    try{if(b.list){const {data}=await b.list(uid,{limit:1000});if(data)paths=paths.concat(data.map(f=>uid+'/'+f.name))}}catch(e){}
    paths=[...new Set(paths)];if(paths.length){try{await b.remove(paths)}catch(e){}}
    await pushDrop();
    const {error}=await sb.rpc('delete_my_account');if(error)throw error;
    try{await sb.auth.signOut()}catch(e){}
    try{Object.keys(localStorage).filter(k=>/^looply/.test(k)&&!/^looply\.(tut|f\.)/.test(k)).forEach(k=>localStorage.removeItem(k));sessionStorage.clear()}catch(e){}
    SESS=null;window.PROF=null;ST=seed();try{PH={}}catch(e){}save();R.stack=[];nav('login',null,{replace:true});toast('ลบบัญชีและข้อมูลของคุณแล้ว')}
  catch(e){errOut('derr','ลบไม่สำเร็จ ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ติดต่อ '+PRIVACY_EMAIL)}
  finally{P.busy=false;btn&&btn.setAttribute('aria-disabled','false')}}
async function finderForget(btn){const me=window.finderSelf&&finderSelf(),tc=me&&me.tc;if(!sb||!tc)return;
  if(!await confirmBox('ลบแชทของคุณ?','ข้อความ รูป และตำแหน่งที่คุณส่งให้เจ้าของจะถูกลบ เจ้าของจะไม่เห็นอีก','ลบแชท','ยกเลิก',true))return;
  btn&&btn.setAttribute('aria-disabled','true');
  try{const {error}=await sb.rpc('finder_forget',{p_tag_code:tc,p_token:me.token(tc)});if(error)throw error;
    try{localStorage.removeItem('looply.f.'+tc)}catch(e){}me.reset();render();toast('ลบแชทของคุณแล้ว')}
  catch(e){toast('ลบไม่สำเร็จ ลองใหม่อีกครั้ง')}finally{btn&&btn.setAttribute('aria-disabled','false')}}

scr.addEventListener('click',e=>{const a=e.target.closest('[data-pact]');if(!a)return;e.preventDefault();
  if(a.getAttribute('aria-disabled')==='true')return;
  switch(a.dataset.pact){case 'accept':accept(a);break;case 'mkt':setMkt(a);break;case 'export':doExport(a);break;case 'delete':doDelete(a);break;case 'fforget':finderForget(a);break}});
})();
