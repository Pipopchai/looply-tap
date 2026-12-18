const IMG={bottle:'/img/bottle.webp',bag:'/img/bag.webp',head:'/img/head.webp',helmet:'/img/helmet.webp',lunch:'/img/lunch.webp',keys:'/img/keys.webp',umb:'/img/umb.webp',pencil:'/img/pencil.webp',glass:'/img/glass.webp',racket:'/img/racket.webp',suit:'/img/suit.webp',tag:'/img/tag.webp'};
const CATS=[['bottle','ขวดน้ำ'],['bag','กระเป๋า'],['head','หูฟัง'],['helmet','หมวกกันน็อก'],['lunch','กล่องข้าว'],['keys','พวงกุญแจ'],['umb','ร่ม'],['pencil','กระเป๋าดินสอ'],['glass','กล่องแว่น'],['racket','ไม้แร็กเก็ต'],['suit','กระเป๋าเดินทาง'],['tag','อื่น ๆ']];
const LABELS=['เชื่อม TAP','เลือกสิ่งของ','ข้อมูลสำหรับผู้พบ'];
const $=s=>document.querySelector(s);
const HAS_NFC='NDEFReader' in window;
// the app on the iPhone home screen (a tag tap opens Safari; the tag is handed back, see tag_handoff_put)
const IOS_APP=()=>(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&((window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true);
const IOS_TAP_HINT=()=>IOS_APP()?'แตะ TAP ที่หลัง iPhone แล้วกลับมาที่แอปนี้ แอปจะเจอ TAP ให้เอง หรือใส่เลขในซอง':'เครื่องนี้อ่าน NFC บนเว็บไม่ได้ แตะ TAP ด้วยมือถือ (ลิงก์จะเปิดแอปเอง) หรือใส่เลขในซอง';if(!HAS_NFC)document.documentElement.classList.add('nonfc');
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const S={step:1,tag:'',cat:null,name:'',photo:null,msg:'',showPhone:false,phone:'',msgEdited:false};
const buzz=()=>{try{navigator.vibrate&&navigator.vibrate(16)}catch(e){}};

/* ---------- mascot: a roaming character with real pose art ---------- */
const SP={blink:'/img/s_blink.webp',w0:'/img/s_w0.webp',w1:'/img/s_w1.webp',w2:'/img/s_w2.webp',w3:'/img/s_w3.webp',w4:'/img/s_w4.webp',w5:'/img/s_w5.webp',w6:'/img/s_w6.webp',w7:'/img/s_w7.webp',idle:'/img/s_idle.webp',soft:'/img/s_soft.webp',talk:'/img/s_talk.webp',loud:'/img/s_loud.webp',oh:'/img/s_oh.webp',doubt:'/img/s_doubt.webp',joy:'/img/s_joy.webp',relax:'/img/s_relax.webp',wink:'/img/s_wink.webp',worry:'/img/s_worry.webp',sad:'/img/s_sad.webp',angry:'/img/s_angry.webp',whisper:'/img/s_whisper.webp',rest:'/img/s_rest.webp',wave:'/img/s_wave.webp',ant:'/img/s_ant.webp',jump:'/img/s_jump.webp',land:'/img/s_land.webp',nfc:'/img/s_nfc.webp'};
const app=$('#app'),roam=$('#roam'),fig=$('#fig'),jmp=$('#jmp'),spr=$('#spr'),bubble=$('#bubble'),fx=$('#fx'),sr=$('#sr'),stg=$('#stg');
const IM={};Object.keys(SP).forEach(k=>{const i=new Image();i.src=SP[k];i.alt='';spr.appendChild(i);IM[k]=i});
let cur='idle',base='idle',tmpT=0,hold=false,busy=false,lastAct=Date.now(),task=0,walkTok=0,frameT=0,speakTok=0,typeT=0,mouthT=0,hideT=0,sleeping=false;
IM.idle.classList.add('on');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dir=()=>+(spr.style.getPropertyValue('--dir')||1);
function show(n){if(cur===n)return;IM[cur].classList.remove('on');IM[n].classList.add('on');cur=n}
function pose(n,ms=0){clearTimeout(tmpT);hold=!!ms;show(n);if(ms)tmpT=setTimeout(()=>{hold=false;show(base)},ms)}
const P={x:70,y:140,home:true,docked:false};
const A=()=>app.getBoundingClientRect();
function rel(el){const a=A(),r=el.getBoundingClientRect();return{l:r.left-a.left,t:r.top-a.top,r:r.right-a.left,b:r.bottom-a.top,cx:(r.left+r.right)/2-a.left,w:a.width,h:a.height}}
const homePt=()=>({x:70,y:rel(stg).t+136});
const dockPt=()=>({x:A().width-50,y:rel($('#foot')).t+2});
function side(){const L=P.x>215,aw=A().width;roam.classList.toggle('L',L);bubble.style.setProperty('--bw',Math.max(140,Math.min(260,L?P.x-64-12:aw-(P.x+64)-30))+'px')}
function place(x,y){roam.style.transform=`translate(${x-64}px,${y-116}px)`;P.x=x;P.y=y;side()}
function curPos(){const a=A(),r=roam.getBoundingClientRect();return{x:r.left-a.left+64,y:r.top-a.top+116}}
function walkTo(x,y){
  const tok=++walkTok;
  if(roam._an&&roam._an.playState==='running'){const p=curPos();roam._an.cancel();place(p.x,p.y);stopFrames()}
  return new Promise(res=>{
    const dx=x-P.x,dy=y-P.y,dist=Math.hypot(dx,dy);
    if(RM||dist<6){place(x,y);return res(true)}
    spr.style.setProperty('--dir',dx<-4?-1:1);roam.classList.add('walk');startFrames();
    const an=roam.animate([{transform:`translate(${P.x-64}px,${P.y-116}px)`},{transform:`translate(${x-64}px,${y-116}px)`}],{duration:Math.max(380,Math.min(1500,dist/.28)),easing:'cubic-bezier(.45,0,.35,1)',fill:'forwards'});
    roam._an=an;side();
    an.onfinish=()=>{if(tok!==walkTok)return res(false);place(x,y);an.cancel();stopFrames();roam.classList.remove('walk');spr.style.setProperty('--dir',1);res(true)};
    an.oncancel=()=>res(false);
  });
}
function startFrames(){clearInterval(frameT);let i=0;show('w0');frameT=setInterval(()=>show('w'+(++i%8)),100)}
function stopFrames(){clearInterval(frameT);roam.classList.remove('walk');if(!hold)show(base)}

/* speech: typewriter text with mouth shapes */
const seg=window.Intl&&Intl.Segmenter?new Intl.Segmenter('th',{granularity:'grapheme'}):null;
const MOUTH=['soft','talk','idle','loud','talk','soft'];let mi=0;
/* voice: น้องลูป reads her lines aloud with the text. Recorded clips (ElevenLabs, voice "Nong Loop") win; otherwise the device's Thai voice.
   VOICE_CLIPS: exact line -> [clip number, ms]. Lines that carry a name use the generic clip in VOICE_ALIAS. */
const VOICE_CLIPS={"เจอแล้ว! ต่อไปใส่เลขในซองนะ":["114", 2847],"แท็กนี้ติดกับอะไรดี?":["115", 1907],"เฉพาะ iPhone นะ ทำครั้งเดียวพอ":["117", 2847],"พรุ่งนี้เจอกันนะ":["118", 1176],"ยังไม่ได้แตะเลยนะ อย่าลืมหยิบไปด้วย":["090",2900],"ครั้งสุดท้ายแล้วนะ เช็กของก่อนออกเลย!":["091",2691],"อย่าลืมของหลายชิ้นนะ! มาเช็กทีละชิ้นกัน":["092",3291],"เก่งมาก! ไม่ลืมของติดกันหลายวันแล้วนะ":["093",3344],"ได้เลย อีกสิบนาทีฉันเตือนใหม่นะ":["094",3318],"โอเค วันนี้พักก่อน พรุ่งนี้ฉันเตือนใหม่นะ":["095",3605],"ตั้งเวลาเรียบร้อย ถึงเวลาแล้วฉันจะเตือนเองนะ":["096",3866],"หมุนเข็มเลือกเวลาได้เลย":["097",4232],"เรียบร้อย! ต่อไปฉันช่วยดูของให้เอง":["089",3291],"สวัสดี! ฉันน้องลูป แตะ TAP ที่หลังมือถือได้เลย":["001",4362],"แตะสติกเกอร์ที่หลังมือถือเลย ฉันรออยู่":["002",3135],"แตะแท็กกับด้านหลังมือถือเบา ๆ ค้างไว้ประมาณหนึ่งวินาทีนะ":["003",4258],"ไม่มีมือถือ NFC ก็ได้ รหัส 8 ตัวอยู่หลังการ์ดในกล่อง":["004",4493],"เบราว์เซอร์นี้อ่าน NFC ไม่ได้ ใช้รหัสบนการ์ดแทนนะ":["005",4415],"ต้องอนุญาตให้ใช้ NFC ก่อนนะ":["006",2325],"เปิด NFC ในเครื่องก่อนนะ แล้วลองใหม่":["007",2821],"เปิด NFC ที่การตั้งค่าเครื่อง แล้วลองอีกครั้ง":["008",3318],"อ่านไม่ได้ ลองแตะใหม่อีกครั้งนะ":["009",2534],"อ่านรหัสจากแท็กนี้ไม่ได้ ลองแท็กอื่นนะ":["010",3082],"อ่าน TAP ได้แล้ว! ใส่รหัสที่พิมพ์ติดสติกเกอร์เพื่อเปิดใช้งานด้วยนะ":["011",4702],"TAP ใหม่! ใส่รหัสบนการ์ดเพื่อเปิดใช้งานนะ":["012",3370],"อ่านรหัสทีละตัวนะ ฉันดูให้":["013",2456],"อืม… รหัสยังไม่ครบ ลองดูบนการ์ดอีกที":["014",3814],"ครบแล้ว! กด “ตรวจสอบ” ได้เลย":["015",2534],"รหัสนี้ถูกใช้เปิดใช้งานไปแล้ว":["016",2664],"ไม่พบรหัสนี้ ตรวจดูบนสติกเกอร์อีกครั้งนะ":["017",3187],"รหัสนี้ถูกใช้ไปแล้ว ลองใช้ TAP ใบอื่นนะ":["018",3396],"รหัสนี้ไม่ตรงกับ TAP ที่แตะ ใช้การ์ดที่มากับ TAP ชิ้นนี้นะ":["019",4284],"TAP นี้ผูกกับของชิ้นอื่นอยู่แล้วนะ":["020",2456],"ได้แล้ว! TAP พร้อมใช้งาน":["021",2429],"ติด TAP ไว้กับอะไรดีนะ เลือกหมวดเลย":["022",2847],"เลือกหมวดที่ใกล้เคียงที่สุด เปลี่ยนภายหลังได้":["023",3291],"เลือกหมวดก่อนนะ":["024",1254],"ตั้งชื่อให้หน่อยนะ":["025",1254],"ชื่อน่ารักดีจัง":["026",1620],"ตั้งชื่อให้จำง่าย คนที่เจอจะเห็นชื่อนี้":["027",3056],"ใส่รูปจริงได้ ผู้พบจะจำของได้เร็วขึ้น แต่ไม่ใส่ก็ได้":["028",4650],"ภาพสวย! คนเจอจะจำได้ทันที":["029",2926],"บอกคนที่เจอสั้น ๆ ก็พอ ส่วนเบอร์โทรไม่ต้องเปิดก็ได้":["030",3866],"ข้อความนี้คนที่เจอของจะอ่านเป็นอย่างแรก แก้ให้เป็นสไตล์คุณได้":["031",4650],"ปิดเบอร์ไว้ได้ ผู้พบยังส่งข้อความหาคุณผ่านแอปได้":["032",3918],"เบอร์จะโชว์ให้ทุกคนที่แตะเห็นนะ แน่ใจแล้วใช่ไหม":["033",3344],"ปลอดภัยไว้ก่อน เขาส่งข้อความหาเราผ่านแอปได้":["034",3683],"คนที่เจอของจะเห็นแบบนี้นะ":["035",2247],"นี่คือหน้าที่คนเจอเห็นจริง ๆ ลองอ่านดูว่าเข้าใจง่ายไหม":["036",4336],"เรียบร้อย":["037",993],"มาเชื่อม TAP ใบต่อไปกัน":["038",1959],"จั๊กจี้นะ!":["039",1776],"ฮิ ๆ มีอะไรให้ช่วยไหม":["040",2064],"เก็บของให้ดี เดี๋ยวฉันช่วยดูเอง":["041",2586],"แตะ TAP แล้วไปต่อกันเลย":["042",1881],"ง่วงจัง… แตะฉันเมื่อพร้อมนะ":["043",2900],"อ๊ะ ตื่นแล้ว! ไปต่อกันเลย":["044",2403],"โอเค! ฉันจะคอยอธิบายให้นะ":["045",2586],"ฉันกลับมาช่วยแล้ว!":["046",1489],"สวัสดี ฉันพูดได้แล้วนะ":["047",2247],"มาเข้าบัญชีกันนะ":["048",1384],"ยินดีต้อนรับนะ!":["049",1332],"เช็กอีเมลได้เลย!":["050",1489],"เรียบร้อย ขอบคุณนะ":["051",1724],"ยังไม่มีสิ่งของเลย แตะ TAP ที่สติกเกอร์เพื่อผูกชิ้นแรกกันนะ":["052",4963],"เอา TAP ไปติดกับของที่ชอบลืม เช่น กุญแจ หรือกระเป๋า":["053",4389],"ผูกเสร็จ ลูปจะคอยเตือนก่อนคุณออกจากบ้านเอง":["054",3291],"เลือกชิ้นที่จะพก แล้วลูปจะช่วยเตือนให้":["055",3004],"ลากวงเวลาแล้วกด “นำออกไปด้วย” ได้เลย":["056",3448],"แตะ TAP ที่ของแต่ละชิ้นเพื่อยืนยันนะ":["057",3004],"ครบทุกชิ้นเมื่อไหร่ ลูปดีใจมาก!":["058",2638],"ลืมของไม่ได้เลย ลูปคอยดูอยู่":["059",2769],"สวัสดี! มาดูสิ่งของของคุณกัน":["060",2769],"ยังไม่มีสิ่งของ ผูก TAP ชิ้นแรกกันนะ":["061",3030],"ของทุกชิ้นมาจาก TAP ที่คุณผูกไว้จริง ๆ นะ":["062",3109],"แตะชิ้นไหนก็ตั้งเวลาเตือนได้เลย":["063",2534],"อยากเพิ่มของใหม่ กดปุ่มด้านล่างได้เลย":["064",3030],"ตั้งเวลาแล้ว อย่าลืมพกของไปด้วยนะ!":["065",2612],"ลากวงแหวนเพื่อเลือกเวลาเตือนได้เลย":["066",2795],"กด “นำออกไปด้วย” แล้วลูปจะเริ่มเตือน":["067",3213],"ลูปจะช่วยเตือนให้":["068",1567],"ถึงเวลาแล้วแตะ TAP เพื่อยืนยันนะ":["069",2795],"ลูปจะเตือนซ้ำจนกว่าคุณจะหยิบ":["070",2351],"เก่งมาก! ยืนยันหยิบแล้ว":["071",2220],"เริ่มเตือนใหม่ได้เมื่อจะพกอีกครั้ง":["072",2429],"แตะที่สติกเกอร์ได้เลย":["073",1646],"เอามือถือแนบสติกเกอร์ ค้างไว้แป๊บนึงนะ":["074",2900],"แตะผิดชิ้น ลูปจะบอกเอง ไม่ต้องกังวล":["075",3265],"นี่ไม่ใช่ของชิ้นที่เตือนนะ ลองแตะอีกชิ้นดู":["076",3370],"ไม่เป็นไร ลองแตะ TAP ของชิ้นที่ถูกอีกครั้งนะ":["077",3448],"เช็กดูว่าหยิบถูกชิ้นหรือเปล่า":["078",2247],"แตะทีละชิ้นได้เลย":["079",1620],"ยืนยันทีละชิ้น ลูปนับให้เอง":["080",2821],"เหลืออีกนิดเดียวก็ครบแล้ว!":["081",1959],"ครบทุกชิ้นแล้ว เดินทางปลอดภัยนะ":["082",2743],"ลูปภูมิใจในตัวคุณจัง!":["083",2090],"เปิดเตือนไว้ ลูปจะช่วยเตือนก่อนออกจากที่นี่":["084",3370],"เปิดสวิตช์ไว้ ลูปจะเตือนตามเวลาที่ตั้ง":["085",3135],"ปิดชิ้นที่ไม่พกวันนี้ได้นะ":["086",1959],"ตั้งชื่อให้ลูปเรียกคุณได้เลย":["087",2142],"เปิดการแจ้งเตือนไว้ ลูปจะเตือนได้แม้อยู่หน้าอื่น":["088",3997],"เข้าสู่ระบบก่อนนะ แล้วค่อยเปิดใช้งาน TAP":["098",3526],"TAP นี้ยังไม่ได้เขียนลิงก์ของ Looply ใช้ TAP ที่มากับซองนะ":["099",4205],"ไม่รู้จัก TAP ชิ้นนี้ ลองแตะใหม่อีกครั้งนะ":["100",3552],"อ่าน TAP ได้แล้ว! ใส่เลขเปิดใช้งานที่อยู่ในซองต่ออีกนิดนะ":["101",4388],"เบราว์เซอร์นี้อ่าน NFC ไม่ได้ ใช้กล้องสแกน QR บนแท็ก หรือแตะ TAP ด้วยมือถือแทนนะ":["102",6530],"อืม… เลขยังไม่ครบ ลองดูเลขในซองอีกที":["103",3918],"TAP ชิ้นนี้อยู่ในซองที่เปิดใช้แล้ว ตั้งชื่อของได้เลย":["104",4362],"TAP ใหม่! ใส่เลขในซองเพื่อเปิดใช้งานนะ":["105",3422],"เลขนี้ถูกใช้เปิดใช้งานไปแล้ว":["106",2560],"ไม่พบเลขนี้ ตรวจดูเลขในซองอีกครั้งนะ":["107",3056],"เลขนี้ไม่ใช่ของซองที่มากับ TAP ชิ้นนี้":["108",3683],"ซองนี้มีหลายชิ้น แตะ TAP ชิ้นที่จะใช้ก่อนนะ":["109",4640],"เลือกเลขที่ตรงกับสติกเกอร์ที่จะใช้นะ":["119",2960],"ลองเลขผิดหลายครั้งแล้ว รอสักพักแล้วค่อยลองใหม่นะ":["110",4127],"ใส่เลขเปิดใช้งานที่อยู่ในซองก่อนนะ":["111",2586],"TAP ชิ้นนี้ผูกกับของของคุณอยู่แล้ว":["112",3578],"TAP ชิ้นนี้มีเจ้าของแล้ว":["113",1959],"เบราว์เซอร์นี้อ่าน NFC เองไม่ได้ ลองแตะ TAP ที่ด้านบนหลังมือถือ ลิงก์จะเปิดแอปเองนะ":["120",7053],"ยังไม่มีของเลย ผูก TAP กับของชิ้นแรกก่อนนะ แล้วค่อยตั้งเวลาเตือน":["121",5537],"ทำตามนี้ทีละขั้นนะ":["122",1802],"กลับไปหาลูปที่แอปนะ!":["123",1750],"เรียกเธอว่าอะไรดีนะ?":["124",1828],"รอแป๊บนะ":["125",1018],"ช่วยติดต่อเจ้าของให้หน่อยนะ เขากำลังตามหาอยู่เลย":["126",3813],"เจ้าของได้ของคืนแล้ว ขอบคุณมากเลยนะ!":["127",3239],"ยังไม่มีข้อความ ของของคุณยังอยู่ครบนะ":["128",3552],"ได้ของคืนแล้วใช่ไหม ดีใจด้วยนะ!":["129",2899],"หยิบออกไปแป๊บเดียวเหรอ ให้ลูปเตือนครั้งเดียวไหม":["130",3735],"ไปจริงเหรอ… ลูปจะคิดถึงนะ":["131",3004],"เลือกรูปจากเครื่อง หรือเปิดกล้องถ่ายใหม่ได้เลย":["132",3343],"เดี๋ยวฉันพาไปดูว่าคนที่เจอของเห็นอะไร":["133",3134],"เย้! ได้ของคืนแล้ว ดีใจด้วยนะ!":["134",3631],"คราวหน้าลูปจะช่วยเตือนก่อนออกจากบ้านนะ":["135",3318],"ฝากข้อความหรือรูปไว้ เจ้าของจะเห็นทันทีเลย":["136",4127],"แนบตำแหน่งที่เจอ เจ้าของจะตามไปรับได้ง่ายขึ้นนะ":["137",3971],"ขอบคุณที่ช่วยนะ คุณใจดีมากเลย":["138",3474],"TAP นี้ยืนยันเจ้าของของชิ้นนี้นะ":["139",3004],"ของหน้าตาเหมือนกันได้ แต่ TAP นี้มีเจ้าของคนเดียวนะ":["140",4754],"คนที่เจอกำลังรอคำตอบอยู่ ตอบกลับได้เลยนะ":["141",3788],"ได้ของคืนแล้ว แตะ TAP ของชิ้นนั้นได้เลยนะ":["142",4362],"มีคนเจอของของคุณแล้ว แตะเพื่อเปิดแชทได้เลย":["143",3709]};
const VOICE_ALIAS=[[/^TAP นี้ยืนยันว่าเป็นของคุณ.+นะ$/,'TAP นี้ยืนยันเจ้าของของชิ้นนี้นะ'],[/^TAP นี้ผูกกับ “.*” อยู่แล้วนะ$/,'TAP นี้ผูกกับของชิ้นอื่นอยู่แล้วนะ'],[/^“.+” ชื่อน่ารักดี$/,'ชื่อน่ารักดีจัง'],[/^เรียบร้อย .+!$/,'เรียบร้อย ขอบคุณนะ'],[/^ตั้งเวลาแล้ว อย่าลืม/,'ตั้งเวลาแล้ว อย่าลืมพกของไปด้วยนะ!'],[/^นี่ไม่ใช่/,'นี่ไม่ใช่ของชิ้นที่เตือนนะ ลองแตะอีกชิ้นดู']];
/* lines that name a kind of item (ขวดน้ำ, หมวกกันน็อก…) have their own recording per kind: /audio/items/<line>_<cat>.mp3 */
const ITEM_MS={"set_bottle":3001,"set_bag":2736,"set_head":2859,"set_helmet":2964,"set_lunch":2982,"set_keys":2958,"set_umb":2681,"set_pencil":3179,"set_glass":2947,"set_racket":3086,"set_suit":3361,"wrong_bottle":3814,"wrong_bag":3517,"wrong_head":3673,"wrong_helmet":4069,"wrong_lunch":3888,"wrong_keys":3926,"wrong_umb":3293,"wrong_pencil":4330,"wrong_glass":3764,"wrong_racket":4047,"wrong_suit":4542,"remind_bottle":1719,"remind_bag":1521,"remind_head":1597,"remind_helmet":1686,"remind_lunch":1664,"remind_keys":1708,"remind_umb":1420,"remind_pencil":1837,"remind_glass":1637,"remind_racket":1751,"remind_suit":2084,"pick_bag":3605,"pick_bottle":3736,"pick_glass":3762,"pick_head":3605,"pick_helmet":3709,"pick_keys":3709,"pick_lunch":3709,"pick_pencil":4101,"pick_racket":3683,"pick_suit":3944,"pick_tag":2560,"pick_umb":3474};
const ITEM_LINES=[[/^ตั้งเวลาแล้ว อย่าลืมนำ(.+)ไปด้วยนะ!$/,'set'],[/^นี่ไม่ใช่(.+)ของฉัน ลองแตะ\1อีกครั้งนะ$/,'wrong'],[/^อย่าลืม(.+)ของคุณนะ!$/,'remind'],[/^(.+)เหรอ เก็บไว้ให้ดีนะ ฉันช่วยดูเอง$/,'pick'],[/^ของพิเศษเลยนะ ตั้งชื่อเองได้$/,'pick_tag']];
function itemClip(t){for(const [re,k] of ITEM_LINES){const m=re.exec(t);if(!m)continue;const c=m[1]&&CATS.find(x=>x[1]===m[1]);const id=m[1]?c&&k+'_'+c[0]:k;if(id&&ITEM_MS[id])return [id,ITEM_MS[id],'/audio/items/'+id+'.mp3']}return null}
function clipOf(t){t=String(t).trim();let c=VOICE_CLIPS[t]||itemClip(t);if(!c){const a=VOICE_ALIAS.find(x=>x[0].test(t));if(a)c=VOICE_CLIPS[a[1]]}return c||null}
const TTS=window.speechSynthesis||null;
document.addEventListener('visibilitychange',()=>{if(document.hidden)hush()});
let clipA=null;
/* one shared player, unlocked by the first tap: iPhone Safari only lets a page start audio later (page arrival, tip timer) on an element a tap already started */
const VA=new Audio();VA.preload='auto';let vaOk=false;
function unlockVoice(){if(vaOk||clipA)return;vaOk=true;try{VA.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';const pr=VA.play();pr&&pr.then(()=>{if(!clipA)VA.pause()}).catch(e=>{if(e&&e.name==='NotAllowedError')vaOk=false})}catch(e){vaOk=false}}
['pointerdown','touchend','keydown'].forEach(ev=>document.addEventListener(ev,unlockVoice,{capture:true,passive:true}));
function voiceOn(){return ST.voice!==false&&ST.guide!==false&&!document.hidden}
function hush(){try{TTS&&TTS.cancel()}catch(e){}if(clipA){clipA.pause();clipA=null}}
/* speaks t; calls done() when finished. Returns estimated ms, or 0 when silent. */
function voice(t,done){hush();if(!voiceOn())return 0;const clean=String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿!]/gu,'').trim();if(!clean)return 0;
  const cl=clipOf(t);
  if(cl){const a=VA;clipA=a;let fin=false;const end=()=>{if(!fin){fin=true;if(clipA===a)clipA=null;done&&done()}};
    const line=cl[2]||'/audio/loop/loop_'+cl[0]+'.mp3',nm=withName===true?nameUrl():(withName||'');withName=false;
    const go=src=>{a.src=src;try{const pr=a.play();pr&&pr.catch(end)}catch(e){end()}};
    /* "คุณ<name>!" first, then the line, on the same unlocked player */
    if(nm){a.onerror=()=>{if(clipA!==a)return;a.onended=end;a.onerror=end;go(line)};a.onended=()=>{if(clipA!==a)return;a.onended=end;a.onerror=end;go(line)};go(nm);return cl[1]+NAME_MS}
    a.onended=end;a.onerror=end;go(line);return cl[1]}
  /* no recording for this line: stay silent (text bubble only). The phone's own voice is not น้องลูป's, so it is never used. */
  withName=false;return 0}
/* name calling: น้องลูป says "คุณ<nickname>!" in her own voice before a few lines (home greeting, voice on, profile saved).
   One clip per Thai spelling: shipped ones in /audio/names (index.json), others made once by the loop-name Edge Function.
   English/Latin spellings never get a name: she uses the line alone. */
const NAME_MS=900;let withName=false,NAMES_IDX=null,NAMEC={n:'',url:''};
function nameNorm(r){const s=String(r||'').normalize('NFC');if(/[A-Za-z]/.test(s))return '';const n=s.replace(/[^\u0E00-\u0E7F]/g,'').replace(/^คุณ/,'');return n.length>=1&&n.length<=20?n:''}
async function nameKey(n){if(!n||!(window.crypto&&crypto.subtle))return '';const d=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(n));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16)}
async function namesIdx(){if(NAMES_IDX)return NAMES_IDX;try{const r=await fetch('/audio/names/index.json',{cache:'no-cache'});NAMES_IDX=new Set(r.ok?await r.json():[])}catch(e){NAMES_IDX=new Set()}return NAMES_IDX}
/* finds (or asks the server to make) the clip for a nickname; '' when there is none */
async function nameClip(raw,make){const n=nameNorm(raw);if(!n)return '';const k=await nameKey(n);if(!k)return '';
  if((await namesIdx()).has(k))return '/audio/names/'+k+'.mp3';
  if(SB_URL){const u=SB_URL+'/storage/v1/object/public/loop-names/'+k+'.mp3';try{const h=await fetch(u,{method:'HEAD'});if(h.ok)return u}catch(e){}}
  if(make&&sb&&SESS){try{const {data,error}=await sb.functions.invoke('loop-name',{body:{name:n}});if(!error&&data&&data.url)return data.url}catch(e){}}
  return ''}
