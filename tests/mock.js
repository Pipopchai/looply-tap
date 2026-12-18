// tests skip the first-use tutorial unless they ask for it (window.__TUT before this script)
if(!window.__TUT)try{localStorage.setItem("looply.tut","1")}catch(e){}
window.__DB={tags:[],items:[],codes:{'AAAA-1111':null,'BBBB-2222':null,'CCCC-3333':'u2','PPPP-3333':null},tagCodes:{'AB23CD45':'AAAA-1111','ZX98WV76':'CCCC-3333','PK3AAAAA':'PPPP-3333','PK3BBBBB':'PPPP-3333','PK3CCCCC':'PPPP-3333'},fails:0,push_subs:[],user_profiles:[{user_id:'u1',role:'admin',display_name:'มายด์',full_name:'มายด์ ทดสอบ',phone:'0812345678',terms_version:window.__TERMS===undefined?'2026-12-16':window.__TERMS,terms_accepted_at:'2026-12-15T00:00:00Z',marketing_opt_in:false}]};window.__signups=[];window.__log=[];
let sess=window.__SSO||null;window.__oauth=[];const uid='u1';let n=0;
function qb(t){const st={t,op:'select',row:null,flt:[],single:false};
 const run=()=>{const T=__DB[st.t];let r={data:null,error:null};
  if(st.op==='insert'){if(st.t==='tags'&&T.find(x=>x.tag_uid===st.row.tag_uid)){r.error={code:'23505',message:'duplicate'};return r}const row={id:'id'+(++n),owner_id:uid,created_at:Date.now(),...st.row};T.push(row);r.data=st.single?row:[row]}
  else if(st.op==='upsert'){const i=T.findIndex(x=>x.endpoint===st.row.endpoint);if(i>=0)Object.assign(T[i],st.row);else T.push({id:'id'+(++n),...st.row});r.data=[st.row]}
  else if(st.op==='update'){const m=T.filter(x=>st.flt.every(f=>x[f[0]]===f[1]));m.forEach(x=>Object.assign(x,st.row));r.data=m}
  else if(st.op==='delete'){__DB[st.t]=T.filter(x=>!st.flt.every(f=>x[f[0]]===f[1]));r.data=[]}
  else{let d=T.slice();if(st.t==='items')d=d.map(i=>({...i,tags:__DB.tags.find(g=>g.id===i.tag_id)||null}));r.data=d.reverse();if(st.ms)r.data=r.data.filter(x=>st.flt.every(f=>String(x[f[0]])===String(f[1])));if(st.single)r.data=r.data[0]||null}
  __log.push([st.op,st.t]);return r};
 const b={select(){if(st.op==='select')st.op='select';return b},insert(r){st.op='insert';st.row=r;return b},update(r){st.op='update';st.row=r;return b},upsert(r){st.op='upsert';st.row=r;return b},delete(){st.op='delete';return b},eq(k,v){st.flt.push([k,v]);return b},order(){return b},single(){st.single=true;return b},maybeSingle(){st.single=true;st.ms=true;return b},
  then(res,rej){return Promise.resolve(run()).then(res,rej)}};return b}
