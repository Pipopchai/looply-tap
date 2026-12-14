const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:402,height:820}});
await ctx.addInitScript(fs.readFileSync(__dirname+'/mock.js','utf8')+";window.NDEFReader=class{async scan(){window.__rd=this}};window.__tap=(sn,url)=>window.__rd.onreading({serialNumber:sn,message:{records:url?[{recordType:'url',data:new TextEncoder().encode(url)}]:[]}});");
await ctx.route('**/supabase-js**',r=>r.abort());
await ctx.route('**/auth/v1/health',r=>r.fulfill({status:200,body:'{}',headers:{'access-control-allow-origin':'*'}}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(process.env.APP_URL||'http://localhost:4173/');await p.waitForTimeout(4200);
const F={force:true};
console.log('route',await p.evaluate(()=>R.name));await p.screenshot({path:__dirname+'/out/p1.png'});
await p.click('[data-act=login]',F);await p.waitForTimeout(200);console.log('empty err:',await p.$eval('#lerr',e=>e.textContent));
await p.fill('#lem','a@b.co');await p.fill('#lpw','wrongpass');await p.click('[data-act=login]',F);await p.waitForTimeout(500);console.log('bad:',await p.$eval('#lerr',e=>e.textContent));
await p.fill('#lpw','goodpass1');await p.click('[data-act=login]',F);await p.waitForTimeout(900);console.log('after login route',await p.evaluate(()=>[R.name,!!SESS,ST.items.length]));
// bind: a tag without a Looply link is refused; a Looply tag asks for the package code (a tap alone never registers)
await p.click('[data-act=addtap]',F);await p.waitForTimeout(800);await p.click('#cta',F);await p.waitForTimeout(500);await p.evaluate(()=>__tap('04:AA:BB:00'));await p.waitForTimeout(800);
console.log('blank tag:',await p.$eval('#codeerr',e=>e.textContent));await p.waitForTimeout(6000);
await p.click('#cta',F);await p.waitForTimeout(500);await p.evaluate(()=>__tap('04:AA:BB:01','https://tap.example/t/AB23CD45'));await p.waitForTimeout(800);
console.log('after nfc tap step',await p.evaluate(()=>S.step),'msg',await p.$eval('#codeerr',e=>e.textContent));
await p.fill('#code','ZZZZ9999');await p.click('#codego',F);await p.waitForTimeout(500);console.log('invalid code:',await p.$eval('#codeerr',e=>e.textContent),'step',await p.evaluate(()=>S.step));
await p.fill('#code','CCCC3333');await p.click('#codego',F);await p.waitForTimeout(500);console.log('used code:',await p.$eval('#codeerr',e=>e.textContent),'step',await p.evaluate(()=>S.step));
await p.fill('#code','aaaa1111');await p.click('#codego',F);await p.waitForTimeout(2300);console.log('valid code step',await p.evaluate(()=>S.step));
await p.click('.cat[data-k=bottle]',F);await p.click('#cta',F);await p.waitForTimeout(500);await p.click('#cta',F);await p.waitForTimeout(1200);
console.log('dbg',await p.evaluate(()=>JSON.stringify([S.step,S.tag,ST.items.length,document.querySelector('#codeerr').textContent])));console.log('db',await p.evaluate(()=>JSON.stringify([__DB.tags.map(t=>t.tag_uid),__DB.items.map(i=>[i.name,i.tag_id,i.remind_every_min]),__DB.codes['AAAA-1111']])), 'local id',await p.evaluate(()=>ST.items[0].id));
await p.click('#toApp',F);await p.waitForTimeout(600);
await p.click('[data-act=addtap]',F);await p.waitForTimeout(800);
await p.fill('#code','BBBB2222');await p.click('#codego',F);await p.waitForTimeout(2300);
await p.evaluate(()=>{__DB.codes['BBBB-2222']='u2'});
await p.click('.cat[data-k=bag]',F);await p.click('#cta',F);await p.waitForTimeout(500);await p.click('#cta',F);await p.waitForTimeout(1200);
console.log('race used -> step',await p.evaluate(()=>S.step),'items',await p.evaluate(()=>ST.items.length),'err',await p.$eval('#codeerr',e=>e.textContent));
await p.evaluate(()=>closeOnb());await p.waitForTimeout(500);
// update reminder -> flush
await p.evaluate(()=>{R.stack=[];R.name='item';R.arg=ST.items[0].id;render()});await p.waitForTimeout(400);
await p.click('[data-act=tab][data-v=count]',F);await p.waitForTimeout(300);await p.click('[data-act=dp]',F);await p.waitForTimeout(1600);
console.log('every in db',await p.evaluate(()=>__DB.items[0].remind_every_min));
// logout clears
await p.evaluate(()=>{R.stack=[];R.name='account';render()});await p.waitForTimeout(300);await p.screenshot({path:__dirname+'/out/p2.png'});
await p.click('[data-act=logout]',F);await p.waitForTimeout(300);console.log('logout asks first',await p.evaluate(()=>[!!document.querySelector('.cfm.on'),!!SESS]));await p.click('.cfm [data-v="0"]',F);await p.waitForTimeout(300);console.log('cancel keeps session',await p.evaluate(()=>[!document.querySelector('.cfm'),!!SESS]));if(!(await p.evaluate(()=>!!SESS)))process.exit(1);await p.click('[data-act=logout]',F);await p.waitForTimeout(300);await p.click('.cfm [data-v="1"]',F);await p.waitForTimeout(600);console.log('after logout',await p.evaluate(()=>[R.name,!!SESS,ST.items.length]));
// delete test: login again, pull
await p.fill('#lem','a@b.co');await p.fill('#lpw','goodpass1');await p.click('[data-act=login]',F);await p.waitForTimeout(900);console.log('re-login items',await p.evaluate(()=>[ST.items.length,ST.items[0]&&ST.items[0].tagId,ST.items[0]&&ST.items[0].every]));
console.log(errs);await b.close()})();