async function syncName(){const n=ST.user||'';if(NAMEC.n===n&&NAMEC.url)return;NAMEC={n,url:''};const u=await nameClip(n,true);if(NAMEC.n===n)NAMEC.url=u}
function nameUrl(){return ST.callName!==false&&NAMEC.n===(ST.user||'')?NAMEC.url:''}
/* speak t with the customer's name in front, when there is a clip */
function sayName(t,o){withName=true;say(t,o);withName=false}
function voiceName(t,done,url){withName=url||true;const r=voice(t,done);withName=false;return r}
function say(t,o={}){if(inHole){sr.textContent=t;return}
  const tok=++speakTok;sr.textContent=t;clearTimeout(hideT);clearInterval(typeT);clearInterval(mouthT);bubble.classList.remove('off');side();
  let talking=true;const stopTalk=()=>{if(tok!==speakTok)return;talking=false;bubble.classList.remove('talking');clearInterval(mouthT);if(!hold&&!roam.classList.contains('walk'))show(base)};
  const est=voice(t,stopTalk);if(est)bubble.classList.add('talking');else talking=false;
  if(o.instant||RM){bubble.textContent=t;scheduleHide(t);if(!talking)clearInterval(mouthT);if(est)mouthT=setInterval(()=>{if(tok!==speakTok||hold||roam.classList.contains('walk'))return;show(MOUTH[mi++%MOUTH.length])},135);return}
  const g=seg?[...seg.segment(t)].map(x=>x.segment):[...t];let i=0;bubble.textContent='';
  const step=est?Math.max(34,Math.min(110,est/g.length)):34;
  typeT=setInterval(()=>{if(tok!==speakTok)return clearInterval(typeT);i++;bubble.textContent=g.slice(0,i).join('');if(i>=g.length){clearInterval(typeT);if(!talking){clearInterval(mouthT);if(!hold&&!roam.classList.contains('walk'))show(base)}scheduleHide(t)}},step);
  mouthT=setInterval(()=>{if(tok!==speakTok||hold||roam.classList.contains('walk'))return;show(MOUTH[mi++%MOUTH.length])},135);
}
function scheduleHide(t){clearTimeout(hideT);if(P.home&&!P.docked)return;hideT=setTimeout(()=>bubble.classList.add('off'),2400+t.length*45)}

/* small body actions (squash and stretch on the jump layer) */
function anim(kf,o){if(!RM)jmp.animate(kf,o)}
function hop(h=34){anim([{transform:'translateY(0) scale(1,1)'},{transform:'translateY(0) scale(1.1,.86)',offset:.12},{transform:`translateY(-${h}px) scale(.94,1.1)`,offset:.45},{transform:'translateY(0) scale(1.1,.88)',offset:.86},{transform:'translateY(0) scale(1,1)'}],{duration:640,easing:'cubic-bezier(.3,.7,.4,1)'})}
function giggle(){anim([{transform:'rotate(0)'},{transform:'rotate(-7deg)'},{transform:'rotate(6deg)'},{transform:'rotate(-4deg)'},{transform:'rotate(2deg)'},{transform:'rotate(0)'}],{duration:520})}
function shake(){anim([{transform:'rotate(0)'},{transform:'rotate(-8deg)'},{transform:'rotate(8deg)'},{transform:'rotate(-6deg)'},{transform:'rotate(6deg)'},{transform:'rotate(0)'}],{duration:480})}
function nod(){anim([{transform:'scale(1,1)'},{transform:'scale(1.03,.94)',offset:.4},{transform:'scale(1,1)'}],{duration:240})}
const look=()=>{};
const happy=ms=>pose('joy',ms||1100);
function particle(kind){
  const e=document.createElement('span');const colors=['#FF8FB8','#FFD84D','#7BE0C3','#8EC5FF','#C4A7FF','#FFB86B'];
  const dx=(Math.random()-.5)*(kind==='heart'?70:300),up=kind==='heart'?(50+Math.random()*50):(70+Math.random()*120);
  if(kind==='heart'){e.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#FF6FA5" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>'}
  else{const c=colors[Math.random()*colors.length|0];e.style.cssText=`width:${6+Math.random()*7}px;height:${8+Math.random()*8}px;background:${c};border-radius:${Math.random()<.4?'50%':'2px'}`}
  fx.appendChild(e);if(RM){setTimeout(()=>e.remove(),50);return}
  const a=e.animate([{transform:'translate(0,0) rotate(0) scale(.6)',opacity:1},{transform:`translate(${dx}px,${-up}px) rotate(${Math.random()*360}deg) scale(1)`,opacity:1,offset:.6},{transform:`translate(${dx*1.2}px,${-up+(kind==='heart'?-20:90)}px) rotate(${Math.random()*540}deg) scale(.9)`,opacity:0}],{duration:kind==='heart'?1100:1400,easing:'cubic-bezier(.2,.7,.3,1)'});
  a.onfinish=()=>e.remove();
}
function burst(n,kind){for(let i=0;i<n;i++)setTimeout(()=>particle(kind),i*40)}
function cheer(t){hop(46);pose('joy',1400);burst(18,'conf');buzz();if(t)say(t)}
async function celebrate(t){pose('ant',260);await sleep(260);hop(64);pose('jump',520);burst(26,'conf');buzz();await sleep(560);pose('land',300);await sleep(320);pose('joy',1500);if(t)say(t)}

/* going places: walk to what was pressed, react, come back */
async function goBase(){
  if(inHole)return;const t=++task;busy=false;const dock=$('#main').scrollTop>100&&S.step!==4;P.docked=dock;fig.classList.toggle('dock',dock);P.home=!dock;
  const p=dock?dockPt():homePt();await walkTo(p.x,p.y);if(t!==task)return;if(!hold)show(base);if(dock)scheduleHide('')
}
async function visitPt(x,y,pz,text,stay=1500){
  if(inHole)return;const t=++task;busy=true;P.home=false;P.docked=false;fig.classList.remove('dock');
  await walkTo(x,y);if(t!==task)return;pose(pz,stay);if(text)say(text);await sleep(stay);if(t!==task)return;goBase()
}
const lane=()=>({x:A().width-72,y:rel($('#foot')).t-2});
function spot(el){el.classList.remove('spot');void el.offsetWidth;el.classList.add('spot');setTimeout(()=>el.classList.remove('spot'),3600)}
function visit(el,pz,text,stay=1500){const p=lane();spot(el);return visitPt(p.x,p.y,pz,text,stay)}
function wake(){lastAct=Date.now();if(sleeping&&!inHole){sleeping=false;base='idle';roam.classList.remove('sleepy');hold=false;show('idle');hop(18);say('อ๊ะ ตื่นแล้ว! ไปต่อกันเลย')}}
addEventListener('pointerdown',wake);addEventListener('keydown',wake);addEventListener('pointermove',()=>{lastAct=Date.now()},{passive:true});
$('#mas').addEventListener('click',()=>{wake();giggle();pose('wink',1000);burst(4,'heart');buzz();say(POKE[pk++%POKE.length])});
const POKE=['จั๊กจี้นะ!','ฮิ ๆ มีอะไรให้ช่วยไหม','เก็บของให้ดี เดี๋ยวฉันช่วยดูเอง','แตะ TAP แล้วไปต่อกันเลย'];let pk=0;
setInterval(()=>{
  if(!inHole&&!sleeping&&Date.now()-lastAct>25000&&!busy&&!$('#scan').classList.contains('on')){sleeping=true;base='relax';roam.classList.add('sleepy');pose('relax');say('ง่วงจัง… แตะฉันเมื่อพร้อมนะ')}
},3000);
(function blinkLoop(){setTimeout(()=>{if(cur==='idle'&&!hold&&!roam.classList.contains('walk')&&!sleeping){show('blink');setTimeout(()=>{if(cur==='blink'&&base==='idle')show('idle')},140)}blinkLoop()},2800+Math.random()*3200)})();
setInterval(async()=>{ // idle stroll
  if(inHole||sleeping||busy||P.docked||!P.home||Date.now()-lastAct<9000||document.hidden)return;
  const t=++task;busy=true;const h=homePt();await walkTo(h.x+60+Math.random()*80,h.y);if(t!==task)return;pose('doubt',900);await sleep(1100);if(t!==task)return;goBase()
},11000);
addEventListener('resize',()=>{const p=P.docked?dockPt():homePt();place(p.x,p.y)});

/* ---------- flow ---------- */
function go(n){
  S.step=n;
  document.querySelectorAll('.step').forEach(s=>s.classList.remove('on'));$('#s'+n).classList.add('on');
  $('#main').scrollTop=0;
  const segs=document.querySelectorAll('.prog i');segs.forEach((s,i)=>s.classList.toggle('on',i<Math.min(n,3)));
  $('#plabel').textContent=n<=3?`ขั้นตอน ${n} จาก 3 · ${LABELS[n-1]}`:'เสร็จแล้ว';
  $('#back').hidden=n===4;
  $('#prog').style.visibility=n===4?'hidden':'visible';
  const cta=$('#cta');
  if(n===1){cta.textContent=S.ph==='code'?'เปิดใช้งาน':'เริ่มสแกน TAP';say('สวัสดี! ฉันน้องลูป แตะ TAP ที่หลังมือถือได้เลย');$('#ctahint').textContent=HAS_NFC?'แตะแล้วเครื่องจะอ่านรหัสจากสติกเกอร์จริง':IOS_TAP_HINT()}
  if(n===2){cta.textContent='ถัดไป';say('ติด TAP ไว้กับอะไรดีนะ เลือกหมวดเลย');validate2()}
  if(n===3){cta.textContent='บันทึกและผูก TAP';$('#ctahint').textContent='';say('บอกคนที่เจอสั้น ๆ ก็พอ ส่วนเบอร์โทรไม่ต้องเปิดก็ได้');paintPv();cta.setAttribute('aria-disabled','false')}
  if(n===4){$('#foot').style.display='none'}else $('#foot').style.display='';
  hop(20);goBase();tryTip(1700);
}
function validate2(){
  const ok=!!S.cat&&S.name.trim().length>0;const cta=$('#cta');
  cta.setAttribute('aria-disabled',ok?'false':'true');
  $('#ctahint').textContent=ok?'':(S.cat?'ใส่ชื่อสิ่งของก่อน':'เลือกหมวดก่อน');
}
$('#back').addEventListener('click',()=>{closeOnb();R.stack=[];R.name='home';R.arg=null;render()});
$('#cta').addEventListener('click',()=>{
  if(S.step===1)return S.ph==='code'?checkCode():scanNFC();
  if(S.step===2){if($('#cta').getAttribute('aria-disabled')==='true'){pose('oh',1300);shake();say(S.cat?'ตั้งชื่อให้หน่อยนะ':'เลือกหมวดก่อนนะ');return}go(3)}
  else if(S.step===3)finish();
});

/* scan (animation 3: the tag is slapped on) */
let scanning=false,nfcAb=null;
// Tapping a tag never registers it: the activation code from inside the package (เลขเปิดใช้งานในซอง) does.
// One code opens the whole package (a 3-pack shares one code); its other tags then need only a tap.
const TAP_MSG={used:'เลขนี้ถูกใช้เปิดใช้งานไปแล้ว',invalid:'ไม่พบเลขนี้ ตรวจดูเลขในซองอีกครั้งนะ',mismatch:'เลขนี้ไม่ใช่ของซองที่มากับ TAP ชิ้นนี้',need_tap:'ซองนี้มีหลายชิ้น แตะ TAP ชิ้นที่จะใช้ก่อนนะ',too_many:'ลองเลขผิดหลายครั้งแล้ว รอสักพักแล้วค่อยลองใหม่นะ',need_code:'ใส่เลขเปิดใช้งานที่อยู่ในซองก่อนนะ'};
function bindTag(id,kind){
  if(!sb)return bindTagLocal(id,kind);
  if(!SESS){say('เข้าสู่ระบบก่อนนะ แล้วค่อยเปิดใช้งาน TAP');R.stack=[];nav('login',null,{replace:true});return false}
  if(kind==='nfc'){
    S.sn=id;
    if(!S.urlTag){pose('oh',1400);say('TAP นี้ยังไม่ได้เขียนลิงก์ของ Looply ใช้ TAP ที่มากับซองนะ');$('#codeerr').textContent='ไม่พบรหัสแท็กของ Looply ในชิปนี้';return false}
    $('#codeerr').textContent='กำลังตรวจ TAP…';
    sb.rpc('resolve_tag',{p_tag_code:S.urlTag}).then(({data,error})=>{
      const st=!error&&data&&(Array.isArray(data)?data[0]:data)||{};
      if(st.status==='ready'){$('#codeerr').textContent='';S.actCode='';bindTagLocal(S.urlTag,'code');return}
      if(st.status==='mine'||st.status==='owned'){pose('oh',1600);shake();const m=st.status==='mine'?'TAP ชิ้นนี้ผูกกับของของคุณอยู่แล้ว':'TAP ชิ้นนี้มีเจ้าของแล้ว';say(m);$('#codeerr').textContent=m;return}
      if(st.status==='unknown'){pose('oh',1600);say('ไม่รู้จัก TAP ชิ้นนี้ ลองแตะใหม่อีกครั้งนะ');$('#codeerr').textContent='ไม่พบ TAP นี้ในระบบ';return}
      pose('joy',1200);s1Phase('code',S.urlTag);say('เจอแล้ว! ต่อไปใส่เลขในซองนะ');setTimeout(()=>$('#code').focus({preventScroll:true}),900)});
    return false}
  $('#codeerr').textContent='กำลังตรวจเลข…';
  sb.rpc('check_tap',{p_code:id,p_tag_code:S.urlTag||null}).then(({data,error})=>{
    if(error||!data){$('#codeerr').textContent='ตรวจเลขไม่สำเร็จ ลองใหม่อีกครั้งนะ';return}
    if(data==='ok'){$('#codeerr').textContent='';$('#boxes').classList.add('ok');S.actCode=id;bindTagLocal(S.urlTag||id,'code');return}
    if(data==='need_tap'&&!S.urlTag){showPick(id);return}
    code.classList.add('bad');$('#boxes').classList.add('bad');pose('oh',1600);shake();
    const m=TAP_MSG[data]||TAP_MSG.invalid;
    $('#codeerr').textContent=m;say(m);code.focus();code.select()});
  return true}
// a package of several and no tag tapped (phone without NFC): pick the tag number printed on the sticker
async function showPick(code){const w=$('#pick');w.innerHTML='';$('#codeerr').textContent='กำลังดูเลขแท็กในซอง…';
  let rows=[];try{const {data,error}=await sb.rpc('pack_tags',{p_code:code});if(error)throw error;rows=data||[]}catch(e){$('#codeerr').textContent='ดูเลขแท็กไม่สำเร็จ ลองใหม่อีกครั้งนะ';return}
  const st=rows[0]&&rows[0].status||'invalid';if(st!=='ok'){const m=TAP_MSG[st]||TAP_MSG.invalid;$('#codeerr').textContent=m;say(m);return}
  $('#codeerr').textContent='';$('#boxes').classList.add('ok');$('#s1').classList.add('picking');pose('joy',1200);say(PICK_MSG);
  w.innerHTML=`<p>${PICK_MSG}</p><div class="pk">${rows.map((r,i)=>`<button type="button" data-tc="${esc(r.tag_code)}"${r.used?' disabled':''} aria-label="แท็กเลข ${esc(r.tag_code)}${r.used?' ใช้แล้ว':''}"><small>ชิ้นที่ ${i+1}</small>${esc(r.tag_code)}${r.used?'<small>ใช้แล้ว</small>':''}</button>`).join('')}</div>`;
  w.classList.add('on');w.querySelector('button:not([disabled])')?.focus({preventScroll:true})}
const PICK_MSG='เลือกเลขที่ตรงกับสติกเกอร์ที่จะใช้นะ';
$('#pick').addEventListener('click',e=>{const b=e.target.closest('button[data-tc]');if(!b||b.disabled)return;S.urlTag=b.dataset.tc;const f=$('#found');f.textContent='TAP #'+S.urlTag;f.classList.add('on');$('#pick').classList.remove('on');$('#pick').innerHTML='';$('#s1').classList.remove('picking');bindTag(code.value,'code')});
function bindTagLocal(id,kind){
  const dup=ST.items.find(i=>i.tagId===id||(S.urlTag&&i.tagCode===S.urlTag));
  if(dup){pose('oh',1600);shake();say(`TAP นี้ผูกกับ “${dup.name}” อยู่แล้วนะ`);$('#codeerr').textContent=`TAP นี้ผูกกับ “${dup.name}” อยู่แล้ว`;return false}
  scanning=true;const sc=$('#scan');$('#scantxt').textContent=kind==='nfc'?'พบ TAP แล้ว':'รหัสถูกต้อง';
  sc.classList.remove('wait');sc.classList.add('on');buzz();visitPt(A().width*.24,A().height*.64,'nfc','เจอ TAP แล้ว!',1450);
  setTimeout(()=>{sc.classList.remove('on');scanning=false;S.tag=id;S.tagKind=kind;$('#tagid').textContent='· '+id;go(2);setTimeout(()=>cheer('ได้แล้ว! TAP พร้อมใช้งาน'),250)},1500);
  return true}
function stopWait(){const sc=$('#scan');sc.classList.remove('on','wait');scanning=false;if(nfcAb){try{nfcAb.abort()}catch(e){}nfcAb=null}}
async function scanNFC(){
  if(scanning)return;
  if(!HAS_NFC){pose('worry',1800);shake();say('เบราว์เซอร์นี้อ่าน NFC เองไม่ได้ ลองแตะ TAP ที่ด้านบนหลังมือถือ ลิงก์จะเปิดแอปเองนะ');$('#codeerr').textContent=IOS_APP()?'แตะ TAP ที่ขอบบนหลัง iPhone แล้วกดแจ้งเตือนที่เด้งขึ้น จากนั้นกลับมาที่แอปนี้ แอปจะเจอ TAP ให้เอง หรือใส่เลขเปิดใช้งานในซองได้เลย':'อ่าน NFC บนเว็บได้เฉพาะ Chrome บน Android แตะ TAP ด้วยมือถือ (ลิงก์จะเปิดแอปเอง) หรือใส่เลขเปิดใช้งานในซองได้เลย';$('#code').focus({preventScroll:true});return}
  try{
    nfcAb=new AbortController();const rd=new NDEFReader();
    await rd.scan({signal:nfcAb.signal});
    scanning=true;const sc=$('#scan');$('#scantxt').textContent='แตะ TAP ที่หลังมือถือ…';sc.classList.add('on','wait');say('แตะสติกเกอร์ที่หลังมือถือเลย ฉันรออยู่');
    rd.onreading=ev=>{const uc=urlCodeOf(ev);if(uc)S.urlTag=uc;const sn=ev.serialNumber||uc;if(!sn){say('อ่านรหัสจากแท็กนี้ไม่ได้ ลองแท็กอื่นนะ');return}stopWait();tagHit();bindTag(sn,'nfc')};
    rd.onreadingerror=()=>{pose('worry',1200);say('อ่านไม่ได้ ลองแตะใหม่อีกครั้งนะ')};
  }catch(e){stopWait();pose('worry',1500);say(e&&e.name==='NotAllowedError'?'ต้องอนุญาตให้ใช้ NFC ก่อนนะ':'เปิด NFC ในเครื่องก่อนนะ แล้วลองใหม่');$('#codeerr').textContent=e&&e.name==='NotAllowedError'?'ยังไม่ได้อนุญาตให้ใช้ NFC':'เปิด NFC ที่การตั้งค่าเครื่อง แล้วลองอีกครั้ง'}
}
const code=$('#code');
/* typing must stay light: the value is only rewritten when it really changes (rewriting it mid-keystroke makes
   iOS redo its keyboard state and lag), and Loop speaks at most once on this page, never once per character */
code.addEventListener('input',()=>{
  let v=code.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);if(v.length>4)v=v.slice(0,4)+'-'+v.slice(4);if(code.value!==v)code.value=v;
  code.classList.remove('bad');$('#boxes').classList.remove('bad','ok');paintBoxes();$('#codeerr').textContent='';$('#pick').classList.remove('on');$('#s1').classList.remove('picking');nod();
  clearTimeout(S.ccT);if(v.length===9){S.ccT=setTimeout(()=>{if(code.value===v)checkCode()},350)}
  if(v.length===9)hop(12);else if(v&&speakTok===S.codeTok)say('อ่านรหัสทีละตัวนะ ฉันดูให้',{instant:true});
});
code.addEventListener('focus',()=>look(0,.9));
code.addEventListener('blur',()=>look(0,0));
/* step 1 has two parts, like tutorial scenes 2 and 3: tap the tag (the app learns only its public number), then the
   painted envelope opens and the 8-character activation code from inside it goes in the boxes */
function paintBoxes(){const v=code.value.replace('-',''),bx=document.querySelectorAll('#boxes span');bx.forEach((b,k)=>{b.textContent=v[k]||'';b.className=v[k]?'f':(k===v.length&&document.activeElement===code?'cur':'')})}
function s1Phase(ph,tc){const s1=$('#s1');if(!s1)return;S.ph=ph;s1.classList.toggle('ph-tap',ph==='tap');s1.classList.toggle('ph-code',ph==='code');
  const f=$('#found');f.textContent=tc?'TAP #'+tc+' · ยังไม่เปิดใช้งาน':'';f.classList.toggle('on',!!tc);
  const e=$('#envw');e.classList.remove('open','out','lift');$('#boxes').classList.remove('ok','bad');$('#codeerr').textContent='';const pk=$('#pick');if(pk){pk.classList.remove('on');pk.innerHTML='';s1.classList.remove('picking')}
  if(ph==='code'){S.codeTok=speakTok;const st=$('#tstage');st.classList.remove('hit');void e.offsetWidth;const R0=matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(()=>e.classList.add('open'),R0?0:350);setTimeout(()=>e.classList.add('out'),R0?0:1000);setTimeout(()=>e.classList.add('lift'),R0?0:1900)}
  if(S.step===1){$('#cta').textContent=ph==='code'?'เปิดใช้งาน':'เริ่มสแกน TAP'}paintBoxes()}
function tagHit(){const st=$('#tstage');if(!st)return;st.classList.remove('hit');void st.offsetWidth;st.classList.add('hit')}
code.addEventListener('focus',paintBoxes);code.addEventListener('blur',paintBoxes);
$('#tag3d').addEventListener('click',()=>scanNFC());
$('#tocode').addEventListener('click',()=>{s1Phase('code',S.urlTag);setTimeout(()=>code.focus({preventScroll:true}),300)});
$('#totap').addEventListener('click',()=>s1Phase('tap'));
function checkCode(){clearTimeout(S.ccT);
  const v=code.value;
  if(!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(v)){code.classList.add('bad');$('#boxes').classList.add('bad');$('#codeerr').textContent='เลขเปิดใช้งานมี 8 ตัว เช่น LP7K-9M2A';pose('worry',1500);shake();say('อืม… เลขยังไม่ครบ ลองดูเลขในซองอีกที');code.focus();return}
  bindTag(v,'code');
}
code.addEventListener('keydown',e=>{if(e.key==='Enter')checkCode()});
$('#scanx').addEventListener('click',stopWait);

/* step 2 */
const cats=$('#cats');
CATS.forEach(([k,n])=>{
  const b=document.createElement('button');b.type='button';b.className='cat';b.setAttribute('role','radio');b.setAttribute('aria-checked','false');b.dataset.k=k;
  b.innerHTML=`<img src="${IMG[k]}" alt=""><span>${n}</span>`;
  b.addEventListener('click',()=>pick(k,n));cats.appendChild(b);
});
function pick(k,n){
  const keepName=S.name&&S.name!==(S.cat?nameFor(S.cat):'');
  S.cat=k;$('#app').style.setProperty('--hr',(CATS.findIndex(c=>c[0]===k)*31-60)+'deg');document.querySelectorAll('.cat').forEach(c=>c.setAttribute('aria-checked',c.dataset.k===k));
  if(!keepName){S.name=k==='tag'?'':nameFor(k);$('#iname').value=S.name}
  if(!S.msgEdited)S.msg=defMsg();
  paintThumb();validate2();burst(5,'heart');buzz();
  visit(document.querySelector('.cat[data-k="'+k+'"]'),'wink',k==='tag'?'ของพิเศษเลยนะ ตั้งชื่อเองได้':`${n}เหรอ เก็บไว้ให้ดีนะ ฉันช่วยดูเอง`,1700);
}
const nameFor=k=>{const n=CATS.find(c=>c[0]===k)[1];return n+'ของฉัน'};
function defMsg(){const n=S.cat&&S.cat!=='tag'?CATS.find(c=>c[0]===S.cat)[1]:'ของ';return `หากพบ${n}ชิ้นนี้ ช่วยแตะ TAP เพื่อส่งข้อความถึงฉันได้เลย ขอบคุณมาก`}
$('#iname').addEventListener('input',e=>{S.name=e.target.value;validate2();nod();look(0,.9);say(S.name?`“${S.name}” ชื่อน่ารักดี`:'ตั้งชื่อให้หน่อยนะ',{instant:true})});
$('#iname').addEventListener('blur',()=>look(0,0));
$('#file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const d=await shrinkPhoto(f);if(!d){toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่นนะ');return}S.photo=d;paintThumb();hop(24);happy(800);say('ภาพสวย! คนเจอจะจำได้ทันที')});
function paintThumb(){const im=$('#thumbimg');if(S.photo){im.src=S.photo;im.className='ph'}else{im.src=IMG[S.cat||'tag'];im.className=''}}