window.supabase={createClient:()=>({functions:{invoke:async(f,o)=>{(window.__fn=window.__fn||[]).push([f,o&&o.body]);return window.__fnUrl?{data:{url:window.__fnUrl},error:null}:{data:null,error:{message:'mock'}}}},auth:{getSession:async()=>({data:{session:sess}}),onAuthStateChange(){},
 signInWithPassword:async({email,password})=>{if(password==='wrongpass')return{data:{},error:{message:'Invalid login credentials'}};sess={user:{id:uid,email}};return{data:{session:sess},error:null}},
 refreshSession:async({refresh_token})=>{(window.__refresh=window.__refresh||[]).push(refresh_token);sess={user:{id:uid,email:'som@gmail.com',app_metadata:{provider:'custom:line',providers:['custom:line']},user_metadata:{name:'สมชาย'}},refresh_token:'rt2'};return{data:{session:sess},error:null}},stopAutoRefresh(){window.__stopped=1},startAutoRefresh(){},
 signInWithOAuth:async(a)=>{__oauth.push(a);return{data:{url:'about:blank'},error:null}},
 signUp:async(a)=>{__signups.push(a);return{data:{session:null},error:null}},signOut:async()=>{sess=null}},from:t=>qb(t),storage:{from:bk=>({upload:async(path)=>{(window.__up=window.__up||[]).push([bk,path]);return{data:{path},error:null}},getPublicUrl:path=>({data:{publicUrl:'https://x.test/'+bk+'/'+path}}),remove:async(ps)=>{(window.__rm=window.__rm||[]).push(...ps);return{data:[],error:null}}})},
 rpc:async(fn,a)=>{a=a||{};
  if(fn==='handoff_put'){if(!sess)return{data:null,error:{message:'not signed in'}};(__DB.ho=__DB.ho||{})[a.p_id]=a.p_token;return{data:null,error:null}}
  // same rules as public.tag_handoff_put/take (supabase/migrations/20261216130000_tag_handoff.sql); the mock's "network address" is fixed
  if(fn==='tag_handoff_put'){const tc=String(a.p_tag_code||'').toUpperCase();if(!__DB.tagCodes[tc])return{data:'unknown',error:null};const own=__DB.codes[__DB.tagCodes[tc]];
    if((own&&sess&&own!==uid)||(__DB.fitems&&__DB.fitems[tc])||__DB.items.some(i=>{const g=__DB.tags.find(x=>x.id===i.tag_id);return g&&g.tag_code===tc}))return{data:'taken',error:null};
    __DB.th={tc,uid:sess?uid:null,dev:a.p_dev};return{data:'ok',error:null}}
  if(fn==='tag_handoff_take'){if(!sess)return{data:null,error:{message:'not signed in'}};const h=__DB.th;(window.__thTakes=window.__thTakes||[]).push(a.p_dev);
    if(!h||!(h.uid===uid||h.dev===a.p_dev))return{data:null,error:null};__DB.th=null;const own=__DB.codes[__DB.tagCodes[h.tc]];return{data:own&&own!==uid?null:h.tc,error:null}}
  if(fn==='handoff_take'){const H=__DB.ho||{},t=H[a.p_id]||null;delete H[a.p_id];return{data:t,error:null}}
const c=String(a.p_code||'').toUpperCase().trim();
  // same rules as public.activate_tap (supabase/migrations/20261214090000_tap_packs.sql)
  const act=(claim)=>{const tc=String(a.p_tag_code||'').toUpperCase()||null;const D=__DB;const reg=t=>D.tags.some(g=>g.tag_code===t);
    const put=(t)=>{if(!claim)return{status:'ok',tag_id:null};const row={id:'id'+(++n),owner_id:uid,tag_uid:t||c,kind:'code',tag_code:t};D.tags.push(row);return{status:'ok',tag_id:row.id}};
    const fail=st=>{D.fails++;return{status:st,tag_id:null}};
    if(tc&&D.tagCodes[tc]&&D.codes[D.tagCodes[tc]]===uid&&(!c||c===D.tagCodes[tc]))return reg(tc)?{status:'used',tag_id:null}:put(tc);
    if(!c)return{status:'need_code',tag_id:null};
    if(D.fails>=5)return{status:'too_many',tag_id:null};
    if(!(c in D.codes))return fail('invalid');
    if(D.codes[c]&&D.codes[c]!==uid)return fail('used');
    const mine=Object.keys(D.tagCodes).filter(t=>D.tagCodes[t]===c);
    let t=tc;if(tc){if(D.tagCodes[tc]!==c)return fail('mismatch')}else if(mine.length){const left=mine.filter(x=>!reg(x));if(left.length>1)return{status:'need_tap',tag_id:null};if(!left.length)return fail('used');t=left[0]}
    else if(D.codes[c])return fail('used');
    if(t&&reg(t))return fail('used');
    if(claim)D.codes[c]=uid;return put(t)};
  if(fn==='check_tap')return{data:act(false).status,error:null};
  // finder chat: same rules as supabase/migrations/20261215150000_finder_chat.sql
  {const D=__DB;D.fth=D.fth||[];D.fitems=D.fitems||{ZX98WV76:{owner:'u2',item_id:'iz',name:'กระเป๋าสตางค์',cat:'bag',message:'ถ้าเจอช่วยทักหาหน่อยนะครับ ในนั้นมีบัตรสำคัญ ขอบคุณมาก ๆ',phone:null,lost:true}};
   const fitem=tc=>{if(D.fitems[tc])return D.fitems[tc];const g=D.tags.find(x=>x.tag_code===tc);const it=g&&D.items.find(i=>i.tag_id===g.id);return it?{owner:it.owner_id||uid,item_id:it.id,name:it.name,cat:it.category,message:it.message,phone:it.finder_phone||null,row:it}:null};
   const tc=String(a.p_tag_code||'').toUpperCase(),now=()=>new Date().toISOString(),me=sess?uid:null;
   const add=(t,from)=>{t.msgs.push({id:t.msgs.length+1,from,body:a.p_body||null,photo:a.p_photo||null,lat:a.p_lat??null,lng:a.p_lng??null,at:now()});t.last=now()};
   if(fn==='finder_view'){const it=fitem(tc);if(!it)return{data:{status:'unknown'},error:null};const t=D.fth.find(x=>x.tc===tc&&x.hash===a.p_token);
     const lost=!!(it.lost||(it.row&&it.row.lost_at));if(!lost)return{data:{status:'owned',lost:false,name:it.name,cat:it.cat,photo:it.photo||null,owner:it.ownerName||'มายด์'},error:null};
     if(it.row&&it.owner!==me)it.row.lost_seen_at=now();
     return{data:{status:'owned',name:it.name,cat:it.cat,owner:it.ownerName||'มายด์',message:it.message,phone:it.phone,lost:true,chat:t?{blocked:t.blocked,closed:!!t.closed,name:t.name,msgs:t.closed?[]:t.msgs}:null},error:null}}
   if(fn==='finder_send'){const it=fitem(tc);if(!it)return{data:'unknown',error:null};if(!(it.lost||(it.row&&it.row.lost_at)))return{data:'not_lost',error:null};if(!a.p_token||a.p_token.length<32)return{data:'bad',error:null};if(!a.p_body&&!a.p_photo&&a.p_lat==null)return{data:'bad',error:null};
     let t=D.fth.find(x=>x.tc===tc&&x.hash===a.p_token);if(t&&t.blocked)return{data:'blocked',error:null};if(t&&t.closed)return{data:'closed',error:null};
     if(!t){if(D.fth.filter(x=>x.tc===tc).length>=5)return{data:'too_many',error:null};t={id:'th'+(++n),tc,owner:it.owner,item_id:it.item_id,item_name:it.name,hash:a.p_token,name:a.p_name||null,blocked:false,closed:false,seen:0,msgs:[]};D.fth.push(t)}
     add(t,'finder');return{data:'ok',error:null}}
   const mine=D.fth.filter(x=>x.owner===me&&!x.closed);
   if(fn==='owner_inbox')return{data:mine.filter(t=>t.msgs.length).map(t=>({id:t.id,tag_code:t.tc,item_id:t.item_id,item_name:t.item_name,finder_name:t.name,last_at:t.last,unread:t.msgs.filter((m,i)=>m.from==='finder'&&i>=t.seen).length,last_body:(t.msgs[t.msgs.length-1]||{}).body||'📷 รูปภาพ',blocked:t.blocked})),error:null};
   if(fn==='owner_thread'){const t=mine.find(x=>x.id===a.p_thread);if(!t)return{data:{status:'gone'},error:null};t.seen=t.msgs.length;return{data:{status:'ok',tag_code:t.tc,item_id:t.item_id,name:t.name,blocked:t.blocked,msgs:t.msgs},error:null}}
   if(fn==='owner_send'){const t=mine.find(x=>x.id===a.p_thread);if(!t)return{data:'gone',error:null};add(t,'owner');t.seen=t.msgs.length;return{data:'ok',error:null}}
   if(fn==='owner_block'){const t=mine.find(x=>x.id===a.p_thread);if(t)t.blocked=a.p_block!==false;return{data:null,error:null}}
   if(fn==='set_lost'){const r=D.items.find(i=>i.id===a.p_item&&(i.owner_id||uid)===me);if(!r)return{data:null,error:null};r.lost_at=a.p_on?(r.lost_at||now()):null;if(!a.p_on)r.lost_seen_at=null;if(!a.p_on){const g=D.tags.find(x=>x.id===r.tag_id);D.fth.filter(x=>g&&x.tc===g.tag_code).forEach(t=>{t.closed=true;t.msgs=[]})}return{data:r.lost_at,error:null}}
   if(fn==='finder_clear'){const g=D.tags.find(x=>x.tag_code===tc);D.items.filter(i=>g&&i.tag_id===g.id).forEach(i=>{i.lost_at=null;i.lost_seen_at=null});let k=0;mine.filter(x=>x.tc===tc).forEach(t=>{t.closed=true;t.msgs=[];k++});(window.__cleared=window.__cleared||[]).push(tc);return{data:k,error:null}}}
  // PDPA rights: same rules as supabase/migrations/20261215200000_pdpa_rights.sql
  {const D=__DB,me=sess?uid:null;(window.__pd=window.__pd||[]).push(fn);
   if(fn==='accept_terms'){const p=D.user_profiles.find(x=>x.user_id===me);if(p){p.terms_version=a.p_version;p.terms_accepted_at=new Date().toISOString()}return{data:null,error:null}}
   if(fn==='set_marketing'){const p=D.user_profiles.find(x=>x.user_id===me);if(p)p.marketing_opt_in=!!a.p_on;return{data:null,error:null}}
   if(fn==='my_data_export'){if(!me)return{data:null,error:{message:'not signed in'}};return{data:{account:{id:me,email:sess.user.email},profile:D.user_profiles.find(x=>x.user_id===me)||null,items:D.items.slice(),tags:D.tags.slice()},error:null}}
   if(fn==='delete_my_account'){if(!me)return{data:null,error:{message:'not signed in'}};D.items=[];D.tags=[];D.push_subs=[];D.user_profiles=D.user_profiles.filter(x=>x.user_id!==me);window.__deleted=1;return{data:'deleted',error:null}}
   if(fn==='finder_forget'){D.fth=(D.fth||[]).filter(x=>!(x.tc===String(a.p_tag_code||'').toUpperCase()&&x.hash===a.p_token));return{data:1,error:null}}}
  // same rules as public.pack_tags (supabase/migrations/20261215120000_pack_tags.sql)
  if(fn==='pack_tags'){const D=__DB;const no=st=>({data:[{status:st,tag_code:null,used:null}],error:null});if(D.fails>=5)return no('too_many');if(!(c in D.codes)||!Object.values(D.tagCodes).includes(c)){D.fails++;return no('invalid')}if(D.codes[c]&&D.codes[c]!==uid){D.fails++;return no('used')}
    return{data:Object.keys(D.tagCodes).filter(t=>D.tagCodes[t]===c).map(t=>({status:'ok',tag_code:t,used:D.tags.some(g=>g.tag_code===t)})),error:null}}
  if(fn==='activate_tap')return{data:[act(a.p_claim!==false)],error:null};
  if(fn==='resolve_tag'){const tc=String(a.p_tag_code||'').toUpperCase();const k=Object.keys(__DB.tagCodes).find(x=>x===tc);if(!k)return{data:[{status:'unknown',item_id:null}],error:null};const owner=__DB.codes[__DB.tagCodes[k]];const g=__DB.tags.find(x=>x.tag_code===tc);const item=g&&__DB.items.find(i=>i.tag_id===g.id);return{data:[{status:!owner?'unclaimed':(sess&&owner===uid)?(item?'mine':'ready'):'owned',item_id:item?item.id:null}],error:null}}
}})};
