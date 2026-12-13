window.__DB={tags:[],items:[],codes:{'AAAA-1111':null,'BBBB-2222':null,'CCCC-3333':'u2'},tagCodes:{'AB23CD45':'AAAA-1111','ZX98WV76':'CCCC-3333'},push_subs:[],user_profiles:[{user_id:'u1',role:'admin',display_name:'มายด์',full_name:'มายด์ ทดสอบ',phone:'0812345678'}]};window.__signups=[];window.__log=[];
let sess=null;const uid='u1';let n=0;
function qb(t){const st={t,op:'select',row:null,flt:[],single:false};
 const run=()=>{const T=__DB[st.t];let r={data:null,error:null};
  if(st.op==='insert'){if(st.t==='tags'&&T.find(x=>x.tag_uid===st.row.tag_uid)){r.error={code:'23505',message:'duplicate'};return r}const row={id:'id'+(++n),owner_id:uid,created_at:Date.now(),...st.row};T.push(row);r.data=st.single?row:[row]}
  else if(st.op==='upsert'){const i=T.findIndex(x=>x.endpoint===st.row.endpoint);if(i>=0)Object.assign(T[i],st.row);else T.push({id:'id'+(++n),...st.row});r.data=[st.row]}
  else if(st.op==='update'){const m=T.filter(x=>st.flt.every(f=>x[f[0]]===f[1]));m.forEach(x=>Object.assign(x,st.row));r.data=m}
  else if(st.op==='delete'){__DB[st.t]=T.filter(x=>!st.flt.every(f=>x[f[0]]===f[1]));r.data=[]}
  else{let d=T.slice();if(st.t==='items')d=d.map(i=>({...i,tags:__DB.tags.find(g=>g.id===i.tag_id)||null}));r.data=d.reverse();if(st.single)r.data=r.data[0]||null}
  __log.push([st.op,st.t]);return r};
 const b={select(){if(st.op==='select')st.op='select';return b},insert(r){st.op='insert';st.row=r;return b},update(r){st.op='update';st.row=r;return b},upsert(r){st.op='upsert';st.row=r;return b},delete(){st.op='delete';return b},eq(k,v){st.flt.push([k,v]);return b},order(){return b},single(){st.single=true;return b},
  then(res,rej){return Promise.resolve(run()).then(res,rej)}};return b}
window.supabase={createClient:()=>({functions:{invoke:async(f,o)=>{(window.__fn=window.__fn||[]).push([f,o&&o.body]);return window.__fnUrl?{data:{url:window.__fnUrl},error:null}:{data:null,error:{message:'mock'}}}},auth:{getSession:async()=>({data:{session:sess}}),onAuthStateChange(){},
 signInWithPassword:async({email,password})=>{if(password==='wrongpass')return{data:{},error:{message:'Invalid login credentials'}};sess={user:{id:uid,email}};return{data:{session:sess},error:null}},
 signUp:async(a)=>{__signups.push(a);return{data:{session:null},error:null}},signOut:async()=>{sess=null}},from:t=>qb(t),
 rpc:async(fn,a)=>{const c=String(a.p_code||'').toUpperCase().trim();
  if(fn==='check_tap'){return{data:!(c in __DB.codes)?'invalid':__DB.codes[c]?'used':'ok',error:null}}
  if(fn==='resolve_tag'){const tc=String(a.p_tag_code||'').toUpperCase();const k=Object.keys(__DB.tagCodes).find(x=>x===tc);if(!k)return{data:[{status:'unknown',item_id:null}],error:null};const owner=__DB.codes[__DB.tagCodes[k]];return{data:[{status:!owner?'unclaimed':(sess&&owner===uid)?'mine':'owned',item_id:null}],error:null}}
  if(fn==='claim_tap'){if(!(c in __DB.codes))return{data:null,error:{message:'code_invalid'}};if(__DB.codes[c])return{data:null,error:{message:'code_used'}};if(a.p_tag_code&&__DB.tagCodes[a.p_tag_code]!==c)return{data:null,error:{message:'code_mismatch'}};__DB.codes[c]=uid;const row={id:'id'+(++n),owner_id:uid,tag_uid:c,kind:'code'};__DB.tags.push(row);return{data:row.id,error:null}}}})};