/* step 3 */
const msg=$('#msg');
msg.addEventListener('input',()=>{S.msg=msg.value;S.msgEdited=true;paintPv();nod();look(0,.9)});
msg.addEventListener('blur',()=>look(0,0));
$('#phsw').addEventListener('click',e=>{
  S.showPhone=!S.showPhone;e.currentTarget.setAttribute('aria-checked',S.showPhone);$('#phwrap').hidden=!S.showPhone;paintPv();buzz();
  if(S.showPhone){pose('whisper',2400);shake();say('เบอร์จะโชว์ให้ทุกคนที่แตะเห็นนะ แน่ใจแล้วใช่ไหม');$('#phone').focus()}else{pose('joy',1200);hop(16);say('ปลอดภัยไว้ก่อน เขาส่งข้อความหาเราผ่านแอปได้')}
});
$('#phone').addEventListener('input',e=>{S.phone=e.target.value;paintPv()});
function pvHTML(){
  const img=S.photo?`<img class="ph" src="${S.photo}" alt="">`:`<img src="${IMG[S.cat||'tag']}" alt="">`;
  const ct=S.showPhone&&S.phone?`<div class="ct"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>โทร ${esc(S.phone)}</div>`:`<div class="ct"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>ส่งข้อความหาเจ้าของผ่านแอป เบอร์ไม่แสดง</div>`;
  return `<div class="who"><div class="thumb">${img}</div><h3>${esc(S.name||'สิ่งของ')}</h3></div><p>${esc(S.msg)}</p>${ct}`;
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function paintPv(){msg.value=S.msg;$('#pv').innerHTML=pvHTML()}

/* finish (animation 3 again, on the done screen) */
async function finish(){
  const newIt=addFromOnb();
  if(sb&&SESS&&newIt.tagId){
    $('#cta').setAttribute('aria-disabled','true');
    try{const r=await cloudCreate(newIt);if(r!=='ok'){ST.items=ST.items.filter(x=>x!==newIt);save();$('#cta').setAttribute('aria-disabled','false');go(1);pose('oh',1600);shake();const m=TAP_MSG[r]||TAP_MSG.invalid;say(m);$('#codeerr').textContent=m;return}}catch(e){toast('บันทึกขึ้นบัญชีไม่สำเร็จ เก็บไว้ในเครื่องก่อน')}
    $('#cta').setAttribute('aria-disabled','false');
  }
  $('#ditem').src=S.photo||IMG[S.cat||'tag'];
  $('#donesub').textContent=`${S.name} พร้อมแล้ว ลองแตะ TAP จากมือถืออีกเครื่องเพื่อดูหน้าที่ผู้พบเห็น`;
  go(4);
  ['dtag','ditem'].forEach((id,i)=>{const e=$('#'+id);e.classList.remove('slap');void e.offsetWidth;e.style.animationDelay=(i*.35)+'s';e.classList.add('slap')});
  const p=$('#puff1');p.classList.remove('go');void p.offsetWidth;p.classList.add('go');
  setTimeout(()=>celebrate('เรียบร้อย! ต่อไปฉันช่วยดูของให้เอง'),700);
}
$('#again').addEventListener('click',()=>{s1Phase('tap');Object.assign(S,{tag:'',urlTag:'',actCode:'',sn:'',cat:null,name:'',photo:null,msg:'',msgEdited:false,showPhone:false,phone:''});
  document.querySelectorAll('.cat').forEach(c=>c.setAttribute('aria-checked','false'));$('#app').style.setProperty('--hr','0deg');$('#iname').value='';code.value='';$('#phsw').setAttribute('aria-checked','false');$('#phwrap').hidden=true;paintThumb();go(1)});
const sh=$('#sheet'),sbg=$('#sbg');
function sheet(on){sh.classList.toggle('on',on);sbg.classList.toggle('on',on);if(on){$('#pv2').innerHTML=pvHTML();say('คนที่เจอของจะเห็นแบบนี้นะ');look(0,-.4)}else look(0,0)}
$('#seeview').addEventListener('click',()=>sheet(true));$('#sx').addEventListener('click',()=>sheet(false));sbg.addEventListener('click',()=>sheet(false));
addEventListener('keydown',e=>{if(e.key==='Escape')sheet(false)});

/* guide: walk to the thing being explained, once each */
let guide=true,lastTip=0;const told=new Set();
$('#guide').addEventListener('click',()=>setGuide(!guide));
$('#mas').addEventListener('click',e=>{if(inHole){e.stopImmediatePropagation();setGuide(true)}},true);
roam.parentElement.addEventListener('click',e=>{if(e.target.closest('.peek')&&inHole)setGuide(true)});
/* turning the mascot off: she walks off the edge of the screen and peeks back in (key pose 03); on: she walks back */
const PEEK_IMG='/img/s_peek.webp',PEEK_BLINK='/img/s_peek_blink.webp';[PEEK_IMG,PEEK_BLINK].forEach(u=>{const i=new Image();i.src=u})
let inHole=false;
function peekEl(host,h){let k=host.querySelector(':scope>.peek');if(!k){k=document.createElement('button');k.type='button';k.className='peek';k.hidden=true;k.setAttribute('aria-label','เรียกน้องลูปกลับมา');k.innerHTML=`<img src="${PEEK_IMG}" alt=""><img class="b" src="${PEEK_BLINK}" alt="">`;host.appendChild(k)}k.style.height=h+'px';return k}
async function peekIn(k,instant){k.hidden=false;k.classList.remove('on');k.getAnimations().forEach(a=>a.cancel());
  if(instant||RM){k.style.translate='0 0';k.classList.add('on');return}
  k.style.translate='100% 0';await k.animate([{translate:'100% 0'},{translate:'40% 0',offset:.4},{translate:'52% 0',offset:.6},{translate:'0 -6px',offset:.85},{translate:'0 0'}],{duration:1300,easing:'ease-out'}).finished.catch(()=>{});
  k.style.translate='0 0';k.classList.add('on')}
async function peekOut(k,instant){if(k.hidden)return;k.classList.remove('on');k.getAnimations().forEach(a=>a.cancel());
  if(!instant&&!RM)await k.animate([{translate:'0 0'},{translate:'0 -6px',offset:.3},{translate:'100% 0'}],{duration:420,easing:'ease-in'}).finished.catch(()=>{});
  k.style.translate='100% 0';k.hidden=true}
(function peekBlink(){setTimeout(()=>{const ks=[...document.querySelectorAll('.peek.on')].filter(k=>!k.hidden&&k.offsetParent);const once=k=>{k.classList.add('blink');setTimeout(()=>k.classList.remove('blink'),150)};ks.forEach(k=>{once(k);if(Math.random()<.3)setTimeout(()=>once(k),320)});peekBlink()},2200+Math.random()*2800)})();
const roamPeek=()=>{const k=peekEl(roam.parentElement,108);k.style.top=(rel($('#foot')).t-118)+'px';return k};
const offPt=()=>({x:A().width+90,y:dockPt().y});
function guideBtn(){const b=$('#guide');b.setAttribute('aria-pressed',guide);b.setAttribute('aria-label',guide?'ปิดน้องลูป (ตอนนี้เปิดอยู่)':'เปิดน้องลูป (ตอนนี้ปิดอยู่)')}
function setGuide(on,quiet){guide=on;ST.guide=on;save();guideBtn();if(!on)hush();if(on)leaveHole(quiet);else enterHole(quiet)}
async function enterHole(quiet){
  if(inHole)return;inHole=true;const t=++task;busy=true;clearTimeout(hideT);bubble.classList.add('off');
  const k=roamPeek(),o=offPt();
  if(quiet||RM){place(o.x,o.y);fig.classList.remove('dock');roam.classList.add('inhole','gone');peekIn(k,true);sr.textContent='ปิดน้องลูปแล้ว';return}
  pose('doubt',600);await sleep(350);if(t!==task)return;
  P.home=false;P.docked=false;fig.classList.remove('dock');const d=dockPt();
  if(P.x<d.x-40){await walkTo(d.x,d.y);if(t!==task)return}
  pose('wave',700);await sleep(650);if(t!==task)return;
  await walkTo(o.x,o.y);if(t!==task)return;roam.classList.add('inhole','gone');
  await sleep(450);if(t!==task)return;await peekIn(k);sr.textContent='ปิดน้องลูปแล้ว แตะน้องลูปที่ขอบจอเพื่อเรียกกลับมา'}
async function leaveHole(quiet){
  if(!inHole){if(!quiet)say('โอเค! ฉันจะคอยอธิบายให้นะ',{instant:true});return}
  inHole=false;const t=++task;busy=true;const k=roamPeek();roam.classList.remove('inhole');
  if(quiet||RM){peekOut(k,true);roam.classList.remove('gone');busy=false;show('idle');goBase();return}
  await peekOut(k);if(t!==task)return;const o=offPt(),d=dockPt();place(o.x,o.y);fig.classList.remove('dock');roam.classList.remove('gone');
  await walkTo(d.x,d.y);if(t!==task)return;buzz();
  hop(26);burst(16,'conf');pose('joy',1200);say('ฉันกลับมาช่วยแล้ว!',{instant:true});
  await sleep(1600);if(t!==task)return;busy=false;goBase()}
async function explain(el,text){
  const t=++task;busy=true;P.home=false;P.docked=false;fig.classList.remove('dock');lastTip=Date.now();
  const p=lane();spot(el);await walkTo(p.x,p.y);if(t!==task)return;pose('wave',800);say(text);await sleep(Math.max(2800,text.length*75));if(t!==task)return;goBase()
}
function nextTip(){
  const top=rel(stg).t+118,bot=rel($('#foot')).t+40;
  return [...document.querySelectorAll('.step.on [data-tip]')].find(el=>{if(told.has(S.step+el.dataset.tip))return false;const r=rel(el);return r.b>top&&r.t<bot-30&&r.h>0&&el.offsetParent})
}
function tryTip(delay=0){setTimeout(()=>{
  if(!$('#vOnb').classList.contains('show'))return;
  if(!guide||busy||sleeping||scanning||$('#sheet').classList.contains('on')||document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(Date.now()-lastTip<4500)return;
  const el=nextTip();if(!el)return;told.add(S.step+el.dataset.tip);explain(el,el.dataset.tip)
},delay)}
document.addEventListener('click',e=>{ // explain what a pressed button does
  const el=e.target.closest('[data-say]');if(!el||!guide||busy&&false)return;
  const t=el.dataset.say;visit(el,'wave',t,Math.max(2200,t.length*70))
},true);
$('#again').addEventListener('click',()=>{told.clear();if(guide)setTimeout(()=>say('มาเชื่อม TAP ใบต่อไปกัน'),500)});
/* dock the mascot when the page scrolls, bring her home at the top */
let scT=0;$('#main').addEventListener('scroll',()=>{clearTimeout(scT);scT=setTimeout(()=>{if(busy||sleeping)return;const el=guide&&nextTip();if(el&&Date.now()-lastTip>4500){tryTip(0);return}const want=$('#main').scrollTop>100&&S.step!==4;if(want!==P.docked)goBase()},420)},{passive:true});

/* hero scene: real raster phone + sticker, driven live (no video) */
(()=>{const g=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,outBack=t=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)},lerp=(a,b,t)=>a+(b-a)*t;
const T=4,SP=[];for(let i=0;i<14;i++)SP.push({a:i/14*6.283+.3,v:60+((i*37)%50)});
const hero=g('hero'),scn=g('scn'),ph=g('ph3'),sp=g('spk');if(!hero||!scn)return;SP.forEach(()=>sp.appendChild(document.createElement('b')));
function fit(){const w=hero.clientWidth,h=hero.clientHeight,k=Math.max(w/640,h/560);scn.style.transform=`translate(${(w-640*k)/2}px,${(h-560*k)/2}px) scale(${k})`}
new ResizeObserver(fit).observe(hero);fit();
function setT(t){const w=2*Math.PI*t/T;
 ph.style.transform=`rotateX(${10+4*Math.sin(w)}deg) rotateY(${-16+13*Math.sin(w+.6)}deg) rotateZ(${-2+2*Math.sin(w+1)}deg) translateY(${5*Math.sin(w*2)}px)`;
 const sx=lerp(-200,500,(t/T)%1);g('pshn').style.background=`linear-gradient(105deg,transparent ${sx-60}px,rgba(255,255,255,.35) ${sx}px,transparent ${sx+60}px)`;
 const home={x:130,y:-170,z:240,rot:-28,sc:1.15,bl:2.5},hit={x:0,y:10,z:1.5,rot:3,sc:1.22};
 const k=t<3.15?ease(clamp(t/1.5)):1-ease(clamp((t-3.15)/.65));
 const x=lerp(home.x,hit.x,k),y=lerp(home.y,hit.y,k),z=lerp(home.z,hit.z,k),rot=lerp(home.rot,hit.rot,k),bl=lerp(home.bl,0,k);
 let slap=1;if(t>1.5&&t<2.1){const p=(t-1.5)/.6;slap=1+.16*Math.sin(p*Math.PI*2.2)*Math.exp(-p*3.2)}
 const sc=lerp(home.sc,hit.sc,k)*slap,op=t<.25?clamp(t/.25):(t>3.8?clamp(1-(t-3.8)/.2):1);
 const tw=g('tgw');tw.style.transform=`translate3d(${x}px,${y}px,${z}px) rotate(${rot}deg) scale(${sc})`;tw.style.opacity=op;
 /* no CSS filter here: iOS Safari paints a filtered layer inside a 3D scene as a white box */
 const sh=g('tsh');sh.style.opacity=clamp(1-z/220)*.9*op;sh.style.transform=`translate(${6+z*.12}px,${8+z*.12}px) scale(${1+z/160})`;
 const rs=(id,d)=>{const p=clamp((t-1.5-d)/1.5),e=1-Math.pow(1-p,2.2),el=g(id);el.style.opacity=p>0&&p<1?(1-p)*.95:0;el.style.transform=`scale(${.35+e*2.6})`;el.style.borderWidth=(5*(1-p)+1)+'px'};rs('r1',0);rs('r2',.22);rs('r3',.44);
 const cp=clamp((t-1.5)/.9),core=g('core');core.style.opacity=t>1.5&&t<3.15?(1-cp)*.9:0;core.style.transform=`scale(${.5+cp*1.4})`;
 const cb=clamp((t-2.15)/.45),co=t>3?clamp(1-(t-3)/.25):1,ck=g('chk');ck.style.opacity=cb>0?co:0;ck.style.transform=`translate3d(0,${(1-outBack(cb))*30}px,${40*outBack(cb)}px) scale(${.2+.8*outBack(cb)})`;
 const spp=clamp((t-1.5)/.8);[...sp.children].forEach((b,i)=>{const s=SP[i],d=s.v*(1-Math.pow(1-spp,3))*2;b.style.transform=`translate3d(${Math.cos(s.a)*d}px,${Math.sin(s.a)*d}px,6px) scale(${1-spp})`;b.style.opacity=spp>0&&spp<1?1:0})}
let vis=true,t0=performance.now(),raf=0;
const loop=n=>{setT(((n-t0)/1000)%T);raf=vis?requestAnimationFrame(loop):0};
if(RM)setT(2.4);else{new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis&&!raf)raf=requestAnimationFrame(loop)}).observe(hero);document.addEventListener('visibilitychange',()=>{vis=!document.hidden;if(vis&&!raf)raf=requestAnimationFrame(loop)});raf=requestAnimationFrame(loop)}
/* gentle tilt + glare */
hero.addEventListener('pointermove',e=>{if(RM)return;const r=hero.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;hero.style.setProperty('--ry',((px-.5)*8)+'deg');hero.style.setProperty('--rx',((.5-py)*8)+'deg');hero.style.setProperty('--gx',px*100+'%');hero.style.setProperty('--gy',py*100+'%')});
hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--rx','0deg');hero.style.setProperty('--ry','0deg')});
})();
/* splash */
let splashDone=false;
function endSplash(){if(splashDone)return;splashDone=true;const sp=$('#splash');sp.classList.add('out');buzz();const lg=document.querySelector('.logo');lg&&lg.classList.add('pop');setTimeout(()=>{sp.remove();startApp()},RM?60:520)}
$('#splash').addEventListener('click',endSplash);setTimeout(endSplash,RM?700:2300);
/* ambient hue follows the chosen item */

/* ================= Looply TAP app ================= */
const MB='/img/masterbig.webp';
const NAMES=Object.fromEntries(CATS);
const catWord=it=>(it.cat!=='tag'&&NAMES[it.cat])||it.name;
const IC={
 flame:'<path d="M12 3c1 3.5 5 5.6 5 10a5 5 0 0 1-10 0c0-2.2 1.2-3.6 2.4-4.6.2 1.6 1 2.6 2.1 3 0-3.2-.6-5.8.5-8.4z"/>',
 eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
 play:'<circle cx="12" cy="12" r="9"/><path d="M10.2 8.6l5 3.4-5 3.4z"/>',home:'<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',bag:'<path d="M6 8h12l1 12H5L6 8zM9 8V6a3 3 0 0 1 6 0v2"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4l2-2zM10 21h4"/>',plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',chev:'<path d="M9 5l7 7-7 7"/>',back:'<path d="M15 5l-7 7 7 7"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',nfc:'<path d="M5 9a5 5 0 0 1 0 6M9.5 6.5a9 9 0 0 1 0 11M14 4a13 13 0 0 1 0 16"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>',alarm:'<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 1.5M4 5l3-2M20 5l-3-2"/>',plus2:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',pen:'<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/>',warn:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.1"/>'
};
const ic=(n,c='ico')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
/* ---- state ---- */
const SKEY='looply.app.v4';
let ST=null;
try{ST=JSON.parse(localStorage.getItem(SKEY))}catch(e){}
function seed(){return{user:'',guide:true,items:[]}}
if(!ST||!Array.isArray(ST.items))ST=seed();
if(ST.user==='คุณพี')ST.user='';delete ST.localOnly;setTimeout(syncName,0);
/* signed-in only: these screens are open without an account */
const PUBLIC_SCREENS=['login','signup','found','boot','legal','iosguide','handoff','taghand'];let AUTH_READY=false;
let sb=null,SESS=null;const CL={state:'off',err:''};
const save=()=>{try{localStorage.setItem(SKEY,JSON.stringify(ST))}catch(e){}if(sb&&SESS)cloudSoon()};
const byId=id=>ST.items.find(i=>i.id==id);
/* customer photos: shrunk to a 640px JPEG data URL (kept with the item and in a device cache that survives sign-out),
   and uploaded to the item-photos bucket so other devices get it too */
const PH_KEY='looply.photos';let PH={};try{PH=JSON.parse(localStorage.getItem(PH_KEY))||{}}catch(e){PH={}}
function phSave(){try{localStorage.setItem(PH_KEY,JSON.stringify(PH))}catch(e){const k=Object.keys(PH);if(k.length>1){delete PH[k[0]];phSave()}}}
function phSet(id,d){if(d)PH[id]=d;else delete PH[id];phSave()}
function shrinkPhoto(f){return new Promise(res=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{try{const M=640,k=Math.min(1,M/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.82))}catch(e){res('')}URL.revokeObjectURL(u)};im.onerror=()=>{URL.revokeObjectURL(u);res('')};im.src=u})}
const photoOf=it=>PH[it.id]||(it.photo&&!String(it.photo).startsWith('blob:')?it.photo:'')||it.photoUrl||'';
const pic=it=>photoOf(it)||IMG[it.cat]||IMG.tag;
const phc=it=>photoOf(it)?' class="uph"':'';
const carry=()=>ST.items.filter(i=>i.mode==='on'||i.mode==='done');
const pending=()=>ST.items.filter(i=>i.mode==='on');
const ini=()=>((ST.user||'').replace(/^คุณ/,'').trim().charAt(0))||'?';
const hello=()=>ST.user?`สวัสดี ${esc(ST.user)}`:'สวัสดี';
const fmtEvery=m=>m<60?`${m} นาที`:m%60===0?`${m/60} ชั่วโมง`:`${(m/60).toString().replace(/\.0$/,'')} ชั่วโมง`;
const hhmm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const leftTxt=ms=>{const m=Math.max(0,Math.ceil(ms/60000));return m>=60?`อีก ${Math.floor(m/60)} ชม. ${m%60} นาที`:m<=0?'ถึงเวลาแล้ว':`อีก ${m} นาที`};
const stateOf=it=>it.mode==='on'?['on','รอยืนยัน']:it.mode==='done'||it.with?['ok','อยู่กับคุณ']:['','ไม่อยู่กับคุณ'];
/* ---- router ---- */
const R={name:'boot',arg:null,stack:[],ctx:''};
const scr=$('#scr');
function nav(name,arg,o={}){if(name!=='item')R.edit=null;if(name==='remset'&&R.name!=='remset')RS=null;if(!o.replace)R.stack.push({name:R.name,arg:R.arg});R.name=name;R.arg=arg;render();buzz2()}
function back(){const p=R.stack.pop();if(p){R.name=p.name;R.arg=p.arg;render()}else{R.name='home';R.arg=null;render()}}
const buzz2=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}};
let toastT=0;function toast(t){const e=$('#tg');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2600)}
/* ---- mascot row ---- */
let masN=0;
const LIVE_POSES=['idle','blink','joy','wave','ant','jump','land','w0','w1','w2','w3','w4','w5','w6','w7'];
const masHTML=(pose,cls='')=>{const big=cls.includes('big'),off=big&&ST.guide===false,ps=LIVE_POSES.includes(pose)?LIVE_POSES:[...LIVE_POSES,pose];
  return `<div class="mas live ${cls.replace('live','').trim()}${off?' hid':''}" data-pose="${pose}" role="button" tabindex="0" aria-label="${off?'เรียกน้องลูปกลับมา':'น้องลูป กดเพื่อฟังคำแนะนำ'}">${ps.map(p=>`<img data-p="${p}" class="${p==='idle'?'on':''}" src="${SP[p]||SP.idle}" alt="" loading="eager">`).join('')}</div>`};
function mrow(pose,text){return `<div class="mrow">${masHTML(pose)}<p class="mb">${text}</p></div>`}
const masB=p=>masHTML(p,'big'),masX=p=>masHTML(p,'xl');
const TIPS={
 home0:['ยังไม่มีสิ่งของเลย แตะ TAP ที่สติกเกอร์เพื่อผูกชิ้นแรกกันนะ','เอา TAP ไปติดกับของที่ชอบลืม เช่น กุญแจ หรือกระเป๋า','ผูกเสร็จ ลูปจะคอยเตือนก่อนคุณออกจากบ้านเอง'],
 homeList:['เลือกชิ้นที่จะพก แล้วลูปจะช่วยเตือนให้','ลากวงเวลาแล้วกด “นำออกไปด้วย” ได้เลย'],
 home:['แตะ TAP ที่ของแต่ละชิ้นเพื่อยืนยันนะ','ครบทุกชิ้นเมื่อไหร่ ลูปดีใจมาก!','ลืมของไม่ได้เลย ลูปคอยดูอยู่'],
 items:['ของทุกชิ้นมาจาก TAP ที่คุณผูกไว้จริง ๆ นะ','แตะชิ้นไหนก็ตั้งเวลาเตือนได้เลย','อยากเพิ่มของใหม่ กดปุ่มด้านล่างได้เลย'],
 item_idle:['ลากวงแหวนเพื่อเลือกเวลาเตือนได้เลย','กด “นำออกไปด้วย” แล้วลูปจะเริ่มเตือน'],
 item_on:['ถึงเวลาแล้วแตะ TAP เพื่อยืนยันนะ','ลูปจะเตือนซ้ำจนกว่าคุณจะหยิบ'],
 item_done:['เก่งมาก! ยืนยันหยิบแล้ว','เริ่มเตือนใหม่ได้เมื่อจะพกอีกครั้ง'],
 tap:['เอามือถือแนบสติกเกอร์ ค้างไว้แป๊บนึงนะ','แตะผิดชิ้น ลูปจะบอกเอง ไม่ต้องกังวล'],
 wrong:['ไม่เป็นไร ลองแตะ TAP ของชิ้นที่ถูกอีกครั้งนะ','เช็กดูว่าหยิบถูกชิ้นหรือเปล่า'],
 check:['ยืนยันทีละชิ้น ลูปนับให้เอง','เหลืออีกนิดเดียวก็ครบแล้ว!'],
 checkdone:['ครบทุกชิ้นแล้ว เดินทางปลอดภัยนะ','ลูปภูมิใจในตัวคุณจัง!'],
 reminders:['เปิดสวิตช์ไว้ ลูปจะเตือนตามเวลาที่ตั้ง','ปิดชิ้นที่ไม่พกวันนี้ได้นะ'],
 account:['ตั้งชื่อให้ลูปเรียกคุณได้เลย','เปิดการแจ้งเตือนไว้ ลูปจะเตือนได้แม้อยู่หน้าอื่น'],
 /* finder pages: only lines about the lost item and getting it back (never the owner's home tips) */
 found_lost:['ช่วยติดต่อเจ้าของให้หน่อยนะ เขากำลังตามหาอยู่เลย','ฝากข้อความหรือรูปไว้ เจ้าของจะเห็นทันทีเลย','แนบตำแหน่งที่เจอ เจ้าของจะตามไปรับได้ง่ายขึ้นนะ','ขอบคุณที่ช่วยนะ คุณใจดีมากเลย'],
 found_owned:['TAP นี้ยืนยันเจ้าของของชิ้นนี้นะ','ของหน้าตาเหมือนกันได้ แต่ TAP นี้มีเจ้าของคนเดียวนะ'],
 found_closed:['เจ้าของได้ของคืนแล้ว ขอบคุณมากเลยนะ!'],
 found_unknown:['ไม่รู้จัก TAP ชิ้นนี้ ลองแตะใหม่อีกครั้งนะ'],
 gotback:['เย้! ได้ของคืนแล้ว ดีใจด้วยนะ!','คราวหน้าลูปจะช่วยเตือนก่อนออกจากบ้านนะ'],
 inbox:['ยังไม่มีข้อความ ของของคุณยังอยู่ครบนะ'],
 inbox_has:['มีคนเจอของของคุณแล้ว แตะเพื่อเปิดแชทได้เลย','ได้ของคืนแล้ว แตะ TAP ของชิ้นนั้นได้เลยนะ'],
 chat:['คนที่เจอกำลังรอคำตอบอยู่ ตอบกลับได้เลยนะ','ได้ของคืนแล้ว แตะ TAP ของชิ้นนั้นได้เลยนะ'],
 once:['หยิบออกไปแป๊บเดียวเหรอ ให้ลูปเตือนครั้งเดียวไหม']};
function tipKey(){if(R.name==='found')return window.FOUND_KIND||'found_unknown';if(R.name==='inbox')return window.INBOX_N_ALL?'inbox_has':'inbox';if(R.name==='home')return !ST.items.length?'home0':carry().length?'home':'homeList';if(R.name==='item'){const it=byId(R.arg);return 'item_'+(it?it.mode:'idle')}return R.name}
const rr=(a,b)=>a+Math.random()*(b-a);
const masHappy=()=>{},masTalk=()=>{},masHop=()=>{},masWave=()=>{};
function livePose(m,p){const t=m.querySelector('img[data-p="'+p+'"]');if(!t)return;m.querySelectorAll('img.on').forEach(i=>i.classList.remove('on'));t.classList.add('on');m._p=p}
function liveHold(m,p,ms){if(m._hold)return;m._hold=1;livePose(m,p);setTimeout(()=>{m._hold=0;livePose(m,'idle')},ms)}
(function liveLoop(){setTimeout(()=>{document.querySelectorAll('#scr .mas.live:not(.hid)').forEach(m=>{if(m._hold||m._p!=='idle')return;livePose(m,'blink');setTimeout(()=>{if(!m._hold&&m._p==='blink')livePose(m,'idle')},140)});liveLoop()},2400+Math.random()*2600)})();
/* every page's mascot is alive: strolls left and right, hops, waves and jumps for joy */
const untr=m=>m.getAnimations().forEach(a=>{if(a.effect&&a.effect.getKeyframes().some(k=>k.translate))a.cancel()});
function roomOf(m){const ab=m.closest('.abody')||app,ar=ab.getBoundingClientRect(),mr=m.getBoundingClientRect(),cx=parseFloat(getComputedStyle(m).translate)||0;return{l:Math.max(0,mr.left-cx-ar.left-10),r:Math.max(0,ar.right-(mr.right-cx)-10)}}
async function liveStroll(m){if(RM||m._hold||!m.isConnected)return;m._hold=1;const rm=roomOf(m);
  const dir=rm.l>=60&&(rm.r<60||Math.random()<.5)?-1:1,dist=Math.min(dir<0?rm.l:rm.r,110,Math.max(40,(dir<0?rm.l:rm.r)*.7));
  if(dist<24){m._hold=0;return liveHop(m)}
  await liveWalk(m,dir*dist,dir);if(!m.isConnected)return;untr(m);m.style.translate=dir*dist+'px 0';livePose(m,'idle');m.style.scale=dir<0?'-1 1':'1 1';
  await sleep(rr(700,1400));if(!m.isConnected)return;if(Math.random()<.5){livePose(m,'wave');await sleep(900);if(!m.isConnected)return}
  await liveWalk(m,0,-dir);untr(m);m.style.translate='';m.style.scale='';livePose(m,'idle');m._hold=0}
async function liveHop(m){if(RM||m._hold||!m.isConnected)return;m._hold=1;livePose(m,'joy');m.classList.remove('hop');void m.offsetWidth;m.classList.add('hop');await sleep(1100);if(m.isConnected)livePose(m,'idle');m._hold=0}
async function liveWave(m){if(m._hold||!m.isConnected)return;m._hold=1;livePose(m,'wave');await sleep(1500);if(m.isConnected)livePose(m,'idle');m._hold=0}
async function liveJump(m,times=1){if(RM||m._hold||!m.isConnected)return;m._hold=1;
  for(let i=0;i<times&&m.isConnected;i++){livePose(m,'ant');await m.animate([{scale:'1 1'},{scale:'1.06 .9'}],{duration:160,easing:'ease-out',fill:'forwards'}).finished.catch(()=>{});
    livePose(m,'jump');await m.animate([{translate:'0 0',scale:'.95 1.08'},{translate:'0 -46px',scale:'1 1',offset:.5},{translate:'0 0',scale:'1 1'}],{duration:620,easing:'cubic-bezier(.3,.7,.4,1)'}).finished.catch(()=>{});
    livePose(m,'land');await m.animate([{scale:'1.08 .9'},{scale:'1 1'}],{duration:220,easing:'ease-out'}).finished.catch(()=>{});m.getAnimations().forEach(a=>{if(a.effect&&a.effect.getKeyframes().some(k=>k.scale))a.cancel()})}
  if(!m.isConnected)return;livePose(m,'joy');await sleep(800);if(m.isConnected)livePose(m,'idle');m._hold=0}
