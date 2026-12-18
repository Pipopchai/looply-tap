/* Finder chat (server: supabase/migrations/20261215150000_finder_chat.sql).
   Someone taps a tag that has an owner: they see the owner's message (and phone, only if the owner chose to show it),
   น้องลูป asks them to get in touch, and they can chat with the owner with no sign-up and no phone numbers.
   The finder's browser keeps a random token per tag; the server stores only its hash.
   Owners get a push ("มีคนเจอ…") and read and answer in the app (drawer → ข้อความจากคนเจอ).
   When the owner taps the tag again (got it back) the chat is wiped. Runs after app.js and uses its globals. */
(function(){
Object.assign(IC,{
  chat:'<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9.5h8M8 12.5h5"/>',
  send:'<path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/>',
  pin:'<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>',
  cam:'<path d="M4 8h3l2-2.5h6L17 8h3v11H4V8z"/><circle cx="12" cy="13.2" r="3.4"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  block:'<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  shield:'<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6l7-3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>'
});
const F={tc:'',data:null,err:'',busy:false,photo:'',loc:null};   // finder side
const O={id:'',data:null,busy:false,photo:'',loc:null};             // owner side (one chat)
let INBOX=[];window.INBOX_N=0;
const rpc=async(fn,a)=>{const r=await sb.rpc(fn,a);if(r.error)throw r.error;return r.data};
const tokenFor=tc=>{const k='looply.f.'+tc;try{let t=localStorage.getItem(k);if(!t||t.length<32){const b=new Uint8Array(24);crypto.getRandomValues(b);t=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem(k,t)}return t}catch(e){return ''}};
const fmtT=s=>{try{const d=new Date(s),n=new Date();return (d.toDateString()===n.toDateString()?'':d.toLocaleDateString('th-TH',{day:'numeric',month:'short'})+' ')+d.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};
// only Google Maps links become links; everything else stays text (no phishing links from strangers)
const MAPS_RE=/(https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s<>"]*)/g;
const textHTML=t=>esc(t).replace(MAPS_RE,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${ic('pin')} เปิดแผนที่</a>`).replace(/\n/g,'<br>');
const mapUrl=(la,ln)=>`https://www.google.com/maps?q=${(+la).toFixed(6)},${(+ln).toFixed(6)}`;
function msgsHTML(ms,me){
  if(!ms||!ms.length)return '';
  return ms.map(m=>`<div class="fm ${m.from===me?'me':'them'}">${m.photo?`<img class="fph" src="${esc(m.photo)}" alt="รูปที่ส่งมา" loading="lazy">`:''}${m.lat!=null&&m.lng!=null?`<a class="floc" href="${mapUrl(m.lat,m.lng)}" target="_blank" rel="noopener noreferrer">${ic('pin')}<span><b>ตำแหน่งที่ฝากของไว้</b><small>เปิดใน Google Maps</small></span></a>`:''}${m.body?`<p>${textHTML(m.body)}</p>`:''}<time>${fmtT(m.at)}</time></div>`).join('')}
// a chat box that looks like one: visible label, a big white box with a caret-coloured frame, and worded buttons
const composer=(who,st)=>`<div class="fcomp" data-who="${who}"><label class="flab" for="ftxt">${ic('chat')} ${who==='finder'?'พิมพ์ข้อความถึงเจ้าของ':'พิมพ์ตอบคนที่เจอ'}</label>
  <div class="fbox">${st.photo||st.loc?`<div class="fatts">${st.photo?`<div class="fatt"><img src="${st.photo}" alt=""><button type="button" class="fx" data-fact="unphoto" aria-label="เอารูปออก">×</button></div>`:''}${st.loc?`<div class="fatt loc">${ic('pin')} แนบตำแหน่งแล้ว<button type="button" class="fx" data-fact="unloc" aria-label="เอาตำแหน่งออก">×</button></div>`:''}</div>`:''}
  <textarea id="ftxt" class="ftxt" rows="3" maxlength="500" placeholder="${who==='finder'?'แตะตรงนี้เพื่อพิมพ์ เช่น เจอที่ร้านกาแฟชั้น 2 ฝากไว้ที่เคาน์เตอร์':'แตะตรงนี้เพื่อพิมพ์ข้อความ'}"></textarea>
  <div class="frow"><button type="button" class="fib" data-fact="photo">${ic('cam')}<span>รูป</span></button><button type="button" class="fib" data-fact="loc">${ic('pin')}<span>ตำแหน่ง</span></button>
  <button type="button" class="fsend" data-fact="send">ส่ง ${ic('send')}</button></div></div></div>`;
// both sides are told the same thing: the whole chat goes once the owner confirms they got the item back
const wipeNote=who=>`<div class="fwipe" role="note">${ic('info')}<span>${who==='finder'?'ข้อความ รูป และตำแหน่งทั้งหมดในแชทนี้ จะหายไปเมื่อเจ้าของยืนยันว่าได้ของคืนเรียบร้อยแล้ว':'ข้อความ รูป และตำแหน่งทั้งหมดในแชทนี้ (ทั้งของคุณและของคนที่เจอ) จะหายไปเมื่อคุณยืนยันว่าได้ของคืนเรียบร้อยแล้ว'}</span></div>`;

/* ---------- finder screen ---------- */
const oldFound=S_.found;
S_.found=st=>{
  if(st!=='owned'||!window.FOUND_TC)return oldFound(st);
  if(F.tc!==FOUND_TC){F.tc=FOUND_TC;F.data=null;F.err='';F.photo='';F.loc=null;loadFinder()}
  const d=F.data;
  if(!d)return `<div class="abody rise"><h1 class="ttl">ของชิ้นนี้มีเจ้าของแล้ว</h1><p class="mut">${F.err||'กำลังเปิด…'}</p>${mrow('think','รอแป๊บนะ')}</div>`;
  if(d.status!=='owned'){window.FOUND_KIND='found_unknown';return oldFound('owned')}
  const nm=d.name||'ของชิ้นนี้',c=d.chat,ms=c&&c.msgs||[];
  const lost=!!d.lost;window.FOUND_KIND=lost?(c&&c.closed?'found_closed':'found_lost'):'found_owned';
  // not reported lost: only what the item is and whose it is, with น้องลูป standing there blinking. No chat.
  if(!lost){const src=d.photo&&/^https:\/\//.test(d.photo)?d.photo:(IMG[d.cat]||IMG.tag);
    return `<div class="abody rise fpage fown"><p class="fkick">${ic('shield')} TAP ของ Looply · ยืนยันเจ้าของแล้ว</p><h1 class="ttl">ของชิ้นนี้มีเจ้าของแล้ว</h1>
      <div class="card fitem"><span class="fiph${d.photo?' isph':''}"><img src="${esc(src)}" alt="${esc(nm)}"></span><div><small>สิ่งของ</small><b>${esc(nm)}</b><small>เจ้าของ</small><b>${d.owner?esc(d.owner):'ลงทะเบียนแล้ว'}</b></div></div>
      <div class="fstand">${masX('idle')}</div><p class="mb up ctr">${d.owner?'TAP นี้ยืนยันว่าเป็นของคุณ'+esc(d.owner)+'นะ':'TAP นี้ยืนยันเจ้าของของชิ้นนี้นะ'}</p>
      <p class="mut fsm cen">ของหน้าตาเหมือนกันได้ แต่ TAP นี้ลงทะเบียนไว้กับเจ้าของชิ้นนี้คนเดียว</p>
      ${SESS?'':`<button class="lnk" data-act="gologin" style="margin-top:6px;width:100%">เป็นเจ้าของ? เข้าสู่ระบบ</button>`}</div>`}
  let h=lost?`<div class="abody rise fpage lost"><p class="fkick flost">${ic('search')} เจ้าของกำลังตามหาอยู่!</p><h1 class="ttl">คุณเจอ${esc(nm)}ที่เจ้าของทำหาย!</h1>`
    :'';
  if(d.message)h+=`<div class="card fnote"><small>ข้อความจากเจ้าของ</small><p>${esc(d.message)}</p></div>`;
  h+=`<div class="fplead">${mrow('sad','ช่วยติดต่อเจ้าของให้หน่อยนะ เขากำลังตามหาอยู่เลย')}</div>`;
  if(d.phone)h+=`<a class="btn fcall" href="tel:${esc(d.phone.replace(/[^0-9+]/g,''))}">${ic('phone')} โทรหาเจ้าของ ${esc(d.phone)}</a>`;
  if(c&&c.closed)return h+`<div class="card fend">${mrow('joy','เจ้าของได้ของคืนแล้ว ขอบคุณมากเลยนะ!')}<p class="mut">แชทนี้ถูกลบแล้ว</p></div></div>`;
  if(c&&c.blocked)return h+`<div class="card fend"><p class="mut">ส่งข้อความถึงเจ้าของไม่ได้แล้ว</p></div></div>`;
  h+=`<section class="card fchat" aria-label="แชทกับเจ้าของ"><h2>${ic('chat')} ฝากข้อความถึงเจ้าของ</h2><p class="mut fsm">ไม่ต้องสมัครสมาชิก เจ้าของจะเห็นในแอปทันที และไม่มีใครเห็นเบอร์โทรของกันและกัน</p>
    <div class="fmsgs" id="fmsgs" aria-live="polite">${msgsHTML(ms,'finder')}</div>
    ${ms.length?'':`<label class="lab" for="fname">ชื่อเล่นของคุณ (ไม่ใส่ก็ได้)</label><input class="inp" id="fname" maxlength="30" autocomplete="nickname">`}
    <p class="fpriv" id="fnotice">ข้อความ ชื่อเล่น รูป และตำแหน่งที่คุณส่ง จะส่งถึงเจ้าของของชิ้นนี้เท่านั้น เพื่อช่วยให้ได้ของคืน ตำแหน่งจะส่งเฉพาะตอนที่คุณกดแนบเอง ถ้าเจ้าของยังไม่ได้ยืนยัน แชทจะถูกลบเองภายใน 30 วัน ไม่ต้องส่งข้อมูลส่วนตัวที่ไม่จำเป็น · <a href="/privacy#finder" data-legal="privacy">นโยบายความเป็นส่วนตัว</a></p>
    ${composer('finder',F)}<p class="err" id="ferr" role="alert"></p>${wipeNote('finder')}</section>`;
  if(!SESS)h+=`<button class="lnk" data-act="gologin" style="margin-top:6px;width:100%">เป็นเจ้าของ? เข้าสู่ระบบ</button>`;
  return h+'</div>'};
async function loadFinder(quiet){
  const tc=F.tc;if(!tc||!sb)return;
  try{const d=await rpc('finder_view',{p_tag_code:tc,p_token:tokenFor(tc)});if(F.tc!==tc)return;
    const before=JSON.stringify(F.data&&F.data.chat),same=JSON.stringify(F.data)===JSON.stringify(d);F.data=d;
    if(R.name!=='found')return;
    if(quiet&&same)return;
    if(quiet&&$('#fmsgs')&&d.chat&&!d.chat.closed&&!d.chat.blocked){if(before!==JSON.stringify(d.chat)){const box=$('#fmsgs');box.innerHTML=msgsHTML(d.chat.msgs,'finder');box.scrollTop=box.scrollHeight}return}
    render()}
  catch(e){F.err='เปิดไม่สำเร็จ ลองแตะ TAP ใหม่อีกครั้งนะ';if(R.name==='found'&&!F.data)render()}}

/* ---------- owner: inbox and one chat ---------- */
S_.inbox=()=>(window.INBOX_N_ALL=INBOX.length,'')+`<div class="abody rise"><h1 class="ttl">ข้อความจากคนเจอ</h1><p class="mut">คนที่เจอของของคุณฝากข้อความไว้ที่นี่ แตะ TAP ของชิ้นนั้นเมื่อได้ของคืน แชทจะถูกลบเอง</p>
  ${INBOX.length?`<div class="rows">${INBOX.map(t=>{const it=byId(t.item_id);return `<button class="row" data-fact="open" data-id="${t.id}"><span class="th"><img src="${it?pic(it):IMG.tag}" alt=""></span><span class="tx"><b>มีคนเจอ${esc(t.item_name||'ของ')}${t.finder_name?' · '+esc(t.finder_name):''}</b><span>${esc(t.last_body||'')}</span></span>${t.unread?`<span class="fbadge">${t.unread}</span>`:ic('chev','chev')}</button>`}).join('')}</div>`
  :mrow('relax','ยังไม่มีข้อความ ของของคุณยังอยู่ครบนะ')}</div>`;
S_.chat=id=>{
  if(O.id!==id){O.id=id;O.data=null;O.photo='';O.loc=null;loadOwner()}
  const d=O.data,t=INBOX.find(x=>x.id===id)||{};
  if(!d)return `<div class="abody rise"><h1 class="ttl">แชทกับคนที่เจอ</h1><p class="mut">กำลังเปิด…</p></div>`;
  if(d.status!=='ok')return `<div class="abody rise"><h1 class="ttl">แชทนี้ปิดแล้ว</h1>${mrow('joy','ได้ของคืนแล้วใช่ไหม ดีใจด้วยนะ!')}</div>`;
  const it=byId(d.item_id);
  return `<div class="abody rise fpage"><h1 class="ttl">คนที่เจอ${esc((it&&it.name)||t.item_name||'ของ')}</h1><p class="mut">${d.name?esc(d.name)+' · ':''}ไม่มีใครเห็นเบอร์โทรของกันและกัน</p>
    <section class="card fchat"><div class="fmsgs" id="fmsgs" aria-live="polite">${msgsHTML(d.msgs,'owner')}</div>
    ${d.blocked?'<p class="mut fsm">คุณบล็อกคนนี้แล้ว เขาส่งข้อความมาไม่ได้</p>':composer('owner',O)}<p class="err" id="ferr" role="alert"></p>${wipeNote('owner')}</section>
    <div class="infob">${ic('info')} ได้ของคืนแล้ว? แตะ TAP ของชิ้นนี้ หรือกดปุ่มด้านล่าง</div>
    <div class="two" style="margin-top:12px"><button class="btn fgotbtn" data-fact="back">${ic('check')} ได้ของคืนแล้ว</button><button class="btn line" data-fact="block">${ic('block')} ${d.blocked?'เลิกบล็อก':'บล็อก'}</button></div></div>`};
async function loadOwner(quiet){
  const id=O.id;if(!id||!sb||!SESS)return;
  try{const d=await rpc('owner_thread',{p_thread:id});if(O.id!==id)return;const before=JSON.stringify(O.data);O.data=d;
    const t=INBOX.find(x=>x.id===id);if(t&&t.unread){t.unread=0;badge()}
    if(R.name!=='chat')return;
    if(quiet&&$('#fmsgs')&&d.status==='ok'){if(before!==JSON.stringify(d)){const box=$('#fmsgs');box.innerHTML=msgsHTML(d.msgs,'owner');box.scrollTop=box.scrollHeight}return}
    render()}catch(e){toast('เปิดแชทไม่สำเร็จ')}}
async function loadInbox(){
  if(!sb||!SESS)return;
  try{const {data,error}=await sb.from('items').select('id,lost_at,lost_seen_at');if(!error&&data){LOST_OK=true;data.forEach(r=>{const it=byId(r.id);if(it){it.lostAt=r.lost_at||null;it.lostSeen=r.lost_seen_at||null}})}}catch(e){}
  try{INBOX=await rpc('owner_inbox',{})||[];badge()}catch(e){}
  if(R.name==='inbox'||R.name==='home'||R.name==='item')render()}
let LOST_OK=false;
function badge(){const n=INBOX.reduce((a,t)=>a+(t.unread||0),0);window.INBOX_N=n;const b=document.querySelector('#dNav [data-menu=inbox] .fbadge');if(b){b.textContent=n;b.hidden=!n}}
window.inboxBanner=()=>{const t=INBOX.find(x=>x.unread);
  if(!t){const l=ST.items.find(i=>i.lostAt),lt=l&&threadFor(l);if(lt)return `<button class="fban lost" data-fact="open" data-id="${lt.id}">${masHTML('sad')}<span><b>กำลังตามหา${esc(l.name)}</b><small>มีคนเจอแล้ว แตะเพื่อเปิดแชท</small></span>${ic('chev','chev')}</button>`;return l?`<button class="fban lost" data-fact="openitem" data-id="${l.id}">${masHTML('sad')}<span><b>กำลังตามหา${esc(l.name)}</b><small>${l.lostSeen?'มีคนแตะ TAP ล่าสุด '+hhmm(new Date(l.lostSeen).getTime())+' · ':''}คนที่แตะ TAP จะเห็นว่าคุณตามหาอยู่</small></span>${ic('chev','chev')}</button>`:''}return `<button class="fban" data-fact="open" data-id="${t.id}">${masHTML('sad')}<span><b>มีคนเจอ${esc(t.item_name||'ของ')}ของคุณ!</b><small>ฝากข้อความไว้ ${t.unread} ข้อความ แตะเพื่ออ่าน</small></span>${ic('chev','chev')}</button>`};
window.loadInbox=loadInbox;
window.openLostPush=async id=>{await loadInbox();const it=byId(id);const t=it&&threadFor(it);R.ctx='';R.stack=[];R.name='home';R.arg=null;if(t)nav('chat',t.id);else if(it)nav('item',it.id);else render()};

// the owner got the item back (tapped its tag, or "หยิบแล้ว"): wipe its chats
// If it was reported lost or someone had written about it, the owner sees the "เจอของแล้ว!" page.
// The lost flag and the inbox are asked for here, because a tag link can open the app before they have loaded.
const GOT={id:'',lost:false,chat:0};
window.finderClearFor=async it=>{
  if(!sb||!SESS||!it||!it.tagCode)return false;
    let wasLost=!!it.lostAt;
    try{const {data,error}=await sb.from('items').select('lost_at').eq('id',it.id).maybeSingle();if(!error&&data)wasLost=!!data.lost_at}catch(e){}
    let n=0;try{n=+(await rpc('finder_clear',{p_tag_code:it.tagCode}))||0}catch(e){return false}
    it.lostAt=null;it.lostSeen=null;INBOX=INBOX.filter(t=>t.tag_code!==it.tagCode);badge();
    if(!wasLost&&!n)return false;
    GOT.id=it.id;GOT.lost=wasLost;GOT.chat=n;O.id='';
    R.ctx='';R.stack=[];R.name='home';R.arg=null;nav('gotback',it.id);try{pose&&pose('joy',1600)}catch(e){}
    return true};
S_.gotback=id=>{const it=byId(id),nm=it?it.name:'ของ';
  return `<div class="abody rise fpage fgot"><p class="fkick fok">${ic('check')} ยืนยันว่าได้ของคืนแล้ว</p><h1 class="ttl">เจอ${esc(nm)}แล้ว!</h1>
    <div class="fjoy">${masX('sad')}</div><p class="mb up ctr">เย้! ได้ของคืนแล้ว ดีใจด้วยนะ!</p>
    <div class="card fgotc">${GOT.id===id&&GOT.lost?`<p>${ic('check')}<span>ยกเลิกแจ้งของหายแล้ว คนที่แตะ TAP จะไม่เห็นว่าคุณตามหาอีก</span></p>`:''}
    ${GOT.id!==id||GOT.chat||!GOT.lost?`<p>${ic('check')}<span>ลบแชทกับคนที่เจอเรียบร้อย ทั้งข้อความ รูป และตำแหน่ง</span></p>`:''}</div>
    <div class="afoot"><button class="btn" data-go="home" data-reset="1">กลับหน้าหลัก</button>${it?`<button class="lnk" data-fact="openitem" data-id="${it.id}">ดู${esc(nm)}</button>`:''}</div></div>`};

/* ---------- sending ---------- */
async function photoData(f){const u=URL.createObjectURL(f);try{const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=u});
  for(const [M,q] of [[1280,.78],[1024,.7],[800,.62]]){const k=Math.min(1,M/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',q);if(d.length<=390000)return d}return ''}catch(e){return ''}finally{URL.revokeObjectURL(u)}}
const SEND_MSG={not_lost:'เจ้าของได้ของคืนแล้ว ขอบคุณนะ!',blocked:'ส่งข้อความถึงเจ้าของไม่ได้แล้ว',closed:'เจ้าของได้ของคืนแล้ว ขอบคุณนะ!',too_many:'ส่งถี่เกินไป รอสักพักแล้วค่อยส่งใหม่นะ',bad:'ข้อความนี้ส่งไม่ได้ ลองใหม่อีกครั้ง',unknown:'ไม่พบ TAP นี้แล้ว',gone:'แชทนี้ปิดแล้ว'};
async function send(who){
  const st=who==='finder'?F:O;if(st.busy)return;const ta=$('#ftxt'),body=(ta&&ta.value||'').trim(),er=$('#ferr');
  if(!body&&!st.photo&&!st.loc){if(er)er.textContent='พิมพ์ข้อความ แนบรูป หรือแนบตำแหน่งก่อนนะ';ta&&ta.focus();return}
  st.busy=true;const b=document.querySelector('.fsend');b&&b.setAttribute('aria-disabled','true');if(er)er.textContent='';
  try{const loc=st.loc||{};let r;
    if(who==='finder')r=await rpc('finder_send',{p_tag_code:F.tc,p_token:tokenFor(F.tc),p_body:body||null,p_photo:st.photo||null,p_lat:loc.lat??null,p_lng:loc.lng??null,p_name:($('#fname')||{}).value||null});
    else r=await rpc('owner_send',{p_thread:O.id,p_body:body||null,p_photo:st.photo||null,p_lat:loc.lat??null,p_lng:loc.lng??null});
    if(r!=='ok'){if(er)er.textContent=SEND_MSG[r]||SEND_MSG.bad;if(r==='closed'||r==='blocked'||r==='gone'||r==='not_lost'){who==='finder'?loadFinder():loadOwner()}return}
    st.photo='';st.loc=null;if(ta)ta.value='';
    if(who==='finder'){pose&&pose('joy',1400);await loadFinder();toast('ส่งถึงเจ้าของแล้ว')}else await loadOwner()}
  catch(e){if(er)er.textContent='ส่งไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'}
  finally{st.busy=false;const b2=document.querySelector('.fsend');b2&&b2.setAttribute('aria-disabled','false')}}
function keepDraft(fn){const v=($('#ftxt')||{}).value||'',n=($('#fname')||{}).value||'';fn();render();const t=$('#ftxt');if(t)t.value=v;const m=$('#fname');if(m)m.value=n}

scr.addEventListener('click',async e=>{
  const a=e.target.closest('[data-fact]');if(!a)return;const k=a.dataset.fact,who=(a.closest('.fcomp')||{}).dataset?.who||(R.name==='found'?'finder':'owner'),st=who==='finder'?F:O;
  if(k==='open'){R.ctx='';nav('chat',a.dataset.id);return}
  if(k==='send'){send(who);return}
  if(k==='openitem'){nav('item',a.dataset.id);return}
  if(k==='lost'){const it=byId(a.dataset.id);if(it)setLost(it,true);return}
  if(k==='unlost'){const it=byId(a.dataset.id);if(!it)return;
    if(!await confirmBox('เจอ'+it.name+'แล้วใช่ไหม?','จะยกเลิกแจ้งของหาย และข้อความทั้งหมดในแชทกับคนที่เจอจะหายไป','เจอแล้ว','ยังไม่เจอ'))return;
    if(it.tagCode&&await finderClearFor(it))return;setLost(it,false);return}
  if(k==='openchat'){R.ctx='';nav('chat',a.dataset.id);return}
  if(k==='unphoto'){keepDraft(()=>{st.photo=''});return}
  if(k==='unloc'){keepDraft(()=>{st.loc=null});return}
  if(k==='photo'){const fi=document.createElement('input');fi.type='file';fi.accept='image/*';fi.onchange=async()=>{const f=fi.files[0];if(!f)return;const d=await photoData(f);if(!d){toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่นนะ');return}keepDraft(()=>{st.photo=d})};fi.click();return}
  if(k==='loc'){if(!navigator.geolocation){toast('เครื่องนี้แชร์ตำแหน่งไม่ได้ วางลิงก์ Google Maps ในข้อความแทนได้นะ');return}
    toast('กำลังหาตำแหน่ง…');navigator.geolocation.getCurrentPosition(p=>keepDraft(()=>{st.loc={lat:p.coords.latitude,lng:p.coords.longitude}}),()=>toast('ยังไม่ได้อนุญาตให้ใช้ตำแหน่ง วางลิงก์ Google Maps ในข้อความแทนได้นะ'),{enableHighAccuracy:true,timeout:12000,maximumAge:60000});return}
  if(k==='block'&&O.data){const on=!O.data.blocked;if(on&&!await confirmBox('บล็อกคนนี้?','เขาจะส่งข้อความหาคุณไม่ได้อีก','บล็อก','ยกเลิก',true))return;try{await rpc('owner_block',{p_thread:O.id,p_block:on});await loadOwner();toast(on?'บล็อกแล้ว':'เลิกบล็อกแล้ว')}catch(err){toast('ทำรายการไม่สำเร็จ')}return}
  if(k==='back'&&O.data){if(!await confirmBox('ได้ของคืนแล้วใช่ไหม?','ข้อความ รูป และตำแหน่งทั้งหมดในแชทนี้จะหายไป ทั้งของคุณและของคนที่เจอ','ได้คืนแล้ว','ยังไม่ได้คืน'))return;
    const it=byId(O.data.item_id)||ST.items.find(i=>i.tagCode&&i.tagCode===O.data.tag_code);
    if(it&&it.tagCode&&await finderClearFor(it))return;
    try{const n=+(await rpc('finder_clear',{p_tag_code:O.data.tag_code}))||0;INBOX=INBOX.filter(t=>t.id!==O.id);badge();GOT.id=it?it.id:'';GOT.lost=false;GOT.chat=n||1;O.id='';R.ctx='';R.stack=[];R.name='home';R.arg=null;if(it)nav('gotback',it.id);else{render();toast('ลบแชทแล้ว ดีใจด้วยที่ได้ของคืน!')}}catch(err){toast('ทำรายการไม่สำเร็จ')}return}
});
scr.addEventListener('keydown',e=>{if(e.target.id==='ftxt'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send(R.name==='found'?'finder':'owner')}});
scr.addEventListener('input',e=>{if(e.target.id==='ftxt'){const t=e.target;t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px'}});

// item page: "แจ้งของหาย" (owner is looking for it) or the lost bar with "เจอแล้ว"
// the newest chat about this item (unread first), if anyone wrote
const threadFor=it=>{const ts=INBOX.filter(t=>String(t.item_id)===String(it.id)||(it.tagCode&&t.tag_code===it.tagCode));return ts.find(t=>t.unread)||ts[0]||null};
const chatBtn=t=>`<button type="button" class="fchatbtn" data-fact="openchat" data-id="${t.id}">${ic('chat')}<span><b>${t.unread?'มีข้อความใหม่จากคนที่เจอ':'แชทกับคนที่เจอ'}</b><small>${esc(t.last_body||'แตะเพื่ออ่านและตอบกลับ')}</small></span>${t.unread?`<span class="fbadge">${t.unread}</span>`:ic('chev','chev')}</button>`;
function lostPanel(it){
  const th=threadFor(it);
  if(it.lostAt)return `<div class="flostbar" role="status">${ic('search')}<div><b>กำลังตามหาอยู่</b><small>${it.lostSeen?'มีคนแตะ TAP ล่าสุด '+hhmm(new Date(it.lostSeen).getTime()):'ใครแตะ TAP จะเห็นว่าคุณตามหา และคุณจะได้แจ้งเตือนทันที'}</small></div><button type="button" class="ffound" data-fact="unlost" data-id="${it.id}">เจอแล้ว</button></div>${th?chatBtn(th):''}`;
  if(th)return chatBtn(th);
  return `<button type="button" class="flostbtn" data-fact="lost" data-id="${it.id}">${ic('search')} แจ้งของหาย</button>`}
async function setLost(it,on){
  if(on&&!await confirmBox('แจ้งว่า'+it.name+'หาย?','คนที่แตะ TAP จะเห็นว่าคุณกำลังตามหา และคุณจะได้แจ้งเตือนทุกครั้งที่มีคนแตะ เมื่อได้คืนแล้วแตะ TAP หรือกด "เจอแล้ว"','แจ้งของหาย','ยกเลิก'))return;
  try{const at=await rpc('set_lost',{p_item:it.id,p_on:on});it.lostAt=at||null;if(!on)it.lostSeen=null;render();toast(on?'แจ้งหายแล้ว ใครแตะ TAP จะเห็นว่าคุณตามหาอยู่':'ยกเลิกแจ้งหายแล้ว ดีใจด้วยนะ!');if(on&&window.pushSync)try{pushSync(true)}catch(e){}}
  catch(e){toast('ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง')}}

// after each screen is drawn: chats start at the newest message
const _render=render;
window.render=render=function(){_render();if(R.name==='found'||R.name==='chat'){const b=$('#fmsgs');if(b)b.scrollTop=b.scrollHeight}
  // the pleading น้องลูป keeps her pleading face (no idle walk/blink loop)
  if(R.name==='item'&&SESS&&LOST_OK){const it=byId(R.arg),d=$('#scr .dtl'),bd=$('#scr .abody');if(it&&it.cloud&&(d||bd)&&!R.edit){const h=lostPanel(it);if(h){if(d)d.insertAdjacentHTML('afterend',h);else bd.insertAdjacentHTML('beforeend','<div class="flostwrap">'+h+'</div>')}}}
  document.querySelectorAll('#scr .fstand .mas').forEach(m=>{m.classList.remove('live');m._hold=1;try{livePose(m,'idle')}catch(e){}});
  document.querySelectorAll('#scr .fjoy .mas').forEach(m=>{if(m._got)return;m._hold=1;try{livePose(m,'joy')}catch(e){}});
  document.querySelectorAll('#scr .fplead .mas,#scr .fban .mas').forEach(m=>{m.classList.remove('live');m._hold=1;try{livePose(m,'sad')}catch(e){}})};
// the standing น้องลูป blinks every few seconds (sometimes twice)
(function blink(){setTimeout(()=>{const m=document.querySelector('#scr .fstand .mas');if(m&&!document.hidden&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){const b=()=>{livePose(m,'blink');setTimeout(()=>livePose(m,'idle'),150)};b();if(Math.random()<.3)setTimeout(b,330)}blink()},2200+Math.random()*2400)})();
// live-ish: the open chat every 6 s, the inbox every 45 s and whenever the app comes back
setInterval(()=>{if(document.hidden)return;if(R.name==='found'&&F.tc&&F.data)loadFinder(true);else if(R.name==='chat'&&O.id)loadOwner(true)},6000);
setInterval(()=>{if(!document.hidden)loadInbox()},45000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadInbox()});
setTimeout(loadInbox,2500);
})();
