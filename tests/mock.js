// tests skip the first-use tutorial unless they ask for it (window.__TUT before this script)
if(!window.__TUT)try{localStorage.setItem("looply.tut","1")}catch(e){}
window.__DB={tags:[],items:[],codes:{'AAAA-1111':null,'BBBB-2222':null,'CCCC-3333':'u2','PPPP-3333':null},tagCodes:{'AB23CD45':'AAAA-1111','ZX98WV76':'CCCC-3333','PK3AAAAA':'PPPP-3333','PK3BBBBB':'PPPP-3333','PK3CCCCC':'PPPP-3333'},fails:0,push_subs:[],user_profiles:[{user_id:'u1',role:'admin',display_name:'มายด์',full_name:'มายด์ ทดสอบ',phone:'0812345678'}]};window.__signups=[];window.__log=[];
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
 signUp:async(a)=>{__signups.push(a);return{data:{session:null},error:null}},signOut:async()=>{sess=null}},from:t=>qb(t),storage:{from:bk=>({upload:async(path)=>{(window.__up=window.__up||[]).push([bk,path]);return{data:{path},error:null}},getPublicUrl:path=>({data:{publicUrl:'https://x.test/'+bk+'/'+path}}),remove:async(ps)=>{(window.__rm=window.__rm||[]).push(...ps);return{data:[],error:null}}})},
 rpc:async(fn,a)=>{const c=String(a.p_code||'').toUpperCase().trim();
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
  // same rules as public.pack_tags (supabase/migrations/20261215120000_pack_tags.sql)
  if(fn==='pack_tags'){const D=__DB;const no=st=>({data:[{status:st,tag_code:null,used:null}],error:null});if(D.fails>=5)return no('too_many');if(!(c in D.codes)||!Object.values(D.tagCodes).includes(c)){D.fails++;return no('invalid')}if(D.codes[c]&&D.codes[c]!==uid){D.fails++;return no('used')}
    return{data:Object.keys(D.tagCodes).filter(t=>D.tagCodes[t]===c).map(t=>({status:'ok',tag_code:t,used:D.tags.some(g=>g.tag_code===t)})),error:null}}
  if(fn==='activate_tap')return{data:[act(a.p_claim!==false)],error:null};
  if(fn==='resolve_tag'){const tc=String(a.p_tag_code||'').toUpperCase();const k=Object.keys(__DB.tagCodes).find(x=>x===tc);if(!k)return{data:[{status:'unknown',item_id:null}],error:null};const owner=__DB.codes[__DB.tagCodes[k]];const g=__DB.tags.find(x=>x.tag_code===tc);const item=g&&__DB.items.find(i=>i.tag_id===g.id);return{data:[{status:!owner?'unclaimed':(sess&&owner===uid)?(item?'mine':'ready'):'owned',item_id:item?item.id:null}],error:null}}
}})};