function liveCheer(m){const r=m.getBoundingClientRect(),a=app.getBoundingClientRect();for(let i=0;i<16;i++){const c=document.createElement('i');c.className='cf';c.style.left=(r.left-a.left+r.width/2)+'px';c.style.top=(r.top-a.top+r.height*.35)+'px';c.style.background=['#7A5CFF','#FF8FB1','#56D6A8','#FFC857','#6FC3FF'][i%5];app.appendChild(c);
  const ang=Math.random()*Math.PI*2,d=rr(60,140);c.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(ang)*d}px,${Math.sin(ang)*d-40}px) rotate(${rr(-360,360)}deg)`,opacity:0}],{duration:rr(800,1300),easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>c.remove()}}
function liveIntro(m){if(RM||!m.isConnected||m.classList.contains('hid')||ST.guide===false)return;const p=m.dataset.pose;
  if(m.classList.contains('xl')&&p==='joy'){liveCheer(m);liveJump(m,2);return}
  if(p==='wave'||p==='joy'){m._hold=1;livePose(m,p);setTimeout(()=>{m._hold=0;if(m.isConnected)livePose(m,'idle')},1600);return}
  liveWave(m)}
(function liveAct(){setTimeout(()=>{if(ST.guide!==false&&!document.hidden)document.querySelectorAll('#scr .mas.live:not(.hid)').forEach(m=>{if(m._hold)return;const x=Math.random(),cel=m.classList.contains('xl')&&m.dataset.pose==='joy';
    if(cel)x<.6?liveJump(m):liveHop(m);else if(x<.5)liveStroll(m);else if(x<.68)liveHop(m);else if(x<.84)liveWave(m);else liveJump(m)});liveAct()},3600+Math.random()*2400)})();
/* home mascot: walks off the right edge and peeks back in */
let homeGuide=null;
function homePeek(m){const host=m.closest('.gb')||m.parentElement,ab=m.closest('.abody'),k=peekEl(host,132);host.style.position='relative';
  const hr=host.getBoundingClientRect(),ar=(ab||app).getBoundingClientRect(),mr=m.getBoundingClientRect();k.style.right=-(ar.right-hr.right)+'px';k.style.top=Math.max(0,mr.top-hr.top+6)+'px';return k}
function homeMascotSync(){const m=document.querySelector('#scr .mas.live.big');const g=ST.guide!==false;if(!m)return;
  if(!g&&homeGuide!==true){m.classList.add('hid');peekIn(homePeek(m),true)}
  if(homeGuide===true&&!g){m.classList.remove('hid');setTimeout(()=>liveHide(m),450)}else if(homeGuide===false&&g){setTimeout(()=>liveShow(m),450)}homeGuide=g}
function liveWalk(m,to,dir){return new Promise(r=>{const from=parseFloat(getComputedStyle(m).translate)||0;let f=0;const ft=setInterval(()=>livePose(m,'w'+(f++%8)),100);m.style.scale=dir<0?'-1 1':'1 1';
  const an=m.animate([{translate:from+'px 0'},{translate:to+'px 0'}],{duration:Math.max(500,Math.abs(to-from)/.16),easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});an.onfinish=an.oncancel=()=>{clearInterval(ft);r()}})}
async function liveHide(m){for(let i=0;m._hold&&i<40;i++)await sleep(100);if(m._hold||!m.isConnected||ST.guide!==false)return;m._hold=1;const k=homePeek(m);
  if(RM){m.classList.add('hid');peekIn(k,true);m._hold=0;return}
  livePose(m,'joy');await sleep(500);if(!m.isConnected)return;
  const ar=(m.closest('.abody')||app).getBoundingClientRect(),mr=m.getBoundingClientRect();await liveWalk(m,ar.right-mr.left+20,1);
  if(!m.isConnected)return;m.classList.add('hid');m.getAnimations().forEach(a=>{if(a.effect&&a.effect.getKeyframes().some(x=>x.translate))a.cancel()});m.style.scale='';livePose(m,'idle');
  await sleep(400);await peekIn(k);m._hold=0}
async function liveShow(m){for(let i=0;m._hold&&i<40;i++)await sleep(100);if(m._hold||!m.isConnected||ST.guide===false)return;m._hold=1;const k=homePeek(m);
  if(RM){peekOut(k,true);m.classList.remove('hid');m._hold=0;return}
  await peekOut(k);if(!m.isConnected)return;const ar=(m.closest('.abody')||app).getBoundingClientRect(),mr=m.getBoundingClientRect(),off=ar.right-mr.left+20;
  m.style.translate=off+'px 0';m.classList.remove('hid');await liveWalk(m,0,-1);m.getAnimations().forEach(a=>{if(a.effect&&a.effect.getKeyframes().some(x=>x.translate))a.cancel()});m.style.translate='';m.style.scale='';
  livePose(m,'joy');m.classList.remove('hop');void m.offsetWidth;m.classList.add('hop');setTimeout(()=>{livePose(m,'idle');m._hold=0},1200)}
document.addEventListener('click',e=>{const pk=e.target.closest('#scr .peek');if(pk){const m=document.querySelector('#scr .mas.live.big');setGuide(true,true);homeGuide=true;m&&liveShow(m);return}const m=e.target.closest('#scr .mas.live');if(!m||m.classList.contains('hid'))return;if(m._hold)return;Math.random()<.5?liveJump(m):liveHop(m)});
function bubbleOf(m){return m.parentElement.querySelector(':scope>.mb')||(m.closest('.gb')&&m.closest('.gb').nextElementSibling)||(m.nextElementSibling&&m.nextElementSibling.classList&&m.nextElementSibling.classList.contains('mb')?m.nextElementSibling:null)||(m.parentElement.nextElementSibling&&m.parentElement.nextElementSibling.classList.contains('mb')?m.parentElement.nextElementSibling:null)}
let tipI=0;
function masTip(m,speak){const bb=bubbleOf(m);if(!bb)return;const t=TIPS[tipKey()]||TIPS.home;tipI=(tipI+1)%t.length;bb.textContent=t[tipI];bb.classList.remove("swp");void bb.offsetWidth;bb.classList.add("swp");masTalk(m,1400);if(speak)masSpeak(bb,t[tipI])}
function decorate(){
  const body=scr.querySelector('.abody');const t=TIPS[tipKey()]||TIPS.home;tipI=0;
  scr.querySelectorAll('.mas.big,.mas.xl').forEach(m=>{const host=m.closest('.gb')||m.parentElement;if(host.nextElementSibling&&host.nextElementSibling.classList.contains('mb'))return;host.insertAdjacentHTML('afterend',`<p class="mb up${m.classList.contains('xl')?' ctr':''}">${t[0]}</p>`)});
  if(body&&!scr.querySelector('.mas'))body.insertAdjacentHTML('beforeend',mrow('idle',t[0]));
  if(reView)return;
  scr.querySelectorAll('.mas.live').forEach((m,i)=>setTimeout(()=>liveIntro(m),350+i*150));
  /* she reads the page's line aloud when you arrive; auto tips are spoken once each per visit */
  tipSaid=0;const pg=++pageTok;setTimeout(()=>{if(pg!==pageTok)return;const m=scr.querySelector('.mas.live:not(.hid)');const bb=m&&bubbleOf(m);if(bb){const g=R.name==='home'&&!greeted&&ST.callName!==false&&!!nameNorm(ST.user);if(!g)return masSpeak(bb,bb.textContent);greeted=true;Promise.race([syncName(),sleep(1500)]).then(()=>{if(pg===pageTok)masSpeak(bb,bb.textContent,true)})}},900)}
let pageTok=0,tipSaid=0,greeted=false;
function masSpeak(bb,t,nm){if(!voiceOn()||!t)return;document.querySelectorAll('.mb.talking').forEach(x=>x.classList.remove('talking'));const ms=(nm?voiceName:voice)(t,()=>bb.classList.remove('talking'));if(ms)bb.classList.add('talking')}
document.addEventListener('click',e=>{const m=e.target.closest('#vApp .mas');if(!m)return;masHappy(m,1500);if(m.closest('#scr'))masTip(m,true)});
scr.addEventListener('keydown',e=>{const m=e.target.closest('.mas');if(m&&(e.key==='Enter'||e.key===' ')){e.preventDefault();masHappy(m,1500);masTip(m,true)}});
setInterval(()=>{if(document.hidden||ST.guide===false)return;const m=document.querySelector('#scr .mas.live:not(.hid)');if(m&&!document.activeElement.closest('#scr input')){const n=(TIPS[tipKey()]||TIPS.home).length;if(tipSaid>=n-1||(clipA||(TTS&&TTS.speaking)))return;tipSaid++;masTip(m,true);if(!m._hold)liveWave(m)}},11000);

const swapIc=()=>`<span class="swapic" aria-hidden="true">${ic('clock','ico a')}${ic('bell','ico b')}</span>`;
const rowSub=it=>isClock(it)?(it.nag>0?`<span class="warn-t">${ic('bell')} ถึงเวลาแล้ว! ยังไม่ได้แตะ</span><small>เตือนครั้งที่ ${it.nag}</small>`:`<span class="vio">${ic('clock')} เตือน ${whenTxt(it.nextAt)}</span><small>${daysTxt(it.days)}</small>`):`<span class="vio">${ic('clock')} เตือน ${hhmm(it.nextAt)}</span><small>ทุก ${fmtEvery(it.every)}</small>`;
const addBtn=()=>`<button class="btn addg" data-act="addtap" aria-label="เพิ่มสิ่งของ แตะ TAP"><span class="al a1">${ic('plus2')} เพิ่มสิ่งของ</span><span class="al a2" aria-hidden="true"><span class="tp"><img class="ph" src="/img/phone.webp" alt=""><img class="tgi" src="${IMG.tag}" alt=""><i class="rp"></i></span> แตะ TAP</span></button>`;
const emptyCard=()=>`<div class="emp"><div class="stp"><i>1</i><div><b>ติดสติกเกอร์ TAP</b><span>ติดกับของที่ชอบลืม</span></div></div><div class="stp"><i>2</i><div><b>แตะผูกกับมือถือ</b><span>อ่านจากสติกเกอร์จริง</span></div></div><div class="stp"><i>3</i><div><b>ตั้งเวลาเตือน</b><span>ลูปช่วยดูให้ทุกวัน</span></div></div></div>`;
/* ---- screens ---- */
const S_={};
S_.home=()=>{
  const c=carry(),n=ST.items.length;
  let h=`<div class="abody rise">`+(window.termsBanner?termsBanner():'')+(window.inboxBanner?inboxBanner():'');
  if(c.length){
    const pend=pending().length;
    h+=`<div class="gb"><div><h1 class="ttl">${hello()}</h1><p class="ttl2" style="margin-top:6px">วันนี้พก ${c.length} ชิ้น</p><p class="mut">${pend?`กำลังเตือน ${pend} ชิ้น`:'ยืนยันครบแล้ว'}</p></div>${masHTML('idle','big live')}</div>`;
    h+=`<div class="rows">${c.map(it=>`<button class="row" data-act="item" data-id="${it.id}"><span class="th"><img src="${pic(it)}"${phc(it)} alt=""></span><span class="tx"><b>${esc(it.name)}</b>${it.mode==='on'?rowSub(it):`<span class="grn">${ic('check')} ยืนยันหยิบแล้ว</span>`}</span>${ic('chev','chev')}</button>`).join('')}</div>`;
    h+=`<div style="height:12px"></div>`;
  }else if(!n){
    h+=`<div class="gb"><div><h1 class="ttl">${hello()}</h1><p class="mut" style="font-size:19px;margin-top:4px">มาผูกสิ่งของชิ้นแรกกัน</p></div>${masHTML('idle','big live')}</div>`+emptyCard();
  }else{
    h+=`<div class="gb"><div><h1 class="ttl">${hello()}</h1><p class="mut" style="font-size:19px;margin-top:4px">วันนี้พกอะไรไปด้วย?</p></div>${masHTML('idle','big live')}</div>`;
    h+=`<div class="sec">สิ่งของของฉัน <small>· ${n} ชิ้น</small></div><div class="igrid">${ST.items.slice(0,4).map(tile).join('')}</div>`;
    h+=`<button class="lnk" data-go="items" style="margin-top:6px">ดูสิ่งของทั้งหมด</button>`;
  }
  h+=`</div><div class="afoot">`;
  if(c.length)h+=`<button class="btn" data-go="check">เช็กของก่อนออก</button><button class="btn line" data-go="items" style="margin-top:10px">ดูสิ่งของทั้งหมด</button><small>${ic('info')} การยืนยันแยกตามสิ่งของ</small>`;
  else h+=addBtn();
  return h+`</div>`};
function tile(it){const [k,t]=stateOf(it);return `<button class="tile" data-act="item" data-id="${it.id}"><span class="pic"><img src="${pic(it)}"${phc(it)} alt=""></span><b>${esc(it.name)}</b><span class="dot ${k}">${t}</span></button>`}
S_.items=()=>`<div class="abody rise"><h1 class="ttl">สิ่งของของฉัน</h1><p class="mut">ดูแลของสำคัญในทุกวัน</p>${mrow('wave',ST.items.length?'สวัสดี! มาดูสิ่งของของคุณกัน':'ยังไม่มีสิ่งของ ผูก TAP ชิ้นแรกกันนะ')}${ST.items.length?`<label class="search">${ic('search')}<input id="q" type="search" placeholder="ค้นหาสิ่งของ…" aria-label="ค้นหาสิ่งของ" autocomplete="off"></label><div class="igrid" id="ig">${ST.items.map(tile).join('')}</div>`:emptyCard()}</div><div class="afoot">${addBtn()}</div>`;
S_.reminders=()=>`<div class="abody rise"><h1 class="ttl">การเตือนของฉัน</h1><p class="mut">เปิดหรือปิดการเตือนแต่ละชิ้น</p>${streakCard()}<button class="setrow setlink" data-go="remset"><div><b>ตั้งค่าการเตือนซ้ำ</b><span>${nagC()?`เตือนซ้ำ ${nagC()} ครั้ง ทุก ${nagG()} นาที`:'ไม่เตือนซ้ำ'} · เวลาที่ใช้บ่อย</span></div>${swapIc()}</button><div style="height:12px"></div>${ST.items.length?'':emptyCard()}<div class="rows">${ST.items.map(it=>`<div class="row"><button class="row" style="padding:0;border:0;flex:1;width:auto" data-act="item" data-id="${it.id}"><span class="th"><img src="${pic(it)}" alt=""></span><span class="tx"><b>${esc(it.name)}</b><span class="${it.mode==='on'?'vio':''}">${isClock(it)?(it.mode!=='idle'?'เตือน '+esc(it.at)+' · ':'')+daysTxt(it.days):(it.mode==='on'?'เตือน '+hhmm(it.nextAt)+' · ':'')+'ทุก '+fmtEvery(it.every)}</span></span></button><button class="sw" role="switch" aria-checked="${it.mode!=='idle'}" aria-label="เตือน ${esc(it.name)}" data-act="rtog" data-id="${it.id}"></button></div>`).join('')}</div>${mrow('idle','เปิดเตือนไว้ ลูปจะช่วยเตือนก่อนออกจากที่นี่')}</div>`;
S_.account=()=>{const perm=('Notification' in window)?Notification.permission:'unsupported';return `<div class="abody rise"><h1 class="ttl">บัญชีและการตั้งค่า</h1><p class="mut">จัดการข้อมูลของคุณ</p><div style="height:12px"></div><div class="rows">${cloudRow()}${profileRows()}<button class="setrow setlink" data-go="mydata"><div><b>ความเป็นส่วนตัวและข้อมูลของฉัน</b><span>${SESS?'นโยบาย ดาวน์โหลดข้อมูล ลบบัญชี':'นโยบายความเป็นส่วนตัวและข้อกำหนด'}</span></div>${ic('chev','chev')}</button>${pushRow(perm)}<button class="setrow setlink" data-go="remset"><div><b>ตั้งค่าการเตือน</b><span>${nagC()?`เตือนซ้ำ ${nagC()} ครั้ง ทุก ${nagG()} นาที`:'ไม่เตือนซ้ำ'}</span></div>${swapIc()}</button><button class="setrow setlink" data-tut="1"><div><b>ดูวิธีใช้อีกครั้ง</b><span>ฉากสอนสั้น ๆ กับน้องลูป ประมาณ 1 นาที</span></div><span class="swapic tutic" aria-hidden="true">${ic('play')}</span></button><div class="setrow"><div><b>น้องลูปช่วยอธิบาย</b><span>ตอนเพิ่มสิ่งของใหม่</span></div><button class="sw" role="switch" aria-checked="${ST.guide}" aria-label="น้องลูปช่วยอธิบาย" data-act="gtog"></button></div><div class="setrow"><div><b>เสียงน้องลูป</b><span>น้องลูปพูดออกเสียงพร้อมข้อความ</span></div><button class="sw" role="switch" aria-checked="${ST.voice!==false}" aria-label="เสียงน้องลูป" data-act="vtog"></button></div><div class="setrow"><div><b>น้องลูปเรียกชื่อ</b><span>ทักด้วยชื่อเล่นภาษาไทยของคุณ</span></div><button class="sw" role="switch" aria-checked="${ST.callName!==false}" aria-label="น้องลูปเรียกชื่อ" data-act="ctog"></button></div>${SESS?'':`<div class="setrow"><div><b>ล้างข้อมูลในเครื่อง</b><span>กลับไปเริ่มต้นใหม่</span></div><button class="btn ghost" style="min-height:44px;font-size:16px;padding:0 14px" data-act="reset">ล้าง</button></div>`}</div><p class="mut" style="font-size:14px;margin-top:14px;text-align:center">Looply TAP<br>${SESS?'ข้อมูลเก็บในบัญชีของคุณ':'ข้อมูลเก็บในเครื่องนี้เท่านั้น'}</p></div>`};
/* item detail: idle / on / done */
S_.item=id=>{const it=byId(id);if(!it){R.name='home';return S_.home()}
  const tno=it.tagCode||it.tagId||'';const head=(sub)=>`<div class="dtl"><div class="hpic${photoOf(it)?' isph':''}"><img src="${pic(it)}"${phc(it)} alt=""><button class="phbtn" data-act="photo" data-id="${it.id}" aria-label="${photoOf(it)?'เปลี่ยนรูป':'ใส่รูปของจริง'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg></button></div><div class="hd"><h1 class="ttl">${esc(it.name)}<button class="nmbtn" data-act="rename" data-id="${it.id}" aria-label="แก้ชื่อ ${esc(it.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button></h1>${sub}${tno?`<small class="tagno">แท็ก TAP #${esc(tno)}</small>`:''}</div></div>`;
  const tab=it.tab||(it.at||it.mode==='idle'?'clock':'count');
  if((it.mode==='idle'||R.edit===it.id)&&tab==='clock')return clockSetupHTML(it,head(`<span class="dot" style="margin-top:6px">${it.mode==='idle'?'ยังไม่เปิดเตือน':'แก้เวลาเตือน'}</span>`));
  if(isClock(it)&&it.mode!=='idle')return clockItemHTML(it,head);
  if(it.mode==='idle')return `<div class="abody rise">${head(`<span class="dot" style="margin-top:6px">ยังไม่เปิดเตือน</span>`)}${segHTML('count')}<div class="gauge" id="gauge">${gaugeSVG(it.every)}<div class="gc"><div class="num" id="gNum"></div><div class="un" id="gUn"></div><span class="hint">ลากวงแหวนเพื่อตั้งเวลา</span></div></div><div class="pm"><button data-act="dm" aria-label="ลดเวลา">${ic('minus')}</button><span class="every">${ic('alarm')} <span id="gEv"></span></span><button data-act="dp" aria-label="เพิ่มเวลา">${ic('plus2')}</button></div>${mrow('joy',`ตั้งเวลาแล้ว อย่าลืมนำ${esc(catWord(it)||'ของ')}ไปด้วยนะ!`)}</div><div class="afoot"><button class="btn" data-act="carry" data-id="${it.id}">นำออกไปด้วย</button><small>เริ่มเตือนเมื่อเปิดใช้งาน</small><button class="rbtn" data-act="del" data-id="${it.id}">ลบ ${esc(it.name)}</button></div>`;
  if(it.mode==='on')return `<div class="abody rise">${head(`<span class="dot on" style="margin-top:6px;font-family:var(--fh);font-size:19px">กำลังเตือน</span>`)}<div class="ring" id="ring"><svg viewBox="0 0 240 240"><defs><linearGradient id="gg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7A5CFF"/><stop offset="1" stop-color="#B99CFF"/></linearGradient></defs><circle class="t1" cx="120" cy="120" r="108"/><circle class="t2" id="rArc" cx="120" cy="120" r="108" stroke-dasharray="678.6" stroke-dashoffset="0"/></svg><div class="in"><span class="bell"><svg viewBox="0 0 24 24">${IC.bell}</svg></span><small>เตือนครั้งถัดไป</small><span class="tm" id="rT">--:--</span><span class="ev">ทุก ${fmtEvery(it.every)}</span><span class="left" id="rL">${ic('clock')} …</span></div></div>${mrow('idle','ลูปจะช่วยเตือนให้')}<div class="demo"><button data-act="fire" data-id="${it.id}">จำลองถึงเวลาเตือน (ตัวอย่าง)</button></div></div><div class="afoot"><button class="btn" data-act="tapnow" data-id="${it.id}">แตะ TAP เพื่อยืนยัน</button><button class="rbtn" data-act="cancel" data-id="${it.id}">ยกเลิกการเตือนรอบนี้</button><div class="infob">${ic('info')} เปิดหน้านี้แล้วแตะ TAP ของ${esc(catWord(it))}</div></div>`;
  return `<div class="abody rise cen"><div class="gb" style="justify-content:flex-start"><div class="hd" style="padding:0;min-height:0;text-align:left"><h1 class="ttl">${esc(it.name)}</h1></div></div><div style="position:relative"><span class="sparkle" style="right:12%;top:10px">✦</span><span class="sparkle" style="right:6%;top:60px;animation-delay:.5s;font-size:18px">✦</span>${masX('joy')}</div><div class="okc"><svg viewBox="0 0 24 24">${IC.check}</svg></div><h2 class="ttl grn-t" style="margin-top:8px">ยืนยันหยิบแล้ว</h2><p class="mut">หยุดการเตือนรอบนี้แล้ว</p><p class="mut" style="font-size:15px;margin-top:10px">จะพกอีกรอบ ตั้งเวลาเตือนใหม่ได้เลย</p></div><div class="afoot"><button class="btn" data-act="again" data-id="${it.id}">${ic('alarm')} ตั้งเวลาเตือนใหม่</button><button class="lnk" data-go="items" data-reset="1" style="margin-top:6px;width:100%">กลับไปสิ่งของของฉัน</button></div>`};
/* tap */
S_.tap=id=>{const it=byId(id);if(!it)return S_.home();const nm=catWord(it);
  return `<div class="abody rise"><h1 class="ttl">แตะ TAP ของ${esc(nm)}</h1><p class="mut">นำมือถือเข้าใกล้สติกเกอร์</p><div class="tapscene"><img class="ti" src="${pic(it)}" alt=""><svg class="nws" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="nwg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8F6BFF"/><stop offset="1" stop-color="#5A7CFF"/></linearGradient></defs><path class="w3" d="M44 14 A52 52 0 0 0 44 106"/><path class="w2" d="M66 30 A34 34 0 0 0 66 90"/><path class="w1" d="M86 44 A18 18 0 0 0 86 76"/></svg><div class="tph" aria-hidden="true"></div></div><div class="waitc"><span class="wi"><svg viewBox="0 0 24 24">${IC.nfc}</svg></span><div><b>รออ่าน TAP</b><span>ยืนยันเฉพาะ${esc(nm)}ของฉัน</span></div></div>${mrow('nfc','แตะที่สติกเกอร์ได้เลย')}<div class="demo"><p>${IS_IOS?'iPhone: แตะสติกเกอร์ที่ขอบบนด้านหลังเครื่อง แล้วกดแจ้งเตือนที่เด้งขึ้น':'มือถือนี้อ่าน NFC ในแอปไม่ได้ กดปุ่มด้านล่างเมื่อหยิบแล้ว'}</p></div></div><div class="afoot"><button class="btn nfcless" data-act="simok" data-id="${it.id}">หยิบ${esc(nm)}แล้ว (ไม่ต้องแตะ)</button><button class="btn line" data-act="backk">กลับไปก่อน</button><div class="infob">${ic('info')} การเตือนยังเปิดอยู่จนกว่าจะยืนยันสำเร็จ</div></div>`};
S_.wrong=id=>{const it=byId(id);if(!it)return S_.home();const other=ST.items.find(i=>i.id!==it.id&&i.tagId&&i.tagId===it.wrongSn)||ST.items.find(i=>i.id!==it.id&&i.mode==='on')||ST.items.find(i=>i.id!==it.id);const nm=catWord(it);
  return `<div class="abody rise"><h1 class="ttl cen">แตะ TAP คนละชิ้น</h1><div class="chipst warn">${ic('warn')} แตะสิ่งของไม่ตรงกับที่แจ้งเตือน</div><div class="pairs"><div class="pair"><img src="${pic(it)}" alt=""><div><small>กำลังรอยืนยัน</small><b>${esc(it.name)}</b><small>${ic('clock')} เตือน ${it.nextAt?hhmm(it.nextAt):'—'}</small></div></div><div class="pair"><img src="${other?pic(other):IMG.tag}" alt=""><div><small>อ่านได้จาก</small><b>${esc(other?other.name:'TAP อื่น')}</b><small>${ic('clock')} ไม่ตรงกับรายการนี้</small></div></div></div><p class="mut cen" style="font-size:15px;margin-top:8px">ยังไม่ยืนยันหรือหยุดเตือนรายการใด</p>${mrow('doubt',`นี่ไม่ใช่${esc(nm)}ของฉัน ลองแตะ${esc(nm)}อีกครั้งนะ`)}</div><div class="afoot"><button class="btn" data-act="tapnow" data-id="${it.id}">ลองแตะ${esc(nm)}อีกครั้ง</button><button class="lnk" data-go="check">กลับไปเช็กสิ่งของ</button></div>`};
S_.check=()=>{const c=carry();
  if(!c.length)return `<div class="abody rise cen"><h1 class="ttl">เช็กของก่อนออก</h1>${masX('joy')}<div class="empty"><p class="ttl2">ยังไม่ได้เลือกของที่จะพก</p><p class="mut">เปิด "นำออกไปด้วย" ที่สิ่งของแต่ละชิ้น แล้วลูปจะช่วยเตือน</p></div></div><div class="afoot"><button class="btn" data-go="items">เลือกสิ่งของ</button></div>`;
  const done=c.filter(i=>i.mode==='done').length,pend=pending();
  if(!pend.length)return S_.checkdone();
  const cur=pend[0],nm=catWord(cur);
  return `<div class="abody rise"><h1 class="ttl cen">เช็กของก่อนออก</h1><p class="cnt cen">ยืนยันแล้ว <b>${done}</b> จาก ${c.length} ชิ้น</p><div class="pbar" role="progressbar" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${c.length}"><i style="width:${done/c.length*100}%"></i></div><p class="mut cen" style="font-size:14.5px">เหลืออีก ${pend.length} ชิ้นที่ต้องยืนยัน</p><div class="rows" style="margin-top:10px">${c.map(it=>`<button class="row ${it.id===cur.id?'cur':''}" data-act="item" data-id="${it.id}"><span class="th"><img src="${pic(it)}" alt=""></span><span class="tx"><b>${esc(it.name)}</b>${it.mode==='done'?`<span class="grn"><i class="ri ok">${ic('check','')}</i> ยืนยันหยิบแล้ว</span><small>หยุดเตือนรอบนี้แล้ว</small>`:`<span class="vio"><i class="ri wait">${ic('nfc','')}</i> รอยืนยัน</span><small>ยังเปิดเตือนอยู่</small>`}</span>${ic('chev','chev')}</button>`).join('')}</div>${mrow('idle','แตะทีละชิ้นได้เลย')}</div><div class="afoot"><button class="btn" data-act="tapnow" data-id="${cur.id}" data-ctx="check">แตะ TAP ของ${esc(nm)}</button><small>${ic('info')} ยืนยันแล้วหยุดเตือนเฉพาะชิ้นที่ยืนยัน</small></div>`};
S_.checkdone=()=>{const c=carry();return `<div class="abody rise cen"><h1 class="ttl">หยิบครบแล้ว</h1><p class="ttl2 grn-t" style="font-size:30px">ยืนยันครบ ${c.length} ชิ้น</p><div style="position:relative"><span class="sparkle" style="right:10%;top:20px">✦</span><span class="sparkle" style="right:4%;top:70px;font-size:18px;animation-delay:.6s">✦</span>${masX('joy')}</div><div class="rows" style="margin-top:6px">${c.map(it=>`<div class="row"><span class="th" style="width:56px;height:64px"><img src="${pic(it)}" alt="" style="max-height:60px"></span><span class="tx"><b style="font-size:18px">${esc(it.name)}</b></span><span class="grn" style="display:flex;align-items:center;gap:6px;color:#127A47;font-weight:600"><i class="ri ok">${ic('check','')}</i> ยืนยันหยิบแล้ว</span></div>`).join('')}</div><p class="ttl2 grn-t" style="margin-top:12px;font-size:20px">หยุดการเตือนรอบนี้ครบแล้ว</p><p class="mut" style="font-size:15px">เริ่มใหม่เมื่อกดนำออกไปด้วยอีกครั้ง</p></div><div class="afoot"><button class="btn" data-act="home2">กลับหน้าแรก</button></div>`};
/* ---- render ---- */
let lastView='',reView=false;
function render(){
  window.mBefore&&mBefore();
  if(!AUTH_READY)R.name='boot';
  else if(!SESS&&!PUBLIC_SCREENS.includes(R.name)){R.name='login';R.arg=null;R.stack=[]}
  else if(SESS&&window.PROF&&!PROF.terms_version&&!['welcome','legal'].includes(R.name)){R.name='welcome';R.arg=null;R.stack=[]}
  const pub=!SESS||!AUTH_READY||R.name==='welcome'||(R.name==='legal'&&R.stack.some(x=>x.name==='welcome'));$('#aMenu').hidden=pub;$('#aL').hidden=pub;if(pub){drawer(false);closeOnb()}
  /* re-drawing the screen you are on (a switch, a save) keeps your place: no jump to the top, no entrance animation again */
  const vk=R.name+'|'+(R.arg==null?'':R.arg),ob=scr.querySelector('.abody');reView=vk===lastView&&!!ob;const keepY=reView?ob.scrollTop:0;lastView=vk;
  const f=S_[R.name];scr.innerHTML=f?f(R.arg):S_.home();
  if(reView){const nb=scr.querySelector('.abody');if(nb){nb.classList.remove('rise');nb.scrollTop=keepY}}
  const hd=$('#aL');const isRoot=['home','login'].includes(R.name);
  if(isRoot){hd.className='avatar';hd.innerHTML=ini();hd.setAttribute('aria-label','โปรไฟล์')}
  else{hd.className='ib';hd.innerHTML=`<svg viewBox="0 0 24 24">${IC.back}</svg>`;hd.setAttribute('aria-label','กลับหน้าหลัก')}
  $('#dName').textContent=ST.user;$('#dAv').textContent=ini();
  const cur={home:'home',items:'items',item:'items',reminders:'reminders',remset:'reminders',account:'account',check:'home',tap:'home',inbox:'inbox',chat:'inbox',wrong:'home',checkdone:'home'}[R.name];
  $('#dNav').innerHTML=[['home','home','หน้าแรก'],['items','bag','สิ่งของของฉัน'],['reminders','bell','การเตือนของฉัน'],['add','plus','เพิ่ม TAP'],['inbox','chat','ข้อความจากคนเจอ'],['account','gear','บัญชีและการตั้งค่า'],['tut','play','ดูวิธีใช้อีกครั้ง']].concat(ST.role==='admin'?[['admin','nfc','เครื่องมือทีมงาน: เขียนแท็ก']]:[]).map(([k,i,t])=>`<button class="mi ${k===cur?'cur':''}" data-menu="${k}">${ic(IC[i]?i:'info')} ${t}${k==='inbox'?`<span class="fbadge"${window.INBOX_N?'':' hidden'}>${window.INBOX_N||0}</span>`:''}</button>`).join('');
  if(R.name==='item'){const it=byId(R.arg);if(it&&$('#gsvg'))initGauge(it);if(it&&it.mode==='on'&&!it.at)tickRing();if(it&&$('#dsvg'))initDial(()=>hm(it.dAt),(h,m)=>{it.dAt=fmtHM(h,m);document.querySelectorAll('.pchip').forEach(c=>{const on=c.querySelector('span').textContent===it.dAt;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)})})}
  if(R.name==='remset'&&$('#dsvg'))initDial(()=>hm(RS.p[RS.sel].t),(h,m)=>{RS.p[RS.sel].t=fmtHM(h,m);const c=document.querySelector('.pchip.on span');if(c)c.textContent=RS.p[RS.sel].t});
  if(R.name==='items'){const q=$('#q');q&&q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();$('#ig').innerHTML=ST.items.filter(i=>i.name.toLowerCase().includes(v)||(NAMES[i.cat]||'').includes(v)).map(tile).join('')||`<p class="mut" style="grid-column:1/3;text-align:center;padding:20px">ไม่พบสิ่งของ</p>`})}
  if(R.name==='home')homeMascotSync();
  if(R.name==='tap')startNFC(byId(R.arg));
  if(R.name==='signup')signupInit();
  if(R.name==='welcome')welcomeInit();
  if(R.name==='legal')legalLoad(R.arg);
  decorate();
  if(R.name==='home'&&window.tutMaybe)tutMaybe();
  window.mAfter&&mAfter();
}
/* ---- gauge ---- */
const STEPS=[15,30,45,60,90,120,180,240];
function gaugeSVG(v){const cx=150,cy=140,r=118;let tk='';for(let i=0;i<STEPS.length;i++){const p=pt(i/7,r+22),q=pt(i/7,r+14);tk+=`<line class="tk" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`}
  return `<svg viewBox="0 0 300 215" id="gsvg" role="slider" tabindex="0" aria-label="เวลาเตือนซ้ำ" aria-valuemin="15" aria-valuemax="240"><defs><linearGradient id="gg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#A68CFF"/><stop offset="1" stop-color="#5B35D5"/></linearGradient></defs><path class="trk" d="${arc(0,1)}"/><path class="val" id="gval" d=""/>${tk}<circle class="knob" id="gknob" r="15" cx="0" cy="0"/></svg><div class="ends"><span>15 นาที</span><span>4 ชม.</span></div>`}
function pt(t,r=118){const a=(150+240*t)*Math.PI/180;return[+(150+r*Math.cos(a)).toFixed(1),+(140+r*Math.sin(a)).toFixed(1)]}
function arc(t0,t1){const a=pt(t0),b=pt(t1);const large=(t1-t0)*240>180?1:0;return `M${a[0]} ${a[1]}A118 118 0 ${large} 1 ${b[0]} ${b[1]}`}
function initGauge(it){const svg=$('#gsvg');let idx=Math.max(0,STEPS.indexOf(it.every));if(STEPS.indexOf(it.every)<0)idx=3;
  const paint=()=>{const t=idx/7,p=pt(t);$('#gknob').setAttribute('cx',p[0]);$('#gknob').setAttribute('cy',p[1]);$('#gval').setAttribute('d',idx===0?'':arc(0,t));
    const m=STEPS[idx];it.every=m;svg.setAttribute('aria-valuenow',m);svg.setAttribute('aria-valuetext',fmtEvery(m));
    const parts=m<60?[m,'นาที']:[(m/60).toString(),'ชั่วโมง'];$('#gNum').textContent=parts[0];$('#gUn').textContent=parts[1];$('#gEv').textContent='เตือนทุก '+fmtEvery(m)};
  const setIdx=i=>{i=Math.max(0,Math.min(7,i));if(i!==idx){idx=i;paint();save();buzz2()}};
  const fromPt=e=>{const r=svg.getBoundingClientRect(),s=300/r.width,x=(e.clientX-r.left)*s-150,y=(e.clientY-r.top)*s-140;let ph=Math.atan2(y,x)*180/Math.PI;if(ph<0)ph+=360;let u=(ph-150+360)%360;if(u>240)u=u>300?0:240;setIdx(Math.round(u/240*7))};
  let drag=false;svg.addEventListener('pointerdown',e=>{drag=true;svg.setPointerCapture(e.pointerId);fromPt(e)});svg.addEventListener('pointermove',e=>{if(drag)fromPt(e)});svg.addEventListener('pointerup',()=>drag=false);svg.addEventListener('pointercancel',()=>drag=false);
  svg.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowUp'){setIdx(idx+1);e.preventDefault()}if(e.key==='ArrowLeft'||e.key==='ArrowDown'){setIdx(idx-1);e.preventDefault()}});
  scr._dm=()=>setIdx(idx-1);scr._dp=()=>setIdx(idx+1);paint()}
/* ---- reminder engine ---- */
function tickRing(){if(R.name!=='item')return;const it=byId(R.arg);if(!it||it.mode!=='on'||it.at)return;const el=$('#rT');if(!el)return;
  const tot=it.every*60000,left=Math.max(0,it.nextAt-Date.now());el.textContent=hhmm(it.nextAt);$('#rL').innerHTML=`${ic('clock')} ${leftTxt(left)}`;
  const C=678.6;$('#rArc').setAttribute('stroke-dashoffset',(C*(1-left/tot)).toFixed(1))}
function fire(it){it.due=true;const step=it.every*60000;while(it.nextAt<=Date.now())it.nextAt+=step;save();notify(it);if(R.name==='item'&&R.arg==it.id)tickRing()}
setInterval(()=>{ST.items.forEach(it=>{if(!it.at&&it.mode==='on'&&it.nextAt&&Date.now()>=it.nextAt)fire(it)});tickRing()},1000);
let notT=0;
function notify(it,step,last){const nm=catWord(it);const n=$('#notif'),clock=isClock(it);step=step||1;
  const t=step<=1?`อย่าลืม${nm}ของคุณนะ!`:last?'ครั้งสุดท้ายแล้วนะ เช็กของก่อนออกเลย!':'ยังไม่ได้แตะเลยนะ อย่าลืมหยิบไปด้วย';
  const ti=step<=1?`อย่าลืม${esc(nm)}ของคุณ`:last?'ครั้งสุดท้ายแล้วนะ':`ยังไม่ได้แตะ${esc(nm)}เลยนะ`;
  n.innerHTML=`<div class="nh"><img src="${'/img/applogo.webp'}" alt=""><span>LOOPLY</span><span>ตอนนี้</span></div><div class="nb"><div><b>${ti}</b><p>${last?'เช็ก'+esc(nm)+'ก่อนออกเลย':'ก่อนออกจากที่นี่ แตะ TAP เพื่อยืนยันหยิบแล้ว'}</p></div><img src="${pic(it)}" alt=""></div><div class="na"><button data-nact="open" data-id="${it.id}">เปิดเพื่อยืนยัน</button><button data-nact="snooze" data-id="${it.id}">${clock?'อีก 10 นาที':'เลื่อน 15 นาที'}</button>${clock?`<button data-nact="skip" data-id="${it.id}">วันนี้ไม่ต้อง</button>`:''}</div>`;
  n.classList.add('on');if((clipOf(t)||step>1)&&voiceOn())say(t);clearTimeout(notT);notT=setTimeout(()=>n.classList.remove('on'),14000);
  try{navigator.vibrate&&navigator.vibrate([120,80,120])}catch(e){}
  try{if(!PUSH.on&&document.hidden&&'Notification' in window&&Notification.permission==='granted')new Notification(ti.replace(/&[a-z]+;/g,''),{body:'ก่อนออกจากที่นี่ แตะ TAP เพื่อยืนยันหยิบแล้ว'})}catch(e){}}
$('#notif').addEventListener('click',e=>{const b=e.target.closest('[data-nact]');if(!b)return;const it=byId(b.dataset.id);$('#notif').classList.remove('on');
  if(b.dataset.nact==='check'){closeOnb(true);R.ctx='check';R.stack=[];R.name='home';nav('check');return}
  if(b.dataset.nact==='snoozeall'){(b.dataset.ids||'').split(',').map(byId).filter(Boolean).forEach(x=>clockAct(x,'snooze',true));toast('อีก 10 นาทีลูปเตือนใหม่');say('ได้เลย อีกสิบนาทีฉันเตือนใหม่นะ');render();return}
  if(!it)return;
  if(b.dataset.nact==='open'){closeOnb(true);R.ctx='';nav('tap',it.id)}else clockAct(it,b.dataset.nact==='skip'?'skip':'snooze')});
/* ---- clock reminders: "remind me at 16:45 on weekdays", nags until the tag is tapped ---- */
// <sched> The same block is in public/legacy/app.js and here: keep them identical (tests/sched.cjs checks).
// Clock reminders: remind_at 'HH:MM' in remind_tz on the days in remind_days (bit 0 = Sunday … bit 6 = Saturday).
// At the time she reminds (step 1), then every nag_gap minutes up to nag_count more times, then one silent step marks it missed.
function zparts(ms, tz) {
  const p = {}
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms))) p[x.type] = +x.value || 0
  return p
}
function zonedToUtc(y, m, d, h, mi, tz) {
  const guess = Date.UTC(y, m - 1, d, h, mi)
  const off = (ms) => { const p = zparts(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 60000) * 60000 }
  let t = guess - off(guess)
  t = guess - off(t)
  return t
}
function nextOcc(at, days, tz, after) {
  const m = /^(\d\d):(\d\d)$/.exec(at || '')
  if (!m || !(days & 127)) return null
  const b = zparts(after, tz)
  for (let i = 0; i < 8; i++) {
    const dd = new Date(Date.UTC(b.year, b.month - 1, b.day + i))
    if (!((days >> dd.getUTCDay()) & 1)) continue
    const c = zonedToUtc(dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), +m[1], +m[2], tz)
    if (c > after) return c
  }
  return null
}
// first moment of the next local day: confirming or skipping covers the rest of today
function endOfDay(now, tz) { const p = zparts(now, tz); return zonedToUtc(p.year, p.month, p.day + 1, 0, 0, tz) - 1 }
// one due step of a clock reminder. Returns the new fields and the step to announce (0 = silent).
function schedStep(it, nagCount, nagGap, now) {
  const step = (it.nag_step || 0) + 1
  const total = 1 + nagCount
  if (step <= total) return { set: { mode: 'on', nag_step: step, next_at: now + nagGap * 60000 }, say: step, last: step === total }
  return { set: { mode: 'on', nag_step: 0, missed_at: now, next_at: nextOcc(it.remind_at, it.remind_days, it.remind_tz, now) }, say: 0, last: false }
}
function schedAct(it, act, now) {
  const tz = it.remind_tz || 'Asia/Bangkok'
  const nextDay = it.remind_at ? nextOcc(it.remind_at, it.remind_days, tz, endOfDay(now, tz)) : null
  // a tap long before the time (more than 2 hours) is not today's answer: the reminder stays as it is
  if (act === 'taken') return it.remind_at && !it.nag_step && it.next_at && +new Date(it.next_at) - now > 7200000 ? { mode: 'on', nag_step: 0 } : { mode: 'done', done_at: now, nag_step: 0, next_at: nextDay }
  if (act === 'snooze') return { next_at: now + 10 * 60000 }
  if (act === 'skip') return it.remind_at ? { mode: 'on', nag_step: 0, next_at: nextDay } : { mode: 'idle', nag_step: 0, next_at: null }
  return null
}
// </sched>
const DEV_TZ=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Bangkok'}catch(e){return 'Asia/Bangkok'}})();
const DEF_PRESETS=[{l:'ก่อนออกจากบ้าน',t:'07:30'},{l:'ก่อนเลิกงาน',t:'16:45'},{l:'ก่อนนอน',t:'21:00'}];
const presets=()=>Array.isArray(ST.presets)&&ST.presets.length?ST.presets:DEF_PRESETS;
const nagC=()=>ST.nagCount==null?2:ST.nagCount,nagG=()=>ST.nagGap||10;
const DAYN=['อา','จ','อ','พ','พฤ','ศ','ส'];
const daysTxt=d=>d===127?'ทุกวัน':d===62?'จันทร์–ศุกร์':d===65?'เสาร์–อาทิตย์':[1,2,3,4,5,6,0].filter(i=>(d>>i)&1).map(i=>DAYN[i]).join(' ')||'ไม่ได้เลือกวัน';
const hm=s=>{const m=/^(\d\d):(\d\d)$/.exec(s||'');return m?[+m[1],+m[2]]:[16,45]};
const fmtHM=(h,m)=>String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
const period=h=>h>=5&&h<11?['morn','ตอนเช้า']:h>=11&&h<16?['day','ตอนกลางวัน']:h>=16&&h<19?['eve','ตอนเย็น']:['night','ตอนกลางคืน'];
const dayKey=(ms,tz)=>{const p=zparts(ms,tz||DEV_TZ);return p.year+'-'+String(p.month).padStart(2,'0')+'-'+String(p.day).padStart(2,'0')};
const asRow=it=>({next_at:it.nextAt||null,nag_step:it.nag||0,remind_at:it.at,remind_days:it.days==null?127:it.days,remind_tz:it.tz||DEV_TZ});
const isClock=it=>!!(it&&it.at);
function applySet(it,set){if(!set)return;const T=v=>v==null?null:+v;
  if('mode' in set)it.mode=set.mode;if('nag_step' in set)it.nag=set.nag_step;if('next_at' in set)it.nextAt=T(set.next_at);
  if('missed_at' in set)it.missedAt=T(set.missed_at);if('done_at' in set)it.doneAt=T(set.done_at);it.with=it.mode==='done';it.due=false}
function whenTxt(ms){if(!ms)return '—';const t=dayKey(Date.now()),d=dayKey(ms),tm=dayKey(Date.now()+864e5);
  if(d===t)return 'วันนี้ '+hhmm(ms);if(d===tm)return 'พรุ่งนี้ '+hhmm(ms);const x=new Date(ms);return DAYN[x.getDay()]+'. '+x.getDate()+' · '+hhmm(ms)}
/* streak: days in a row without forgetting (the server keeps the real count; this mirrors it at once) */
function streakTaken(){const d=dayKey(Date.now());if(ST.streakLast===d)return false;ST.streak=(ST.streak||0)+1;ST.streakBest=Math.max(ST.streakBest||0,ST.streak);ST.streakLast=d;return true}
function streakMissed(){ST.streak=0;ST.streakLast=dayKey(Date.now())}
const streakCard=()=>{const n=ST.streak||0;if(n<1)return '';if(window.streakHTML)return streakHTML(n,ST.streakBest||0);return `<div class="streak" role="status"><span class="fl" aria-hidden="true">${ic('flame')}</span><div><b>${n>=2?`ไม่ลืมของมา ${n} วันติดแล้ว!`:'เริ่มนับวันไม่ลืมของแล้ว!'}</b><span>${n>=2?'เก่งมาก รักษาไว้นะ':'พรุ่งนี้มาต่อกัน'}${ST.streakBest>n?` · สถิติ ${ST.streakBest} วัน`:''}</span></div></div>`};
/* ---- the dial (same as tutorial scene 5): one turn = 24 hours, snaps every 5 minutes; behind it the painted view
   (mountains + city) in 7 times of day crossfades with the chosen hour ---- */
const SKY=[[-2,'night'],[4.6,'night'],[5.9,'dawn'],[7.4,'morning'],[11,'noon'],[14,'noon'],[16.6,'golden'],[18,'sunset'],[19.1,'dusk'],[21,'night'],[26,'night']];
function skyAt(h){let a=SKY[0],b=SKY[1];for(let k=0;k<SKY.length-1;k++)if(h>=SKY[k][0]&&h<=SKY[k+1][0]){a=SKY[k];b=SKY[k+1];break}
  const t=(h-a[0])/(b[0]-a[0]||1);return{a:a[1],b:b[1],t:a[1]===b[1]?0:t,x:(32+Math.max(0,Math.min(1,(h-5)/15))*36).toFixed(1)+'%',dark:h<6.3||h>18.3}}
function skyHTML(h){const k=skyAt(h);return `<i class="sk" style="background-image:url(/img/sky/${k.a}.webp);background-position-x:${k.x}"></i><i class="sk b2" style="background-image:url(/img/sky/${k.b}.webp);background-position-x:${k.x};opacity:${k.t.toFixed(3)}"></i><i class="skshade"></i>`}
function paintSky(w,h){if(!w)return;const k=skyAt(h),[s1,s2]=w.querySelectorAll('.sk');s1.style.backgroundImage=`url(/img/sky/${k.a}.webp)`;s2.style.backgroundImage=`url(/img/sky/${k.b}.webp)`;s2.style.opacity=k.t;s1.style.backgroundPositionX=s2.style.backgroundPositionX=k.x;w.classList.toggle('dark',k.dark)}
function dialTicks(){let t='';for(let k=0;k<24;k++){const a=k/24*Math.PI*2,big=k%6===0,r1=big?72:78;t+=`<line class="${big?'tb':'ts'}" x1="${(Math.sin(a)*r1).toFixed(1)}" y1="${(-Math.cos(a)*r1).toFixed(1)}" x2="${(Math.sin(a)*84).toFixed(1)}" y2="${(-Math.cos(a)*84).toFixed(1)}"/>`;if(big)t+=`<text x="${(Math.sin(a)*60).toFixed(1)}" y="${(-Math.cos(a)*60+5).toFixed(1)}">${k}</text>`}return t}
function handGeo(h,m){const f=(h*60+m)/1440,a=f*Math.PI*2,x=Math.sin(a),y=-Math.cos(a);return{x,y,arc:f?`M0 -88A88 88 0 ${f>.5?1:0} 1 ${(x*88).toFixed(2)} ${(y*88).toFixed(2)}`:''}}
/* still=true: a picture of the set time (no dragging) */
function dialHTML(h,m,sub,still){const [,pt]=period(h),g=handGeo(h,m),k=skyAt(h+m/60);
  return `<div class="skyw${k.dark?' dark':''}${still?' still':''}" id="skyw">${skyHTML(h+m/60)}<div class="dc"><span class="dp" id="dP">${pt}</span><b id="dT">${fmtHM(h,m)}</b><small id="dSub">${sub||''}</small></div><div class="dial" id="dial"><svg viewBox="-100 -100 200 200" ${still?'aria-hidden="true"':`id="dsvg" role="slider" tabindex="0" aria-label="เวลาเตือน หมุนเข็มเพื่อเลือก" aria-valuemin="0" aria-valuemax="1435" aria-valuenow="${h*60+m}" aria-valuetext="${fmtHM(h,m)} น."`}><circle class="face" r="88"/>${dialTicks()}<path class="marc" id="dArc" d="${g.arc}"/><line class="hand" id="dHand" x1="0" y1="0" x2="${(g.x*58).toFixed(2)}" y2="${(g.y*58).toFixed(2)}"/><circle class="hub" r="5"/><circle class="knob" id="dKnob" cx="${(g.x*88).toFixed(2)}" cy="${(g.y*88).toFixed(2)}" r="10"/></svg></div></div>${still?'':`<div class="pm dpm"><button data-act="dh" data-v="-60" aria-label="ลด 1 ชั่วโมง">−1 ชม.</button><button data-act="dh" data-v="-5" aria-label="ลด 5 นาที">−5</button><button data-act="dh" data-v="5" aria-label="เพิ่ม 5 นาที">+5</button><button data-act="dh" data-v="60" aria-label="เพิ่ม 1 ชั่วโมง">+1 ชม.</button></div>`}`}
function initDial(get,set){const svg=$('#dsvg');if(!svg)return;let drag=false;
  const paint=()=>{const [h,m]=get(),[,pt]=period(h),g=handGeo(h,m);
    $('#dHand').setAttribute('x2',(g.x*58).toFixed(2));$('#dHand').setAttribute('y2',(g.y*58).toFixed(2));$('#dArc').setAttribute('d',g.arc);
    $('#dKnob').setAttribute('cx',(g.x*88).toFixed(2));$('#dKnob').setAttribute('cy',(g.y*88).toFixed(2));
    $('#dT').textContent=fmtHM(h,m);$('#dP').textContent=pt;paintSky($('#skyw'),h+m/60);$('#dial').classList.toggle('drag',drag);
    svg.setAttribute('aria-valuenow',h*60+m);svg.setAttribute('aria-valuetext',fmtHM(h,m)+' น. '+pt)};
  const put=t=>{t=((Math.round(t/5)*5)%1440+1440)%1440;const nh=Math.floor(t/60),nm=t%60,[oh,om]=get();if(nh===oh&&nm===om)return;set(nh,nm);buzz2();paint()};
  const bump=d=>{const [h,m]=get();put(h*60+m+d)};
  const fromPt=e=>{const r=svg.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;if(x*x+y*y<(r.width*.12)**2)return;
    let a=Math.atan2(x,-y);if(a<0)a+=Math.PI*2;put(a/(Math.PI*2)*1440)};
  svg.addEventListener('pointerdown',e=>{drag=true;svg.setPointerCapture(e.pointerId);fromPt(e);paint()});
  svg.addEventListener('pointermove',e=>{if(drag)fromPt(e)});
  const end=()=>{if(!drag)return;drag=false;paint()};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
  svg.addEventListener('keydown',e=>{const k={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5,PageUp:60,PageDown:-60}[e.key];if(k){bump(k);e.preventDefault()}});
  scr._dh=bump;scr._dial={paint,put};paint()}
/* ---- item screens for clock reminders ---- */
const segHTML=tab=>`<div class="seg" role="tablist" aria-label="แบบการเตือน"><button role="tab" aria-selected="${tab==='clock'}" data-act="tab" data-v="clock">${ic('clock')} ตามเวลา</button><button role="tab" aria-selected="${tab==='count'}" data-act="tab" data-v="count">${ic('alarm')} นับถอยหลัง</button></div>`;
function draftOf(it){if(!it.dAt)it.dAt=it.at||presets()[1].t||'16:45';if(it.dDays==null)it.dDays=it.at&&it.days!=null?it.days:62;return it}
function clockSetupHTML(it,head){draftOf(it);const [h,m]=hm(it.dAt),d=it.dDays,edit=R.edit===it.id&&it.mode!=='idle';
  const pr=presets().map((p,i)=>`<button class="pchip ${p.t===it.dAt?'on':''}" data-act="preset" data-i="${i}" aria-pressed="${p.t===it.dAt}"><b>${esc(p.l)}</b><span>${p.t}</span></button>`).join('');
  const dd=[1,2,3,4,5,6,0].map(i=>`<button class="dd ${(d>>i)&1?'on':''}" data-act="day" data-v="${i}" aria-pressed="${!!((d>>i)&1)}">${DAYN[i]}</button>`).join('');
  return `<div class="abody rise">${head}${segHTML('clock')}${dialHTML(h,m,daysTxt(d))}<div class="pchips">${pr}</div><div class="days"><div class="dq"><button data-act="dq" data-v="127" aria-pressed="${d===127}" class="${d===127?'on':''}">ทุกวัน</button><button data-act="dq" data-v="62" aria-pressed="${d===62}" class="${d===62?'on':''}">จ–ศ</button></div><div class="dds" role="group" aria-label="เลือกวัน">${dd}</div></div><p class="mut nagp">${ic('bell')} ${nagC()?`ถ้ายังไม่แตะ ลูปเตือนซ้ำอีก ${nagC()} ครั้ง ทุก ${nagG()} นาที`:'เตือนครั้งเดียว ไม่เตือนซ้ำ'} <button class="lnk in" data-go="remset">ปรับ</button></p>${mrow('wave','หมุนเข็มเลือกเวลาได้เลย')}</div><div class="afoot"><button class="btn" data-act="clockgo" data-id="${it.id}" ${d?'':'disabled'}>${ic('alarm')} ${edit?'บันทึกเวลาใหม่':'เตือนฉันตามเวลานี้'}</button>${edit?`<button class="lnk" data-act="editx" data-id="${it.id}">ยกเลิก</button>`:`<button class="rbtn" data-act="del" data-id="${it.id}">ลบ ${esc(it.name)}</button>`}</div>`}
function clockItemHTML(it,head){const nm=esc(catWord(it)),tot=1+nagC(),days=daysTxt(it.days==null?127:it.days);
  if(it.mode==='done')return `<div class="abody rise cen"><div class="gb" style="justify-content:flex-start"><div class="hd" style="padding:0;min-height:0;text-align:left"><h1 class="ttl">${esc(it.name)}</h1></div></div><div style="position:relative"><span class="sparkle" style="right:12%;top:10px">✦</span><span class="sparkle" style="right:6%;top:60px;animation-delay:.5s;font-size:18px">✦</span>${masX('joy')}</div><div class="okc"><svg viewBox="0 0 24 24">${IC.check}</svg></div><h2 class="ttl grn-t" style="margin-top:8px">ยืนยันหยิบแล้ว</h2>${streakCard()}<p class="mut" style="margin-top:10px">${ic('clock')} ลูปเตือนอีกที ${whenTxt(it.nextAt)} น.</p><p class="mut" style="font-size:15px">${esc(it.at)} · ${days}</p></div><div class="afoot"><button class="btn line" data-act="edit" data-id="${it.id}">${ic('alarm')} แก้เวลาเตือน</button><button class="lnk" data-go="items" data-reset="1" style="margin-top:6px;width:100%">กลับไปสิ่งของของฉัน</button></div>`;
  if(it.nag>0)return `<div class="abody rise">${head(`<span class="dot on" style="margin-top:6px;font-family:var(--fh);font-size:19px">ถึงเวลาแล้ว!</span>`)}<div class="nagc"><div class="chipst warn">${ic('warn')} ${it.nag>=tot?'ครั้งสุดท้ายแล้วนะ':'ยังไม่ได้แตะ '+nm+' เลย'}</div><div class="nagdots" aria-label="เตือนครั้งที่ ${it.nag} จาก ${tot}">${Array.from({length:tot},(_,i)=>`<i class="${i<it.nag?'on':''}"></i>`).join('')}</div><p class="mut">เตือนครั้งที่ ${it.nag} จาก ${tot}${it.nag<tot?` · ครั้งต่อไป ${hhmm(it.nextAt)} น.`:''}</p></div>${mrow('worry',it.nag>=tot?'ครั้งสุดท้ายแล้วนะ เช็กของก่อนออกเลย!':'ยังไม่ได้แตะเลยนะ อย่าลืมหยิบไปด้วย')}</div><div class="afoot"><button class="btn" data-act="tapnow" data-id="${it.id}">แตะ TAP เพื่อยืนยัน</button><div class="two"><button class="btn line" data-act="snz" data-id="${it.id}">อีก 10 นาที</button><button class="btn line" data-act="skip" data-id="${it.id}">วันนี้ไม่ต้อง</button></div></div>`;
  const [h,m]=hm(it.at);
  return `<div class="abody rise">${head(`<span class="dot on" style="margin-top:6px">${ic('clock')} เตือนตามเวลา</span>`)}${dialHTML(h,m,days,true)}<p class="cen nxt">เตือนครั้งถัดไป <b>${whenTxt(it.nextAt)} น.</b><br><span class="mut" id="cLeft">${it.nextAt?leftTxt(it.nextAt-Date.now()):''}</span></p>${streakCard()}${mrow('idle','ตั้งเวลาเรียบร้อย ถึงเวลาแล้วฉันจะเตือนเองนะ')}<div class="demo"><button data-act="fire" data-id="${it.id}">จำลองถึงเวลาเตือน (ตัวอย่าง)</button></div></div><div class="afoot"><button class="btn" data-act="tapnow" data-id="${it.id}">หยิบแล้ว แตะ TAP เลย</button><div class="two"><button class="btn line" data-act="edit" data-id="${it.id}">แก้เวลา</button><button class="btn line" data-act="skip" data-id="${it.id}">วันนี้ไม่ต้อง</button></div><button class="rbtn" data-act="cancel" data-id="${it.id}">ปิดการเตือนชิ้นนี้</button></div>`}
/* ---- actions ---- */
function clockGo(it){draftOf(it);if(!it.dDays)return;const first=!it.at||it.mode==='idle';it.at=it.dAt;it.days=it.dDays;it.tz=DEV_TZ;it.mode='on';it.nag=0;it.with=false;it.due=false;
  it.nextAt=nextOcc(it.at,it.days,it.tz,Date.now());delete it.dAt;delete it.dDays;R.edit=null;save();askPerm();
  toast('ลูปจะเตือน '+it.at+' · '+daysTxt(it.days));render();say('ตั้งเวลาเรียบร้อย ถึงเวลาแล้วฉันจะเตือนเองนะ');if(first)burst(10,'conf')}
function clockAct(it,act,quiet){const now=Date.now();if(act==='snooze'){if(isClock(it))applySet(it,schedAct(asRow(it),'snooze',now));else{it.nextAt=now+15*60000;it.due=false}}
  else if(act==='skip')applySet(it,schedAct(asRow(it),'skip',now));
  save();$('#notif').classList.remove('on');if(quiet)return;
  if(act==='snooze'){toast(isClock(it)?'อีก 10 นาทีลูปเตือนใหม่':'เลื่อนเตือนอีก 15 นาที');if(isClock(it))say('ได้เลย อีกสิบนาทีฉันเตือนใหม่นะ')}
  if(act==='skip'){toast('วันนี้ไม่เตือนแล้ว');say('โอเค วันนี้พักก่อน พรุ่งนี้ฉันเตือนใหม่นะ')}
  if(R.name==='item'||R.name==='home'||R.name==='reminders'||R.name==='check')render()}
/* confirm by TAP: done for today, the streak goes up and น้องลูป jumps for joy */
function clockTaken(it){const r=schedAct(asRow(it),'taken',Date.now());applySet(it,r);if(r.mode!=='done'){toast('เจอแล้ว! ลูปยังเตือน '+it.at+' ตามเดิมนะ');return false}return streakTaken()}
function celebrate(up){setTimeout(()=>{const m=document.querySelector('#scr .mas.live:not(.hid)')||document.querySelector('#scr .mas');if(m){try{liveCheer(m)}catch(e){}try{liveHold(m,'jump',900)}catch(e){}}hop(40);burst(16,'conf');buzz();
  if(up&&(ST.streak||0)>=2)say('เก่งมาก! ไม่ลืมของติดกันหลายวันแล้วนะ');if(up&&window.streakMilestone)setTimeout(()=>streakMilestone(ST.streak||0),1100)},450)}
/* ---- engine: the server sends due reminders for signed-in items; the app steps them itself when it is on its own ---- */
let lastRefresh=0,refreshing=false;
function clockTick(){const now=Date.now(),fired=[];let need=false,dirty=false;
  for(const it of ST.items){if(!isClock(it)||!it.nextAt)continue;
    if(it.mode==='done'&&it.doneAt&&dayKey(it.doneAt,it.tz)!==dayKey(now,it.tz)&&now<it.nextAt){it.mode='on';it.nag=0;it.with=false;dirty=true;continue}
    if(!(it.mode==='on'||it.mode==='done')||now<it.nextAt)continue;
    if(it.cloud&&sb&&SESS&&!CL.old&&!it._force&&now-it.nextAt<90000){need=true;continue}
    delete it._force;const r=schedStep(asRow(it),nagC(),nagG(),now);applySet(it,r.set);dirty=true;
    if(r.say)fired.push({it,step:r.say,last:r.last});else if(r.set.missed_at)streakMissed()}
  if(dirty){save();if(['item','home','reminders','check'].includes(R.name)&&!(R.name==='item'&&(R.edit||(byId(R.arg)||{}).mode==='idle')))render()}
  if(fired.length)notifyMany(fired);
  if(need&&now-lastRefresh>20000)cloudRefresh();
  const cl=$('#cLeft');if(cl&&R.name==='item'){const it=byId(R.arg);if(it&&it.nextAt)cl.textContent=leftTxt(it.nextAt-now)}}
setInterval(clockTick,1000);
setInterval(()=>{if(!document.hidden&&SESS&&sb&&ST.items.some(isClock))cloudRefresh()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&SESS&&sb&&Date.now()-lastRefresh>15000)cloudRefresh()});
function notifyMany(list){if(!list.length)return;if(list.length===1){const f=list[0];return notify(f.it,f.step,f.last)}
  const n=$('#notif'),last=list.some(f=>f.last);
  n.innerHTML=`<div class="nh"><img src="/img/applogo.webp" alt=""><span>LOOPLY</span><span>ตอนนี้</span></div><div class="nb"><div><b>${last?'ครั้งสุดท้ายแล้วนะ':'อย่าลืมของ '+list.length+' ชิ้นนะ!'}</b><p>${list.map(f=>esc(f.it.name)).join(', ')}</p></div><img src="${pic(list[0].it)}" alt=""></div><div class="na"><button data-nact="check">เช็กของก่อนออก</button><button data-nact="snoozeall" data-ids="${list.map(f=>f.it.id).join(',')}">อีก 10 นาที</button></div>`;
  n.classList.add('on');say(last?'ครั้งสุดท้ายแล้วนะ เช็กของก่อนออกเลย!':'อย่าลืมของหลายชิ้นนะ! มาเช็กทีละชิ้นกัน');clearTimeout(notT);notT=setTimeout(()=>n.classList.remove('on'),14000);
  try{navigator.vibrate&&navigator.vibrate([120,80,120])}catch(e){}}
/* quiet refresh from the account: picks up what the server (or a notification button) changed */
async function cloudRefresh(force){if(!sb||!SESS||refreshing)return;if(!force&&Date.now()-lastRefresh<15000)return;refreshing=true;lastRefresh=Date.now();
  try{const {data,error}=await sb.from('items').select(ITEM_COLS).order('created_at',{ascending:false});if(error||!data)return;
    const fired=[];let changed=false;
    for(const r of data){const it=byId(r.id);if(!it||_h.get(it.id)!==hashOf(it))continue;const nw=fromRow(r);
      const keys=['mode','nextAt','nag','doneAt','missedAt','at','days'];if(keys.every(k=>(it[k]??null)===(nw[k]??null)))continue;
      if(isClock(nw)&&nw.mode==='on'&&(nw.nag||0)>(it.nag||0))fired.push({it,step:nw.nag,last:nw.nag>=1+nagC()});
      if(nw.missedAt&&nw.missedAt!==it.missedAt)streakMissed();if(nw.mode==='done'&&it.mode==='on')streakTaken();
      keys.forEach(k=>it[k]=nw[k]);it.with=it.mode==='done';_h.set(it.id,hashOf(it));changed=true}
    if(changed){save();if(!(R.name==='item'&&(R.edit||(byId(R.arg)||{}).mode==='idle'))&&R.name!=='remset'&&R.name!=='tap')render()}
    if(fired.length&&!document.hidden)notifyMany(fired);
    loadStreak()}
  catch(e){}finally{refreshing=false}}
async function loadStreak(){if(!sb||!SESS||CL.old)return;try{const {data}=await sb.from('user_profiles').select('streak_count,streak_best,streak_last').eq('user_id',SESS.user.id).single();if(data&&data.streak_count!=null){ST.streak=data.streak_count;ST.streakBest=data.streak_best||0;ST.streakLast=data.streak_last||ST.streakLast;save()}}catch(e){}}
/* ---- settings: how many nags, how far apart, the preset chips ---- */
let RS=null;
S_.remset=()=>{if(!RS)RS={c:nagC(),g:nagG(),p:presets().map(x=>({...x})),sel:1};const ex=hm('16:45'),steps=[];for(let i=0;i<=RS.c;i++){const t=ex[0]*60+ex[1]+i*RS.g;steps.push(fmtHM(Math.floor(t/60)%24,t%60))}
  const sp=RS.p[RS.sel]||RS.p[0],[h,m]=hm(sp.t);
  return `<div class="abody rise"><h1 class="ttl">ตั้งค่าการเตือน</h1><p class="mut">ตั้งครั้งเดียว ใช้กับของทุกชิ้น ถ้าถึงเวลาแล้วยังไม่แตะ TAP ลูปจะเตือนซ้ำให้</p>${ST.items.length?'':`<div class="card remnone">${mrow('wave','ยังไม่มีของเลย ผูก TAP กับของชิ้นแรกก่อนนะ แล้วค่อยตั้งเวลาเตือน')}<button class="btn" data-act="addtap">${ic('plus2')} ผูก TAP ชิ้นแรก</button><p class="mut fsm">เวลาเตือนตั้งที่หน้าของแต่ละชิ้น หน้านี้ตั้งแค่การเตือนซ้ำและปุ่มเวลาที่ใช้บ่อย</p></div>`}${streakCard()}<div class="sec">เตือนซ้ำอีก</div><div class="chips" role="group" aria-label="จำนวนครั้งที่เตือนซ้ำ">${[0,1,2,3,4,5].map(v=>`<button class="chip ${RS.c===v?'on':''}" aria-pressed="${RS.c===v}" data-act="nagc" data-v="${v}">${v?v+' ครั้ง':'ไม่เตือนซ้ำ'}</button>`).join('')}</div>${RS.c?`<div class="sec">ห่างกันครั้งละ</div><div class="chips" role="group" aria-label="ระยะห่าง">${[5,10,15,20,30].map(v=>`<button class="chip ${RS.g===v?'on':''}" aria-pressed="${RS.g===v}" data-act="nagg" data-v="${v}">${v} นาที</button>`).join('')}</div>`:''}<div class="tline" aria-label="ตัวอย่าง">${steps.map((s,i)=>`<span class="${i===steps.length-1&&i?'last':''}"><i></i>${s}<small>${i===0?'ถึงเวลา':i===steps.length-1?'ครั้งสุดท้าย':'ครั้งที่ '+(i+1)}</small></span>`).join('')}<span class="stop"><i></i>หยุด<small>ไม่เตือนต่อ</small></span></div>
  <div class="sec">เวลาที่ใช้บ่อย <small>· แตะเพื่อแก้</small></div><div class="pchips">${RS.p.map((p,i)=>`<button class="pchip ${i===RS.sel?'on':''}" data-act="psel" data-i="${i}" aria-pressed="${i===RS.sel}"><b>${esc(p.l)}</b><span>${p.t}</span></button>`).join('')}</div><label class="fld"><span>ชื่อปุ่ม</span><input id="pLabel" maxlength="24" value="${esc(sp.l)}" autocomplete="off"></label>${dialHTML(h,m,'')}${ST.items.length?mrow('wave','หมุนเข็มเลือกเวลาได้เลย'):''}</div><div class="afoot"><button class="btn" data-act="remsave">บันทึก</button><button class="lnk" data-act="remreset">ใช้ค่าเริ่มต้น</button></div>`};
async function remSave(){const lbl=$('#pLabel');if(lbl&&RS.p[RS.sel])RS.p[RS.sel].l=lbl.value.trim().slice(0,24)||DEF_PRESETS[RS.sel]?.l||'เวลาของฉัน';
  ST.nagCount=RS.c;ST.nagGap=RS.g;ST.presets=RS.p.map(p=>({l:p.l,t:p.t}));save();let ok=true;
  if(sb&&SESS&&!CL.old){const {error}=await sb.from('user_profiles').update({nag_count:RS.c,nag_gap:RS.g,remind_presets:ST.presets}).eq('user_id',SESS.user.id);ok=!error}
  RS=null;toast(ok?'บันทึกการตั้งค่าแล้ว':'บันทึกในเครื่องแล้ว ยังส่งขึ้นบัญชีไม่ได้');back()}

/* ---- NFC (real on Android Chrome, simulated elsewhere) ---- */
let nfcCtl=null;
async function startNFC(it){try{if(nfcCtl)nfcCtl.abort();if(!('NDEFReader' in window)||!it)return;nfcCtl=new AbortController();const rd=new NDEFReader();await rd.scan({signal:nfcCtl.signal});rd.onreading=ev=>{const uc=urlCodeOf(ev);if(uc){const o=ST.items.find(i=>i.id!==it.id&&i.tagCode===uc);if(it.tagCode===uc)return confirmIt(it);if(o||it.tagCode){it.wrongSn=o?o.tagId:uc;return nav('wrong',it.id,{replace:true})}}const sn=ev.serialNumber||'';const other=ST.items.find(i=>i.id!==it.id&&i.tagId&&i.tagId===sn);if(!sn||!it.tagId)return;if(other||it.tagCode){it.wrongSn=sn;nav('wrong',it.id,{replace:true})}else if(it.tagKind==='code'){it.tagId=sn;it.tagKind='nfc';save();confirmIt(it)}else if(it.tagId===sn)confirmIt(it);else{it.wrongSn=sn;nav('wrong',it.id,{replace:true})}}}catch(e){document.documentElement.classList.add('nonfc')}}
function confirmIt(it){if(nfcCtl){try{nfcCtl.abort()}catch(e){}}window.tapFx&&tapFx();window.finderClearFor&&finderClearFor(it);let up=false;if(isClock(it))up=clockTaken(it);else{it.mode='done';it.due=false;it.with=true;it.doneAt=Date.now()}save();$('#notif').classList.remove('on');if(it.mode==='done')celebrate(up);
  if(R.ctx==='check'){R.stack=R.stack.filter(s=>s.name!=='tap'&&s.name!=='wrong');nav('check',null,{replace:true});toast('ยืนยัน '+it.name+' แล้ว')}else nav('item',it.id,{replace:true})}
/* ---- actions ---- */
scr.addEventListener('click',e=>{
  const lg=e.target.closest('a[data-legal]');if(lg){e.preventDefault();if(R.name==='signup')draftSave();nav('legal',lg.dataset.legal);try{history.pushState({lg:1},'')}catch(_){}return}
  const g=e.target.closest('[data-go]');if(g){if(g.dataset.reset)R.stack=[];nav(g.dataset.go);return}
  const a=e.target.closest('[data-act]');if(!a)return;const id=a.dataset.id;const it=id?byId(id):R.name==='item'?byId(R.arg):null;
  switch(a.dataset.act){
   case 'item':R.ctx='';nav('item',id);break;
   case 'addtap':openOnb();break;
   case 'dm':scr._dm&&scr._dm();break;case 'dp':scr._dp&&scr._dp();break;
   case 'dh':scr._dh&&scr._dh(+a.dataset.v);break;
   case 'tab':if(it){it.tab=a.dataset.v;render()}break;
   case 'preset':if(it){draftOf(it);it.dAt=presets()[+a.dataset.i].t;render()}break;
   case 'dq':if(it){draftOf(it);it.dDays=+a.dataset.v;render()}break;
   case 'day':if(it){draftOf(it);it.dDays^=1<<+a.dataset.v;render()}break;
   case 'clockgo':if(it)clockGo(it);break;
   case 'edit':if(it){it.tab='clock';it.dAt=it.at;it.dDays=it.days;R.edit=it.id;render()}break;
   case 'editx':if(it){R.edit=null;delete it.dAt;delete it.dDays;render()}break;
   case 'snz':if(it)clockAct(it,'snooze');break;
   case 'skip':if(it)clockAct(it,'skip');break;
   case 'nagc':RS.c=+a.dataset.v;render();break;
   case 'nagg':RS.g=+a.dataset.v;render();break;
   case 'psel':{const l=$('#pLabel');if(l&&RS.p[RS.sel])RS.p[RS.sel].l=l.value.trim().slice(0,24)||RS.p[RS.sel].l;RS.sel=+a.dataset.i;render();break}
   case 'remsave':remSave();break;
   case 'remreset':RS={c:2,g:10,p:DEF_PRESETS.map(x=>({...x})),sel:RS?RS.sel:1};render();break;
   case 'carry':if(it){it.at='';it.nag=0;it.mode='on';it.with=false;it.due=false;it.nextAt=Date.now()+it.every*60000;save();askPerm();toast('เริ่มเตือนทุก '+fmtEvery(it.every));render()}break;
   case 'again':if(it){it.tab=it.at?'clock':'count';it.mode='idle';it.due=false;it.with=false;save();render();toast('เลือกเวลาเตือนรอบใหม่ได้เลย')}break;
   case 'cancel':if(it){it.mode='idle';it.due=false;it.nag=0;save();toast('ยกเลิกการเตือนรอบนี้แล้ว');render()}break;
   case 'del':if(!it)break;{const tno=it.tagCode||it.tagId||'';confirmBox('ลบ '+it.name+' ?','การเตือนและรูปของชิ้นนี้จะหายไปและกู้คืนไม่ได้'+(tno?' ส่วนแท็ก TAP #'+tno+' ยังเป็นของคุณ แตะใหม่เพื่อใช้กับของชิ้นอื่นได้':''),'ลบเลย','ไม่ลบ',true).then(ok=>{if(!ok)return;cloudDelete(it);phSet(it.id,null);ST.items=ST.items.filter(i=>i.id!==it.id);save();R.stack=[];nav('items',null,{replace:true});toast('ลบ '+it.name+' แล้ว')})}break;
   case 'rename':if(it)renameItem(it);break;
   case 'photo':{const fi=document.createElement('input');fi.type='file';fi.accept='image/*';fi.onchange=async()=>{const f=fi.files[0];if(!f||!it)return;const d=await shrinkPhoto(f);if(!d){toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่นนะ');return}it.photo='';phSet(it.id,d);save();render();toast('เปลี่ยนรูปแล้ว');cloudPhoto(it)};fi.click()}break;
   case 'tapnow':R.ctx=a.dataset.ctx||R.ctx||'';nav('tap',id);break;
   case 'fire':if(it){it.nextAt=Date.now()+1500;it._force=1;toast('ลูปจะเตือนในอีกไม่กี่วินาที')}break;
   case 'simok':if(it)confirmIt(it);break;
   case 'simbad':if(it)nav('wrong',id,{replace:true});break;
   case 'backk':back();break;
   case 'home2':R.stack=[];R.name='home';render();break;
   case 'rtog':if(it){if(it.mode!=='idle'){it.mode='idle';it.nag=0}else if(it.at){it.mode='on';it.nag=0;it.nextAt=nextOcc(it.at,it.days,it.tz||DEV_TZ,Date.now());askPerm()}else{it.mode='on';it.nextAt=Date.now()+it.every*60000;askPerm()}save();render()}break;
   case 'perm':askPerm(true);break;
   case 'iosguide':nav('iosguide');break;
   case 'gtog':setGuide(!ST.guide,true);a.setAttribute('aria-checked',ST.guide!==false);break;
   case 'vtog':ST.voice=ST.voice===false;save();if(!ST.voice)hush();else voiceName('สวัสดี ฉันพูดได้แล้วนะ');a.setAttribute('aria-checked',ST.voice!==false);break;
   case 'ctog':ST.callName=ST.callName===false;save();if(ST.callName)voiceName('สวัสดี ฉันพูดได้แล้วนะ');a.setAttribute('aria-checked',ST.callName!==false);break;
   case 'namepv':namePreview();break;
   case 'login':doAuth('login');break;
   case 'signup':doSignup();break;
   case 'sso':ssoGo(a.dataset.p,a);break;
   case 'welcome':doWelcome();break;
   case 'thhere':thHereSet();handleTagLink();break;
   case 'hohere':hoTake(HO_IN).then(ok=>{if(!ok){toast('เข้าสู่ระบบในเบราว์เซอร์นี้ไม่ได้ ลองกดเข้าสู่ระบบใหม่');R.stack=[];nav('login',null,{replace:true})}});break;
   case 'welcomeout':welcomeOut();break;
   case 'editprof':nav('profile');break;
   case 'saveprof':saveProfile();break;
   case 'gosignup':nav('signup');break;
   case 'pweye':{const i=$('#'+a.dataset.for);if(i){const on=i.type==='password';i.type=on?'text':'password';a.setAttribute('aria-pressed',String(on));a.setAttribute('aria-label',on?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน');a.innerHTML=ic(on?'eyeoff':'eye')}break}
   case 'legalback':if(history.state&&history.state.lg)history.back();else back();break;
   case 'goadmin':location.href='/admin';break;
   case 'logout':doLogout();break;
   case 'gologin':if(R.name==='found'&&FOUND_TAG)setPendingTag(FOUND_TAG);R.stack=[];nav('login');break;
   case 'reset':if(!armed(a,'ยืนยัน'))break;ST=seed();save();R.stack=[];R.name='home';render();toast('ล้างข้อมูลแล้ว');break;
  }});
function armed(b,t){if(b.dataset.arm){return true}b.dataset.arm=1;b.dataset.old=b.textContent;b.textContent=t;setTimeout(()=>{if(b.isConnected&&b.dataset.arm){delete b.dataset.arm;b.textContent=b.dataset.old}},3000);return false}
function askPerm(force){if(SESS&&pushCan()){if(PUSH.on&&!force)return;pushSync(true).then(()=>{if(R.name==='account')render()});return}try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission().then(()=>{if(R.name==='account')render()})}catch(e){}}
$('#aL').addEventListener('click',()=>{if(R.name==='home')nav('account');else if(!SESS&&R.stack.length)back();else{R.stack=[];R.name='home';R.arg=null;render()}});
/* drawer */
const dr=$('#drawer'),dm=$('#aDim');
function drawer(on){dr.classList.toggle('on',on);dm.classList.toggle('on',on);dr.setAttribute('aria-hidden',!on)}
$('#aMenu').addEventListener('click',()=>drawer(true));$('#dClose').addEventListener('click',()=>drawer(false));dm.addEventListener('click',()=>drawer(false));
addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)});
$('#dNav').addEventListener('click',e=>{const b=e.target.closest('[data-menu]');if(!b)return;drawer(false);const k=b.dataset.menu;if(k==='tut'){window.openTut&&openTut();return}R.stack=[];if(k==='admin'){location.href='/admin';return}if(k==='add')openOnb();else{R.name=k==='home'?'home':k;R.arg=null;render()}});
/* ---- onboarding <-> app ---- */
function openOnb(){if(!SESS){nav('login',null,{replace:true});return}$('#vOnb').classList.add('show');$('#again').click();S.step=1;go(1)}
function closeOnb(silent){$('#vOnb').classList.remove('show')}
function addFromOnb(){const it={id:Date.now(),cat:S.cat||'tag',name:S.name||'สิ่งของใหม่',photo:null,msg:S.msg||'',every:60,mode:'idle',with:false,tagId:S.tag||'',tagKind:S.tagKind||'',tagCode:S.urlTag||'',actCode:S.actCode||'',phone:S.showPhone&&S.phone?S.phone.trim():''};ST.items.unshift(it);if(S.photo)phSet(it.id,S.photo);save();return it}

/* ---- cloud (Supabase looply-dev): email login, RLS keeps each user to their own rows ---- */
const SB_URL=(window.LOOPLY_CONFIG||{}).sbUrl||'',SB_KEY=(window.LOOPLY_CONFIG||{}).sbKey||'';
const _h=new Map();let syncT=0;
const hashOf=it=>[it.name,it.every,it.mode,it.nextAt,it.msg,it.at||'',it.days,it.nag||0].join('|');
const ITEM_COLS_OLD='id,category,name,message,remind_every_min,mode,next_at,done_at,tag_id,tags(tag_uid,kind,tag_code)',ITEM_COLS=ITEM_COLS_OLD+',remind_at,remind_days,remind_tz,nag_step,missed_at';
const fromRow=r=>({id:r.id,cat:r.category,name:r.name,msg:r.message||'',every:r.remind_every_min,mode:r.mode,nextAt:r.next_at?Date.parse(r.next_at):null,doneAt:r.done_at?Date.parse(r.done_at):null,with:r.mode==='done',tagId:r.tags?r.tags.tag_uid:'',tagKind:r.tags?r.tags.kind:'',tagCode:r.tags&&r.tags.tag_code||'',tagRow:r.tag_id,cloud:1,at:r.remind_at||'',days:r.remind_days==null?127:r.remind_days,tz:r.remind_tz||DEV_TZ,nag:r.nag_step||0,missedAt:r.missed_at?Date.parse(r.missed_at):null});
function cloudInit(){
  if(!SB_URL||!SB_KEY||!window.supabase||!supabase.createClient){CL.state='off';authReady('login');return}
  try{sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'looply.sb'}})}catch(e){CL.state='off';sb=null;authReady('login');return}
  CL.state='anon';
  const probe=()=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),7000);
    return fetch(SB_URL+'/auth/v1/health',{headers:{apikey:SB_KEY},signal:c.signal}).then(r=>{clearTimeout(t);return r.status<500}).catch(()=>{clearTimeout(t);return false})};
  probe().then(ok=>{
    if(!ok){CL.state='blocked';sb=null;authReady('login');return}
    sb.auth.getSession().then(async({data})=>{SESS=data&&data.session||null;if(await hoArrive())return;authReady(SESS?'home':'login');if(!SESS)hoPoll();if(PENDING_TAG()){if(SESS)await cloudPull();return handleTagLink()}if(SESS)cloudPull().then(()=>{openPendingItem();thTake()})}).catch(()=>{CL.state='err';authReady('login')})});
  sb.auth.onAuthStateChange((ev,s)=>{SESS=s||null;if(!SESS&&AUTH_READY&&!PUBLIC_SCREENS.includes(R.name)){ST=seed();_h.clear();save();render()}})}
addEventListener('load',cloudInit);
async function cloudPull(){
  CL.state='sync';
  try{let {data,error}=await sb.from('items').select(CL.old?ITEM_COLS_OLD:ITEM_COLS).order('created_at',{ascending:false});
    if(error&&/remind_at|nag_step|column/i.test(String(error.message))){CL.old=true;({data,error}=await sb.from('items').select(ITEM_COLS_OLD).order('created_at',{ascending:false}))}
    if(error)throw error;
    loadProfile();const loc=ST.items.filter(i=>!i.cloud),was=new Map(ST.items.map(i=>[String(i.id),i]));ST.items=data.map(fromRow).map(n=>{const o=was.get(String(n.id));if(o&&o.photoUrl)n.photoUrl=o.photoUrl;return n}).concat(loc);pullPhotos();ST.items.forEach(i=>_h.set(i.id,hashOf(i)));CL.state='in';save();render();pushSync(false);window.loadInbox&&loadInbox()}
  catch(e){CL.state='err';CL.err=String(e&&e.message||e);toast('ดึงข้อมูลจากบัญชีไม่สำเร็จ')}}
async function cloudCreate(it){
  // the package code typed in step 1 (none for another tag of a package this account already opened)
  const act=await sb.rpc('activate_tap',{p_code:it.actCode||'',p_tag_code:it.tagCode||null});
  if(act.error)throw act.error;
  const row=Array.isArray(act.data)?act.data[0]:act.data;
  if(!row||row.status!=='ok')return row&&row.status||'invalid';
  const tg={data:{id:row.tag_id}};delete it.actCode;
  const r=await sb.from('items').insert({tag_id:tg.data.id,category:it.cat,name:it.name,message:it.msg||null,remind_every_min:it.every,...(it.phone?{finder_phone:it.phone}:{})}).select('id').single();
  if(r.error){await sb.from('tags').delete().eq('id',tg.data.id);throw r.error}
  const old=it.id;it.id=r.data.id;it.tagRow=tg.data.id;it.cloud=1;if(PH[old]){phSet(it.id,PH[old]);phSet(old,null)}_h.set(it.id,hashOf(it));save();if(photoOf(it))cloudPhoto(it);return 'ok'}
function cloudSoon(){clearTimeout(syncT);syncT=setTimeout(cloudFlush,900)}
async function cloudFlush(){
  if(!sb||!SESS)return;
  for(const it of ST.items){if(!it.cloud)continue;const h=hashOf(it);if(_h.get(it.id)===h)continue;
    const row={name:it.name,message:it.msg||null,remind_every_min:it.every,mode:it.mode,next_at:it.nextAt?new Date(it.nextAt).toISOString():null,done_at:it.mode==='done'?new Date(it.doneAt||Date.now()).toISOString():null,updated_at:new Date().toISOString()};
    if(!CL.old)Object.assign(row,{remind_at:it.at||null,remind_days:it.days==null?127:it.days,remind_tz:it.tz||DEV_TZ,nag_step:it.nag||0,missed_at:it.missedAt?new Date(it.missedAt).toISOString():null});
    const {error}=await sb.from('items').update(row).eq('id',it.id);
    if(!error)_h.set(it.id,h);else CL.err=error.message}}
async function pullPhotos(){if(!sb||!SESS)return;try{const {data,error}=await sb.from('items').select('id,photo_url');if(error||!data)return;let ch=0;
  data.forEach(r=>{const it=byId(r.id);if(!it)return;if(!r.photo_url){if(PH[it.id]&&it.cloud)cloudPhoto(it);return}if(it.photoUrl!==r.photo_url){if(it.photoUrl)phSet(it.id,null);it.photoUrl=r.photo_url;ch=1}});if(ch){save();if(['home','items','item'].includes(R.name))render()}}catch(e){}}
async function cloudPhoto(it){if(!sb||!SESS||!it.cloud)return;const d=photoOf(it);if(!d.startsWith('data:'))return;
  try{const b=await (await fetch(d)).blob(),path=SESS.user.id+'/'+it.id+'.jpg';const up=await sb.storage.from('item-photos').upload(path,b,{upsert:true,contentType:'image/jpeg'});if(up.error)return;
    const url=sb.storage.from('item-photos').getPublicUrl(path).data.publicUrl+'?v='+Date.now();const {error}=await sb.from('items').update({photo_url:url}).eq('id',it.id);if(!error){it.photoUrl=url;save()}}catch(e){}}
async function cloudDelete(it){if(!sb||!SESS||!it.cloud)return;try{try{await sb.storage.from('item-photos').remove([SESS.user.id+'/'+it.id+'.jpg'])}catch(e){}await sb.from('items').delete().eq('id',it.id);if(it.tagRow)await sb.from('tags').delete().eq('id',it.tagRow)}catch(e){}}
function authMsg(e){const m=String(e&&e.message||e||'');
  if(/signups? not allowed|signup_disabled/i.test(m))return 'ตอนนี้ระบบยังปิดรับสมัครสมาชิกใหม่';
  if(/invalid login/i.test(m))return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';if(/not confirmed/i.test(m))return 'ยังไม่ได้ยืนยันอีเมล ตรวจกล่องจดหมายก่อนนะ';
  if(/already registered|already been registered/i.test(m))return 'อีเมลนี้สมัครแล้ว ลองกดเข้าสู่ระบบ';if(/at least|weak|password/i.test(m))return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว และไม่ง่ายเกินไป';
  if(/rate|too many|seconds/i.test(m))return 'ลองบ่อยไป รอสักครู่แล้วลองใหม่นะ';if(/fetch|network|failed/i.test(m))return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่';return 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง'}
async function doAuth(kind){
  const em=($('#lem')||{}).value||'',pw=($('#lpw')||{}).value||'',er=$('#lerr');if(!er)return;er.textContent='';
  if(!sb){er.textContent=CL.state==='blocked'?'หน้านี้ถูกจำกัดไม่ให้ต่อออกไปยังฐานข้อมูล (ไม่ใช่รหัสผิด) ใช้ในเครื่องนี้ก่อนได้นะ':'ยังเชื่อมต่อบัญชีไม่ได้ในตอนนี้ ใช้แบบในเครื่องก่อนได้นะ';return}
  if(!/^\S+@\S+\.\S+$/.test(em.trim())){er.textContent='กรอกอีเมลให้ถูกต้อง';return}
  if(pw.length<8){er.textContent='รหัสผ่านอย่างน้อย 8 ตัว';return}
  const btns=document.querySelectorAll('#scr .afoot .btn');btns.forEach(b=>b.setAttribute('aria-disabled','true'));
  try{
    let res;if(kind==='signup')res=await sb.auth.signUp({email:em.trim(),password:pw});else res=await sb.auth.signInWithPassword({email:em.trim(),password:pw});
    if(res.error)throw res.error;
    if(!res.data.session){er.style.color='#127A47';er.textContent='ส่งอีเมลยืนยันแล้ว ยืนยันแล้วกลับมากดเข้าสู่ระบบนะ';return}
    SESS=res.data.session;
    for(const it of ST.items.filter(i=>!i.cloud&&i.tagId)){try{await cloudCreate(it)}catch(e){}}
    await cloudPull();R.stack=[];R.name='home';R.arg=null;render();toast('เข้าสู่ระบบแล้ว');if(PENDING_TAG())handleTagLink();else{openPendingItem();thTake()}
  }catch(e){er.style.color='';er.textContent=authMsg(e)}
  finally{btns.forEach(b=>b.setAttribute('aria-disabled','false'))}}
function confirmBox(title,text,ok,cancel='ยกเลิก',red){return new Promise(res=>{const prev=document.activeElement;const w=document.createElement('div');w.className='cfm'+(red&&red!=='go'?' red':'');w.innerHTML=`<div class="cfm-bg"></div><div class="cfm-card" role="alertdialog" aria-modal="true" aria-labelledby="cfmT" aria-describedby="cfmD">${red&&red!=='go'?`<span class="cfm-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/></svg></span>`:''}<h2 id="cfmT">${esc(title)}</h2><p id="cfmD">${esc(text)}</p><div class="cfm-b"><button class="btn ghost" data-v="0">${esc(cancel)}</button><button class="btn${red==='go'?'':' danger'}" data-v="1">${esc(ok)}</button></div></div>`;app.appendChild(w);requestAnimationFrame(()=>w.classList.add('on'));
  const done=v=>{w.classList.remove('on');setTimeout(()=>w.remove(),220);removeEventListener('keydown',key,true);prev&&prev.focus&&prev.focus();res(v)};const key=e=>{if(e.key==='Escape'){e.stopPropagation();done(false)}};addEventListener('keydown',key,true);
  w.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)done(b.dataset.v==='1');else if(e.target.classList.contains('cfm-bg'))done(false)});w.querySelector('[data-v="0"]').focus()})}
/* rename an item later (people often register in a hurry, before they have a name for it) */
function nameBox(cur){return new Promise(res=>{const prev=document.activeElement;const w=document.createElement('div');w.className='cfm';w.innerHTML=`<div class="cfm-bg"></div><form class="cfm-card nmcard" role="dialog" aria-modal="true" aria-labelledby="nmT" novalidate><h2 id="nmT">แก้ชื่อสิ่งของ</h2><label class="lab" for="nmIn">ชื่อที่ใช้เรียกของชิ้นนี้</label><input class="inp" id="nmIn" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="เช่น ขวดน้ำของฉัน" value="${esc(cur||'')}"><small class="nmerr" id="nmE" aria-live="polite"></small><div class="cfm-b"><button type="button" class="btn ghost" data-v="0">ยกเลิก</button><button type="submit" class="btn">บันทึก</button></div></form>`;app.appendChild(w);requestAnimationFrame(()=>w.classList.add('on'));
  const inp=w.querySelector('#nmIn'),er=w.querySelector('#nmE');
  const done=v=>{w.classList.remove('on');setTimeout(()=>w.remove(),220);removeEventListener('keydown',key,true);prev&&prev.focus&&prev.focus();res(v)};const key=e=>{if(e.key==='Escape'){e.stopPropagation();done(null)}};addEventListener('keydown',key,true);
  w.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const v=inp.value.replace(/\s+/g,' ').trim();if(!v){er.textContent='ใส่ชื่ออย่างน้อย 1 ตัวอักษร';inp.focus();return}done(v)});
  inp.addEventListener('input',()=>{er.textContent=''});
  w.addEventListener('click',e=>{const b=e.target.closest('[data-v="0"]');if(b||e.target.classList.contains('cfm-bg'))done(null)});setTimeout(()=>{inp.focus();inp.select()},60)})}
async function renameItem(it){const v=await nameBox(it.name);if(!v||v===it.name)return;it.name=v;save();render();toast('เปลี่ยนชื่อเป็น “'+v+'” แล้ว')}
async function doLogout(){if(!await confirmBox('ออกจากบัญชี?','คุณต้องเข้าสู่ระบบอีกครั้งเพื่อดูสิ่งของและการเตือนของคุณ','ออกจากบัญชี'))return;await pushDrop();try{await sb.auth.signOut()}catch(e){}SESS=null;window.PROF=null;ST=seed();_h.clear();save();R.stack=[];nav('login',null,{replace:true})}
function cloudRow(){
  if(SESS)return `<div class="setrow"><div><b>บัญชีของคุณ</b><span style="word-break:break-all">${esc(SESS.user&&SESS.user.email||'')}</span></div><button class="btn ghost" style="min-height:44px;font-size:16px;padding:0 14px" data-act="logout">ออก</button></div>`;
  return `<div class="setrow"><div><b>บัญชี</b><span>${sb?'ยังไม่ได้เข้าสู่ระบบ':'ยังเชื่อมต่อบัญชีไม่ได้ ใช้ในเครื่องอยู่'}</span></div>${sb?'<button class="btn ghost" style="min-height:44px;font-size:16px;padding:0 14px" data-act="gologin">เข้าสู่ระบบ</button>':''}</div>`}
S_.login=()=>`<div class="abody rise"><h1 class="ttl">เข้าสู่ระบบ</h1><p class="mut">${PENDING_TAG()?'TAP ใหม่! เข้าสู่ระบบหรือสมัครก่อน แล้วค่อยเปิดใช้งานนะ':'เก็บสิ่งของและ TAP ไว้ในบัญชี ใช้ได้ทุกเครื่อง'}</p>${mrow('wave','มาเข้าบัญชีกันนะ')}${ssoBlock('เข้าสู่ระบบด้วย')}<div class="card"><label class="lab" for="lem" style="margin-top:0">อีเมล</label><input class="inp" id="lem" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com"><label class="lab" for="lpw">รหัสผ่าน</label><div class="pwf"><input class="inp" id="lpw" type="password" autocomplete="current-password" placeholder="อย่างน้อย 8 ตัว"><button type="button" class="pweye" data-act="pweye" data-for="lpw" aria-label="แสดงรหัสผ่าน" aria-pressed="false">${ic('eye')}</button></div><p class="err" id="lerr" role="alert"></p></div>${CL.state==='blocked'||CL.state==='off'?'<p class="err" role="alert">ยังเชื่อมต่อระบบบัญชีไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองเปิดใหม่อีกครั้ง</p>':''}</div><div class="afoot"><button class="btn" data-act="login">เข้าสู่ระบบ</button><button class="btn ghost" data-act="gosignup" style="margin-top:10px">ยังไม่มีบัญชี? สมัครสมาชิก</button></div>`;
function startApp(){guide=ST.guide!==false;guideBtn();if(!guide)enterHole(true);render()}

$('#toApp').addEventListener('click',()=>{closeOnb();R.stack=[];R.name='items';R.arg=null;render();toast('เพิ่มสิ่งของแล้ว')});
requestAnimationFrame(()=>{const p=homePt();place(p.x,p.y)});

/* ---- tag links: https://<tap domain>/t/<tag code> opens here (any phone, no app needed) ---- */
/* sign-in hand-off: /auth/<key> is where Google/LINE send people back (see ssoGo). Keep the #tokens for Supabase. */
const HO_KEY='looply.ho';
const HO_IN=(()=>{const m=location.pathname.match(/^\/auth\/([A-Za-z0-9_-]{32,100})\/?$/);if(!m)return '';try{history.replaceState(null,'','/'+location.search+location.hash)}catch(e){}return m[1]})();
const TAG_KEY='looply.pendingTag';
// kept in localStorage for a day, so a tag tapped before sign-up still opens after the confirmation e-mail (new tab)
function setPendingTag(tc){try{if(tc)localStorage.setItem(TAG_KEY,tc+'|'+Date.now());else localStorage.removeItem(TAG_KEY);sessionStorage.removeItem(TAG_KEY)}catch(e){}}
(function(){const m=location.pathname.match(/^\/t\/([A-Za-z0-9]{8})\/?$/);if(m){setPendingTag(m[1].toUpperCase());history.replaceState(null,'','/')}})();
function PENDING_TAG(){try{const v=(localStorage.getItem(TAG_KEY)||'').split('|');if(v[0]&&Date.now()-(+v[1]||0)<864e5)return v[0];if(v[0])localStorage.removeItem(TAG_KEY);return sessionStorage.getItem(TAG_KEY)||''}catch(e){return ''}}
let FOUND_TAG='';
function urlCodeOf(ev){try{for(const r of ev.message.records){if(r.recordType!=='url')continue;const m=new TextDecoder().decode(r.data).match(/\/t\/([A-Za-z0-9]{8})(?:[\/?#]|$)/);if(m)return m[1].toUpperCase()}}catch(e){}return ''}
async function handleTagLink(){
  const tc=PENDING_TAG();if(!tc||!sb)return;
  let st='unknown',itemId=null;
  try{const {data,error}=await sb.rpc('resolve_tag',{p_tag_code:tc});if(error)throw error;const row=Array.isArray(data)?data[0]:data;st=row&&row.status||'unknown';itemId=row&&row.item_id}
  catch(e){toast('ตรวจ TAP ไม่สำเร็จ ลองแตะใหม่อีกครั้ง');return}
  if(IS_IOS&&!IS_STANDALONE&&!thHere()&&(st==='unclaimed'||st==='ready'||(st==='owned'&&!SESS))&&await thPut(tc)){R.stack=[];nav('taghand',tc,{replace:true});return}
  if(st==='unclaimed'&&!SESS){R.stack=[];nav('login',null,{replace:true});return}
  setPendingTag('');FOUND_TAG=st==='owned'&&!SESS?tc:'';
  if(st==='ready'){openOnb();S.urlTag=tc;S.actCode='';pose('joy',1400);say('TAP ชิ้นนี้อยู่ในซองที่เปิดใช้แล้ว ตั้งชื่อของได้เลย');bindTagLocal(tc,'code');return}
  if(st==='unclaimed'){openOnb();S.urlTag=tc;s1Phase('code',tc);pose('joy',1400);say('TAP ใหม่! ใส่เลขในซองเพื่อเปิดใช้งานนะ');setTimeout(()=>$('#code').focus({preventScroll:true}),300);return}
  if(st==='mine'){const it=ST.items.find(i=>i.tagCode===tc||String(i.id)===String(itemId));if(it){R.ctx='';if(window.tagTapMine&&tagTapMine(it))return;confirmIt(it);toast('แตะ TAP ของ'+it.name+'แล้ว');return}R.stack=[];nav('home',null,{replace:true});toast('TAP ชิ้นนี้เป็นของคุณ แต่ยังโหลดของชิ้นนี้ไม่เสร็จ ลองแตะอีกครั้งนะ');return}
  window.FOUND_TC=tc;R.stack=[];nav('found',st,{replace:true})}
S_.found=st=>`<div class="abody rise"><h1 class="ttl">${st==='owned'?'ของชิ้นนี้มีเจ้าของแล้ว':'ไม่พบ TAP นี้'}</h1><p class="mut">${st==='owned'?'ขอบคุณที่ช่วยแตะนะ หน้าสำหรับติดต่อเจ้าของของจะเปิดให้ใช้เร็ว ๆ นี้':'ระบบไม่รู้จักเลข TAP นี้ อาจไม่ใช่ TAP ของ Looply หรือลิงก์ผิด ลองแตะใหม่อีกครั้ง'}</p>${mrow(st==='owned'?'joy':'think',st==='owned'?'เจ้าของต้องดีใจแน่ ๆ':'อืม… ฉันไม่รู้จัก TAP นี้')}${SESS?'':'<button class="btn ghost" data-act="gologin" style="margin-top:14px">เป็นเจ้าของ? เข้าสู่ระบบ</button>'}</div>`;

/* ---- profile + sign-up (name, mobile, PDPA consent) ---- */
const TERMS_VERSION='2026-12-16'; // bump when privacy.html or terms.html changes: signed-in owners are asked to accept again
/* ---- Web Push: reminders even when the app is closed (server: supabase/functions/push-due) ---- */
let VAPID_PUBLIC='';
async function vapidKey(){if(VAPID_PUBLIC)return VAPID_PUBLIC;const r=await fetch(SB_URL+'/functions/v1/push-due',{headers:{apikey:SB_KEY}});if(!r.ok)throw new Error('push key '+r.status);VAPID_PUBLIC=(await r.json()).publicKey;return VAPID_PUBLIC}
const PUSH={on:false,err:''};
const IS_IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const IS_STANDALONE=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
function pushCan(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function b64u(s){const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
async function pushSync(ask){
  if(!sb||!SESS||!pushCan())return false;
  try{if(Notification.permission==='default'){if(!ask)return false;await Notification.requestPermission()}
    if(Notification.permission!=='granted'){PUSH.on=false;return false}
    const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(await vapidKey())});
    const j=sub.toJSON();const {error}=await sb.from('push_subs').upsert({user_id:SESS.user.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,ua:navigator.userAgent.slice(0,200)},{onConflict:'endpoint'});
    if(error)throw error;PUSH.on=true;PUSH.err='';if(ask)toast('เปิดแจ้งเตือนแล้ว ปิดแอปไว้ก็ยังเตือนนะ');return true}
  catch(e){PUSH.on=false;PUSH.err=String(e&&e.message||e);if(ask)toast('เปิดแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง');return false}}
async function pushDrop(){try{if(!sb||!SESS||!pushCan())return;const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();
  if(sub){await sb.from('push_subs').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe()}}catch(e){}PUSH.on=false}
function pushRow(perm){const row=(t,s,btn)=>`<div class="setrow"><div><b>${t}</b><span>${s}</span></div>${btn||''}</div>`,b=(act,lab,dis)=>`<button class="btn ghost" style="min-height:44px;font-size:16px;padding:0 14px" data-act="${act}" ${dis?'disabled':''}>${lab}</button>`;
  if(!pushCan()||(IS_IOS&&!IS_STANDALONE)){
    if(IS_IOS&&!IS_STANDALONE)return row('การแจ้งเตือน','บน iPhone ต้องเพิ่ม Looply Tap ไปที่หน้าจอโฮมก่อน ถึงจะเตือนได้ตอนปิดแอป',b('iosguide','ดูวิธี'));
    return row('การแจ้งเตือน','เบราว์เซอร์นี้ไม่รองรับ ลองเปิดด้วย Chrome หรือ Safari',b('perm','เปิด',true))}
  if(perm==='denied')return row('การแจ้งเตือน','ถูกปิดไว้ในตั้งค่าของเบราว์เซอร์หรือมือถือ เปิดอนุญาตที่นั่นก่อนนะ',b('perm','เปิด',true));
  if(perm==='granted'&&PUSH.on)return row('การแจ้งเตือน','เปิดอยู่ เตือนได้แม้ปิดแอป',b('perm','เปิดแล้ว',true));
  if(!SESS)return row('การแจ้งเตือน','เข้าสู่ระบบก่อน แล้วเปิดให้เตือนได้แม้ปิดแอป',b('perm','เปิด',true));
  return row('การแจ้งเตือน','ให้น้องลูปเตือนได้แม้ปิดแอปหรือปิดหน้าจอ',b('perm','เปิด'))}
/* tapping a reminder opens that item */
let OPEN_ITEM=(()=>{try{const u=new URL(location.href),v=u.searchParams.get('item');if(v){u.searchParams.delete('item');history.replaceState(null,'',u.pathname+u.search+u.hash)}return v||''}catch(e){return ''}})();
function openPendingItem(){if(!OPEN_ITEM||!SESS)return;const id=OPEN_ITEM;OPEN_ITEM='';if(id.startsWith('lost:')){if(window.openLostPush)openLostPush(id.slice(5));else if(byId(id.slice(5))){R.stack=[];R.name='home';R.arg=null;nav('item',id.slice(5))}return}if(id.startsWith('chat:')){R.stack=[];R.name='home';R.arg=null;nav('chat',id.slice(5));window.loadInbox&&loadInbox();return}if(id==='check'){R.stack=[];R.name='home';R.arg=null;R.ctx='check';nav('check');return}if(byId(id)){R.stack=[];R.name='home';R.arg=null;nav('item',id)}}
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{const d=e.data||{};if(d.type==='open-item'&&d.item){OPEN_ITEM=d.item;openPendingItem()}if(d.type==='refresh'){cloudRefresh(true);if(d.act==='skip')toast('วันนี้ไม่เตือนแล้ว');if(d.act==='snooze')toast('อีก 10 นาทีลูปเตือนใหม่')}})}catch(e){}
S_.iosguide=()=>`<div class="abody rise"><h1 class="ttl">เปิดแจ้งเตือนบน iPhone</h1><p class="mut">ทำครั้งเดียว แล้วน้องลูปจะเตือนได้แม้ปิดแอป</p>${mrow('wave','ทำตามนี้ทีละขั้นนะ')}
<ol class="steps"><li>เปิดเว็บนี้ด้วย <b>Safari</b> (ต้องเป็น iOS 16.4 ขึ้นไป)</li><li>กดปุ่ม <b>แชร์</b> <span class="shr" aria-hidden="true">⬆︎</span> ที่แถบล่าง</li><li>เลื่อนลงแล้วกด <b>เพิ่มไปยังหน้าจอโฮม</b></li><li>กด <b>เพิ่ม</b> มุมขวาบน</li><li>เปิด <b>Looply Tap</b> จากไอคอนบนหน้าจอโฮม แล้วเข้าสู่ระบบ</li><li>ไปที่ <b>บัญชีและการตั้งค่า</b> แล้วกด <b>เปิด</b> ที่การแจ้งเตือน และกด <b>อนุญาต</b></li></ol></div><div class="afoot"><button class="btn" data-act="legalback">เข้าใจแล้ว</button></div>`;
/* ---- sign-up draft: survives a trip to the terms/privacy pages (passwords stay in memory only) ---- */
const SD_KEY='looply_signup_draft',SD_IDS=['snick','sname','sem'];let SD_MEM=null;
function draftHas(){try{return !!sessionStorage.getItem(SD_KEY)}catch(e){return false}}
function draftClear(){SD_MEM=null;try{sessionStorage.removeItem(SD_KEY)}catch(e){}}
function draftSave(){if(!$('#snick'))return;const d={};SD_IDS.forEach(id=>{const e=$('#'+id);if(e)d[id]=e.value});['sterms','smkt'].forEach(id=>{const e=$('#'+id);if(e)d[id]=e.checked});
  SD_MEM=Object.assign({},d,{spw:($('#spw')||{}).value||'',spw2:($('#spw2')||{}).value||''});
  try{if(SD_IDS.some(id=>d[id])||d.sterms)sessionStorage.setItem(SD_KEY,JSON.stringify(d));else sessionStorage.removeItem(SD_KEY)}catch(e){}}
function pwRules(pw){return {len:pw.length>=8,abc:/[A-Za-z]/.test(pw),num:/[0-9]/.test(pw)}}
function pwHints(){const pw=($('#spw')||{}).value||'',pw2=($('#spw2')||{}).value||'',r=pwRules(pw);
  document.querySelectorAll('#pwrules li').forEach(li=>li.classList.toggle('ok',!!r[li.dataset.r]));
  const m=$('#pwmatch');if(m){m.className='pwmatch'+(pw2?(pw===pw2?' ok':' no'):'');m.textContent=!pw2?'':pw===pw2?'รหัสผ่านตรงกันแล้ว':'ยังไม่ตรงกับช่องรหัสผ่าน กดรูปตาเพื่อดูว่าผิดตัวไหน'}}
function signupInit(){let d=SD_MEM;if(!d){try{d=JSON.parse(sessionStorage.getItem(SD_KEY)||'null')}catch(e){d=null}}
  if(d){Object.keys(d).forEach(id=>{const e=$('#'+id);if(!e)return;if(e.type==='checkbox')e.checked=!!d[id];else e.value=d[id]||''})}
  const card=document.querySelector('#scr .card');if(card){card.addEventListener('input',()=>{draftSave();pwHints()});card.addEventListener('change',draftSave)}
  pwHints()}
/* terms / privacy shown inside the app, so going back keeps the sign-up form */
window.addEventListener('popstate',()=>{if(R.name==='legal')back()});
const LEGAL_T={privacy:'นโยบายความเป็นส่วนตัว',terms:'ข้อกำหนดการใช้งาน'},LEGAL_C={};
S_.legal=k=>`<div class="abody rise legal"><h1 class="ttl">${LEGAL_T[k]||''}</h1><div id="lgbody"><p class="mut" role="status">กำลังโหลด…</p></div></div><div class="afoot"><button class="btn" data-act="legalback">${R.stack.some(s=>s.name==='signup')?'กลับไปหน้าสมัครสมาชิก':'กลับ'}</button></div>`;
async function legalLoad(k){if(!LEGAL_T[k])return;const put=h=>{const b=$('#lgbody');if(b&&R.name==='legal'&&R.arg===k)b.innerHTML=h};
  if(LEGAL_C[k])return put(LEGAL_C[k]);
  try{const r=await fetch('/'+k+'.html');if(!r.ok)throw 0;const doc=new DOMParser().parseFromString(await r.text(),'text/html');const m=doc.querySelector('main');if(!m)throw 0;
    m.querySelectorAll('script,style,a[href="/"],h1').forEach(e=>e.remove());m.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener'});
    LEGAL_C[k]=m.innerHTML;put(LEGAL_C[k])}
  catch(e){put(`<p class="err">โหลดเนื้อหาไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือ <a href="/${k}" target="_blank" rel="noopener">เปิดในหน้าต่างใหม่</a></p>`)}}
async function loadProfile(){if(!sb||!SESS)return;try{const base='role,display_name,full_name,phone,terms_version,terms_accepted_at,marketing_opt_in';let {data,error}=await sb.from('user_profiles').select(CL.old?base:base+',nag_count,nag_gap,remind_presets,streak_count,streak_best,streak_last').eq('user_id',SESS.user.id).single();if(error&&!CL.old)({data}=await sb.from('user_profiles').select(base).eq('user_id',SESS.user.id).single());if(!data)return;window.PROF=data;
  if(data.nag_count!=null){ST.nagCount=data.nag_count;ST.nagGap=data.nag_gap||10;ST.presets=Array.isArray(data.remind_presets)?data.remind_presets:null;ST.streak=data.streak_count||0;ST.streakBest=data.streak_best||0;ST.streakLast=data.streak_last||''}ST.role=data.role||'';ST.user=(data.display_name||(data.full_name||'').split(' ')[0]||'').trim();ST.fullName=data.full_name||'';ST.phone=data.phone||'';save();if(!data.terms_version&&!['welcome','legal'].includes(R.name)){R.stack=[];R.name='welcome';R.arg=null}render();syncName()}catch(e){}}
function authReady(to){if(AUTH_READY)return;AUTH_READY=true;if(to==='login'&&draftHas())to='signup';R.stack=[];R.name=to;R.arg=null;render()}
S_.boot=()=>`<div class="abody rise" style="display:grid;place-items:center;min-height:60vh"><p class="mut" role="status">กำลังโหลด…</p></div>`;
function profileRows(){const ed=SESS&&sb?`<button class="btn ghost" style="min-height:44px;font-size:16px;padding:0 14px" data-act="editprof" aria-label="แก้ไขข้อมูลส่วนตัว">แก้ไข</button>`:'';const r=(k,v,b)=>`<div class="setrow"><div><b>${k}</b><span style="word-break:break-all">${esc(v||'—')}</span></div>${b||''}</div>`;return r('ชื่อที่ให้ลูปเรียก',ST.user,ed)+r('ชื่อ-นามสกุล',ST.fullName,ed)+r('เบอร์มือถือ',ST.phone,ed)}
S_.profile=()=>`<div class="abody rise"><h1 class="ttl">แก้ไขข้อมูลส่วนตัว</h1><p class="mut">น้องลูปจะเรียกคุณตามชื่อนี้</p><div style="height:12px"></div>
<div class="card">
<label class="lab" for="pnick" style="margin-top:0">ชื่อที่ให้น้องลูปเรียก</label><input class="inp" id="pnick" maxlength="16" autocomplete="nickname" value="${esc(ST.user||'')}">
<div style="display:flex;align-items:center;gap:10px;margin-top:8px"><button class="btn ghost" type="button" style="min-height:44px;font-size:16px;padding:0 14px;width:auto" data-act="namepv">ฟังเสียงชื่อ</button><span class="mut" id="pnmsg" role="status" style="font-size:13px">พิมพ์ชื่อเล่นเป็นภาษาไทย น้องลูปจะเรียกชื่อได้</span></div>
<label class="lab" for="pname">ชื่อ-นามสกุล</label><input class="inp" id="pname" maxlength="120" autocomplete="name" value="${esc(ST.fullName||'')}">
<label class="lab" for="pphone">เบอร์มือถือ <span class="mut" style="font-weight:400">(ไม่บังคับ)</span></label><input class="inp" id="pphone" type="tel" inputmode="tel" maxlength="12" autocomplete="tel-national" placeholder="08xxxxxxxx" value="${esc(ST.phone||'')}">
<p class="mut" style="font-size:13px;margin:6px 2px 0">ไม่ต้องใส่ก็ได้ ถ้าใส่ไว้จะเติมให้เองตอนคุณเลือกให้คนเจอของโทรหา และไม่แสดงให้ใครเห็นถ้าคุณไม่เปิดเอง</p>
<p class="err" id="perr" role="alert"></p></div></div>
<div class="afoot"><button class="btn" data-act="saveprof">บันทึก</button><button class="lnk" data-act="backk" style="margin-top:8px;width:100%">ยกเลิก</button></div>`;
async function namePreview(){const i=$('#pnick'),m=$('#pnmsg');if(!i||!m)return;const raw=i.value.trim();
  if(!raw){m.textContent='ใส่ชื่อเล่นก่อนนะ';return}
  if(!nameNorm(raw)){m.textContent='ชื่อภาษาอังกฤษ น้องลูปจะทักแบบไม่เอ่ยชื่อนะ';voice('ยินดีต้อนรับนะ!');return}
  if(ST.voice===false){m.textContent='เปิด "เสียงน้องลูป" ในหน้าตั้งค่าก่อนนะ';return}
  m.textContent='กำลังเตรียมเสียง…';const u=await nameClip(raw,true);if(i.value.trim()!==raw)return;
  if(!u){m.textContent='ยังไม่มีเสียงชื่อนี้ น้องลูปจะทักแบบไม่เอ่ยชื่อไปก่อนนะ';voice('ยินดีต้อนรับนะ!');return}
  m.textContent='น้องลูปจะเรียกแบบนี้';voiceName('ยินดีต้อนรับนะ!',null,u)}
async function saveProfile(){
  const v=id=>(($('#'+id)||{}).value||'').trim(),er=$('#perr');if(!er)return;er.textContent='';
  const nick=v('pnick'),name=v('pname'),phone=v('pphone').replace(/[^0-9]/g,'');
  const bad=(id,m)=>{er.textContent=m;const e=$('#'+id);e&&e.focus();pose('oh',1300);shake()};
  if(!sb||!SESS)return bad('pnick','ยังเชื่อมต่อบัญชีไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง');
  if(!nick)return bad('pnick','ใส่ชื่อที่ให้น้องลูปเรียกก่อนนะ');
  if(name.length<2||!/\s/.test(name))return bad('pname','ใส่ทั้งชื่อและนามสกุล');
  if(phone&&!/^0[0-9]{8,9}$/.test(phone))return bad('pphone','เบอร์มือถือต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก หรือเว้นว่างไว้');
  const btn=document.querySelector('#scr .afoot .btn');btn&&btn.setAttribute('aria-disabled','true');
  try{
    const {error}=await sb.from('user_profiles').update({display_name:nick,full_name:name,phone:phone||null}).eq('user_id',SESS.user.id);
    if(error)throw error;
    ST.user=nick;ST.fullName=name;ST.phone=phone;save();back();toast('บันทึกข้อมูลแล้ว');cheer();syncName().then(()=>{if(ST.user===nick)sayName('เรียบร้อย '+nick+'!')})
  }catch(e){bad('pnick','บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง')}
  finally{btn&&btn.setAttribute('aria-disabled','false')}}
S_.signup=()=>`<div class="abody rise"><h1 class="ttl">สมัครสมาชิก</h1><p class="mut">กดปุ่มเดียวด้วย Google หรือ LINE หรือสมัครด้วยอีเมลก็ได้</p>${mrow('joy','ยินดีต้อนรับนะ!')}
${ssoBlock('สมัครด้วย')}
<div class="card">
<label class="lab" for="snick" style="margin-top:0">ชื่อที่ให้น้องลูปเรียก</label><input class="inp" id="snick" maxlength="16" autocomplete="nickname" placeholder="เช่น พี">
<label class="lab" for="sname">ชื่อ-นามสกุล</label><input class="inp" id="sname" maxlength="120" autocomplete="name" placeholder="ชื่อ นามสกุล">
<label class="lab" for="sem">อีเมล</label><input class="inp" id="sem" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com">
<label class="lab" for="spw">รหัสผ่าน</label><div class="pwf"><input class="inp" id="spw" type="password" autocomplete="new-password" placeholder="อย่างน้อย 8 ตัว" aria-describedby="pwrules"><button type="button" class="pweye" data-act="pweye" data-for="spw" aria-label="แสดงรหัสผ่าน" aria-pressed="false">${ic('eye')}</button></div><ul class="pwrules" id="pwrules" aria-live="polite"><li data-r="len">อย่างน้อย 8 ตัว</li><li data-r="abc">มีตัวอักษรภาษาอังกฤษอย่างน้อย 1 ตัว</li><li data-r="num">มีตัวเลข (0–9) อย่างน้อย 1 ตัว</li></ul><p class="pwnote">ใช้พิมพ์เล็กหรือพิมพ์ใหญ่ก็ได้ ไม่บังคับ และใส่สัญลักษณ์ เช่น ! @ # ได้</p>
<label class="lab" for="spw2">ยืนยันรหัสผ่าน</label><div class="pwf"><input class="inp" id="spw2" type="password" autocomplete="new-password" placeholder="พิมพ์รหัสผ่านอีกครั้ง" aria-describedby="pwmatch"><button type="button" class="pweye" data-act="pweye" data-for="spw2" aria-label="แสดงรหัสผ่าน" aria-pressed="false">${ic('eye')}</button></div><p class="pwmatch" id="pwmatch" aria-live="polite"></p>
<label class="consent"><input type="checkbox" id="sterms"> <span>ฉันยอมรับ <a href="/terms" data-legal="terms">ข้อกำหนดการใช้งาน</a> และ <a href="/privacy" data-legal="privacy">นโยบายความเป็นส่วนตัว</a></span></label>
<label class="consent"><input type="checkbox" id="smkt"> <span>รับข่าวสารและโปรโมชันจาก Looply (ไม่บังคับ)</span></label>
<p class="err" id="serr" role="alert"></p></div></div>
<div class="afoot"><button class="btn" data-act="signup">สมัครสมาชิก</button><button class="lnk" data-act="gologin" style="margin-top:8px;width:100%">มีบัญชีแล้ว? เข้าสู่ระบบ</button></div>`;
/* ---- one-tap sign-in: Google (Supabase built-in) and LINE (Supabase custom provider "custom:line").
   The first time someone comes in this way they land on the "welcome" screen to give consent (terms/privacy) before using the app. ---- */
const SSO={google:{name:'Google',id:'google'},line:{name:'LINE',id:'custom:line'}};let SSO_CFG=null;
const SSO_IC={google:`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"/></svg>`,
  line:`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#06C755"/><path fill="#fff" d="M12 5.2c-4.3 0-7.8 2.8-7.8 6.3 0 3.1 2.8 5.7 6.5 6.2.3.1.6.2.7.4.1.2.1.5 0 .7l-.1.7c0 .2-.2.8.7.4.9-.4 4.8-2.8 6.5-4.9 1.2-1.3 1.7-2.6 1.7-3.5 0-3.5-3.5-6.3-8.2-6.3zM8.9 13.6H7.3a.4.4 0 0 1-.4-.4V10a.4.4 0 1 1 .8 0v2.8h1.2a.4.4 0 1 1 0 .8zm1.6-.4a.4.4 0 1 1-.8 0V10a.4.4 0 1 1 .8 0v3.2zm3.8 0a.4.4 0 0 1-.7.2l-1.6-2.2v2a.4.4 0 1 1-.8 0V10a.4.4 0 0 1 .7-.2l1.6 2.2v-2a.4.4 0 1 1 .8 0v3.2zm2.6-2a.4.4 0 1 1 0 .8h-1.2v.8h1.2a.4.4 0 1 1 0 .8h-1.6a.4.4 0 0 1-.4-.4V10c0-.2.2-.4.4-.4h1.6a.4.4 0 1 1 0 .8h-1.2v.8h1.2z"/></svg>`};
function ssoBlock(verb){if(CL.state==='off'||CL.state==='blocked')return '';
  return `<div class="sso">${Object.keys(SSO).map(k=>`<button type="button" class="btn ghost ssob" data-act="sso" data-p="${k}">${SSO_IC[k]}<span>${verb} ${SSO[k].name}</span></button>`).join('')}<p class="err" id="ssoerr" role="alert"></p></div><div class="ordiv" role="separator"><span>หรือใช้อีเมล</span></div>`}
async function ssoCfg(){if(SSO_CFG)return SSO_CFG;try{const r=await fetch(SB_URL+'/auth/v1/settings',{headers:{apikey:SB_KEY}});SSO_CFG=r.ok?((await r.json()).external||{}):{}}catch(e){SSO_CFG={}}return SSO_CFG}
async function ssoGo(k,btn){const p=SSO[k],er=$('#ssoerr');if(!p||!sb){if(er)er.textContent='ยังเชื่อมต่อบัญชีไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง';return}if(er)er.textContent='';
  btn&&btn.setAttribute('aria-disabled','true');
  try{const cfg=await ssoCfg();
    // the server lists the built-in providers it has switched on; a custom provider may not be listed, so only a clear "off" stops us
    if(cfg[p.id]===false){if(er)er.textContent='การเข้าด้วย '+p.name+' ยังไม่เปิดใช้ ใช้อีเมลไปก่อนนะ';return}
    if(R.name==='signup')draftSave();
    const ho=hoNew();
    const {error}=await sb.auth.signInWithOAuth({provider:p.id,options:{redirectTo:location.origin+'/auth/'+ho}});
    if(error)throw error;
    HO_T=setTimeout(hoPoll,3000)} // iPhone: the page may stay open under the sign-in sheet
  catch(e){if(er)er.textContent=/provider|not enabled|unsupported/i.test(String(e&&e.message))?'การเข้าด้วย '+p.name+' ยังไม่เปิดใช้ ใช้อีเมลไปก่อนนะ':authMsg(e)}
  finally{btn&&btn.setAttribute('aria-disabled','false')}}
// coming back from Google/LINE with an error (user pressed cancel, provider off, ...)
const SSO_ERR=(()=>{try{const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1)),e=q.get('error')||h.get('error');if(!e)return '';
  const d=(q.get('error_description')||h.get('error_description')||'').replace(/\+/g,' ');history.replaceState(null,'',location.pathname);
  return /access_denied|cancel/i.test(e+d)?'ยกเลิกการเข้าสู่ระบบแล้ว':/provider|not enabled/i.test(d)?'วิธีเข้าสู่ระบบนี้ยังไม่เปิดใช้ ใช้อีเมลไปก่อนนะ':'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง'}catch(e){return ''}})();
if(SSO_ERR)setTimeout(()=>toast(SSO_ERR),1200);
/* The app on the iPhone home screen keeps its own storage, apart from Safari. LINE sends people back to Safari after
   its app signs them in, so the page there parks the sign-in under the one-time key and the home-screen app takes it
   (supabase/migrations/20261216090000_auth_handoff.sql). When the sign-in comes back to the same app, nothing is parked. */
function hoNew(){const b=new Uint8Array(32);crypto.getRandomValues(b);const k=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{localStorage.setItem(HO_KEY,k+'|'+Date.now())}catch(e){}return k}
function hoMine(){try{const v=(localStorage.getItem(HO_KEY)||'').split('|');if(v[0]&&Date.now()-(+v[1]||0)<6e5)return v[0];if(v[0])localStorage.removeItem(HO_KEY)}catch(e){}return ''}
function hoClear(){try{localStorage.removeItem(HO_KEY)}catch(e){}}
async function hoArrive(){if(!HO_IN)return false;
  if(hoMine()===HO_IN){hoClear();return false}            // came back to the same app: carry on
  if(!SESS)return false;
  try{const {error}=await sb.rpc('handoff_put',{p_id:HO_IN,p_token:SESS.refresh_token});if(error)throw error}catch(e){return false} // not set up: just use this browser
  // leave the session to the home-screen app: stop this page from refreshing (that would spend the token) and forget it here
  try{sb.auth.stopAutoRefresh&&sb.auth.stopAutoRefresh()}catch(e){}
  try{localStorage.removeItem('looply.sb')}catch(e){}
  SESS=null;authReady('handoff');return true}
let HO_BUSY=false,HO_T=0;
async function hoTake(k){if(HO_BUSY||!sb)return false;HO_BUSY=true;
  try{const {data:tok,error}=await sb.rpc('handoff_take',{p_id:k});if(error||!tok)return false;
    const r=await sb.auth.refreshSession({refresh_token:tok});if(r.error||!r.data||!r.data.session)return false;
    SESS=r.data.session;hoClear();try{sb.auth.startAutoRefresh&&sb.auth.startAutoRefresh()}catch(e){}
    await cloudPull();R.stack=[];R.name='home';R.arg=null;render();toast('เข้าสู่ระบบแล้ว');if(PENDING_TAG())handleTagLink();else{openPendingItem();thTake()};return true}
  catch(e){return false}finally{HO_BUSY=false}}
// the home-screen app waits for its parked sign-in while it is on the sign-in screens
function hoPoll(){clearTimeout(HO_T);const k=hoMine();if(!k||SESS||!sb)return;
  if(document.visibilityState==='visible'&&['login','signup'].includes(R.name))hoTake(k).then(ok=>{if(!ok)HO_T=setTimeout(hoPoll,2500)});else HO_T=setTimeout(hoPoll,2500)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){hoPoll();thTake()}});
S_.handoff=()=>`<div class="abody rise"><h1 class="ttl">เข้าสู่ระบบสำเร็จ</h1><p class="mut">กลับไปเปิดแอป <b>Looply Tap</b> จากหน้าจอโฮมได้เลย แอปจะเข้าสู่ระบบให้เองภายในไม่กี่วินาที</p>${mrow('joy','กลับไปหาลูปที่แอปนะ!')}
<p class="mut fsm" style="margin-top:12px">ถ้าไม่ได้ติดตั้งแอปไว้ หรืออยากใช้ในเบราว์เซอร์นี้ กดปุ่มด้านล่าง</p></div>
<div class="afoot"><button class="btn ghost" data-act="hohere">ใช้งานในเบราว์เซอร์นี้แทน</button></div>`;
/* Tag hand-off (iPhone): a tag tap opens /t/<tag> in Safari, not in the app on the home screen. For a new tag the Safari
   page parks the tag number on the server (supabase/migrations/20261216130000_tag_handoff.sql); the home-screen app takes
   it when it opens and asks to register it. Signed in on Safari: only that account can take it. Signed out: only a phone
   with the same network address and device details (kept as a hash, 10 minutes). The activation code is still needed. */
const TH_HERE='looply.tagHere';
function thHere(){try{return localStorage.getItem(TH_HERE)==='1'}catch(e){return false}}
function thHereSet(){try{localStorage.setItem(TH_HERE,'1')}catch(e){}}
function thDev(){const os=(navigator.userAgent.match(/OS (\d+(?:_\d+)*) like Mac/)||[])[1]||'';let tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  const w=Math.min(screen.width,screen.height),h=Math.max(screen.width,screen.height);return ['ios'+os,w+'x'+h+'@'+(devicePixelRatio||1),tz,navigator.language||''].join('|')}
async function thPut(tc){if(!sb)return false;try{const {data,error}=await sb.rpc('tag_handoff_put',{p_tag_code:tc,p_dev:thDev()});return !error&&data==='ok'}catch(e){return false}}
let TH_BUSY=false;
async function thTake(){if(!IS_IOS||!IS_STANDALONE||!sb||!SESS||TH_BUSY||document.visibilityState!=='visible')return;TH_BUSY=true;
  try{const {data:tc,error}=await sb.rpc('tag_handoff_take',{p_dev:thDev()});if(error||!tc||typeof tc!=='string')return;
    const waiting=$('#vOnb').classList.contains('show')&&S.step===1; // already on "tap your first tag": no need to ask
    if(!waiting&&!await confirmBox('เจอ TAP ใหม่!','คุณเพิ่งแตะ TAP #'+tc+' ลงทะเบียนเลยไหม? ต้องใช้เลขเปิดใช้งานในซองด้วยนะ','ลงทะเบียนเลย','ไว้ทีหลัง','go'))return;
    setPendingTag(tc);await handleTagLink()}
  catch(e){}finally{TH_BUSY=false}}
S_.taghand=tc=>`<div class="abody rise"><h1 class="ttl">เจอ TAP ใหม่แล้ว!</h1><p class="mut">TAP #${esc(tc||'')} ถูกส่งไปที่แอปแล้ว กลับไปเปิดแอป <b>Looply Tap</b> จากหน้าจอโฮม แอปจะถามให้ลงทะเบียนต่อเอง (ภายใน 10 นาที)</p>${mrow('joy','กลับไปหาลูปที่แอปนะ!')}
<p class="mut fsm" style="margin-top:12px">ถ้าไม่ได้ติดตั้งแอปไว้ หรืออยากใช้ในเบราว์เซอร์นี้ กดปุ่มด้านล่าง</p></div>
<div class="afoot"><button class="btn ghost" data-act="thhere">ใช้งานในเบราว์เซอร์นี้แทน</button></div>`;
/* first sign-in with Google/LINE (or any account that never accepted the terms): consent before using the app */
const W={nick:null,terms:false,mkt:false};
function ssoMeta(){const u=SESS&&SESS.user||{},m=u.user_metadata||{};return {name:(m.full_name||m.name||m.display_name||'').trim(),pic:m.avatar_url||m.picture||''}}
S_.welcome=()=>{const p=window.PROF||{},m=ssoMeta(),em=SESS&&SESS.user&&SESS.user.email||'';
  return `<div class="abody rise"><h1 class="ttl">ยินดีต้อนรับสู่ Looply Tap</h1><p class="mut">${em?'เข้าสู่ระบบเป็น <b>'+esc(em)+'</b>':'เกือบเสร็จแล้ว'} อีกขั้นเดียวก็เริ่มใช้ได้เลย</p>${mrow('joy','เรียกเธอว่าอะไรดีนะ?')}
<div class="card">
<label class="lab" for="wnick" style="margin-top:0">ชื่อที่ให้น้องลูปเรียก</label><input class="inp" id="wnick" maxlength="16" autocomplete="nickname" placeholder="เช่น พี" value="${esc(W.nick!=null?W.nick:(p.display_name||m.name.split(' ')[0]||'').slice(0,16))}">
<p class="mut" style="font-size:13px;margin:6px 2px 0">พิมพ์ชื่อเล่นเป็นภาษาไทย น้องลูปจะเรียกชื่อคุณได้</p>
<label class="consent"><input type="checkbox" id="wterms"${W.terms?' checked':''}> <span>ฉันยอมรับ <a href="/terms" data-legal="terms">ข้อกำหนดการใช้งาน</a> และ <a href="/privacy" data-legal="privacy">นโยบายความเป็นส่วนตัว</a></span></label>
<label class="consent"><input type="checkbox" id="wmkt"${W.mkt?' checked':''}> <span>รับข่าวสารและโปรโมชันจาก Looply (ไม่บังคับ)</span></label>
<p class="err" id="werr" role="alert"></p></div></div>
<div class="afoot"><button class="btn" data-act="welcome">เริ่มใช้งาน</button><button class="lnk" data-act="welcomeout" style="margin-top:8px;width:100%">ไม่ใช่ตอนนี้ ออกจากระบบ</button></div>`};
function welcomeInit(){const c=document.querySelector('#scr .card');if(!c)return;const keep=()=>{W.nick=($('#wnick')||{}).value;W.terms=!!($('#wterms')||{}).checked;W.mkt=!!($('#wmkt')||{}).checked};c.addEventListener('input',keep);c.addEventListener('change',keep)}
async function doWelcome(){const er=$('#werr');if(!er)return;er.textContent='';
  const nick=(($('#wnick')||{}).value||'').trim(),bad=(id,m)=>{er.textContent=m;const e=$('#'+id);e&&e.focus();pose('oh',1300);shake()};
  if(!sb||!SESS)return bad('wnick','ยังเชื่อมต่อบัญชีไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง');
  if(!nick)return bad('wnick','ใส่ชื่อที่ให้น้องลูปเรียกก่อนนะ');
  if(!$('#wterms').checked)return bad('wterms','ต้องยอมรับข้อกำหนดและนโยบายความเป็นส่วนตัวก่อนใช้งาน');
  const mkt=$('#wmkt').checked,btn=document.querySelector('#scr .afoot .btn');btn&&btn.setAttribute('aria-disabled','true');
  try{const p=window.PROF||{},m=ssoMeta(),up={display_name:nick};
    if(!p.full_name&&m.name.length>=2)up.full_name=m.name.slice(0,120);
    let r=await sb.from('user_profiles').update(up).eq('user_id',SESS.user.id);if(r.error)throw r.error;
    r=await sb.rpc('accept_terms',{p_version:TERMS_VERSION});if(r.error)throw r.error;
    if(mkt){try{await sb.rpc('set_marketing',{p_on:true})}catch(e){}}
    window.PROF=Object.assign({},p,up,{terms_version:TERMS_VERSION,terms_accepted_at:new Date().toISOString(),marketing_opt_in:mkt||!!p.marketing_opt_in});
    ST.user=nick;if(up.full_name)ST.fullName=up.full_name;save();W.nick=null;W.terms=W.mkt=false;
    R.stack=[];R.name='home';R.arg=null;render();cheer();syncName().then(()=>{if(ST.user===nick)sayName('ยินดีต้อนรับ '+nick+'!')});
    if(PENDING_TAG())handleTagLink();else{openPendingItem();thTake()}}
  catch(e){er.textContent='บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'}
  finally{btn&&btn.setAttribute('aria-disabled','false')}}
async function welcomeOut(){try{await sb.auth.signOut()}catch(e){}SESS=null;window.PROF=null;ST=seed();_h.clear();save();R.stack=[];nav('login',null,{replace:true})}
async function doSignup(){
  const v=id=>(($('#'+id)||{}).value||'').trim(),er=$('#serr');if(!er)return;er.style.color='';er.textContent='';
  const nick=v('snick'),name=v('sname'),em=v('sem'),pw=($('#spw')||{}).value||'',pw2=($('#spw2')||{}).value||'';
  const bad=(id,m)=>{er.textContent=m;const e=$('#'+id);e&&e.focus();pose('oh',1300);shake();return};
  if(!sb)return bad('sem',CL.state==='blocked'?'หน้านี้เชื่อมต่อฐานข้อมูลไม่ได้':'ยังเชื่อมต่อบัญชีไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง');
  if(!nick)return bad('snick','ใส่ชื่อที่ให้น้องลูปเรียกก่อนนะ');
  if(name.length<2||!/\s/.test(name))return bad('sname','ใส่ทั้งชื่อและนามสกุล');
  if(!/^\S+@\S+\.\S+$/.test(em))return bad('sem','กรอกอีเมลให้ถูกต้อง');
  const pr=pwRules(pw);if(!pr.len)return bad('spw','รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');if(!pr.abc||!pr.num)return bad('spw','รหัสผ่านต้องมีทั้งตัวอักษรภาษาอังกฤษและตัวเลข');
  if(pw!==pw2)return bad('spw2','รหัสผ่านสองช่องไม่ตรงกัน');
  if(!$('#sterms').checked)return bad('sterms','ต้องยอมรับข้อกำหนดและนโยบายความเป็นส่วนตัวก่อนสมัคร');
  const btn=document.querySelector('#scr .afoot .btn');btn&&btn.setAttribute('aria-disabled','true');
  try{
    const res=await sb.auth.signUp({email:em,password:pw,options:{emailRedirectTo:location.origin+'/',data:{display_name:nick,full_name:name,terms_version:TERMS_VERSION,marketing_opt_in:$('#smkt').checked}}});
    if(res.error)throw res.error;
    draftClear();
    
    if(!res.data.session){er.style.color='#127A47';er.textContent='ส่งลิงก์ยืนยันไปที่ '+em+' แล้ว กดลิงก์ในอีเมล แล้วกลับมาเข้าสู่ระบบนะ';cheer('เช็กอีเมลได้เลย!');return}
    SESS=res.data.session;
    for(const it of ST.items.filter(i=>!i.cloud&&i.tagId)){try{await cloudCreate(it)}catch(e){}}
    await cloudPull();R.stack=[];R.name='home';R.arg=null;render();toast('สมัครสมาชิกเรียบร้อย');if(PENDING_TAG())handleTagLink();else{openPendingItem();thTake()}
  }catch(e){er.textContent=authMsg(e)}
  finally{btn&&btn.setAttribute('aria-disabled','false')}}
