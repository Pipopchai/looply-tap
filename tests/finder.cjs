// Finder chat: someone else taps a tag → owner's message, น้องลูป asks to contact, chat with photo/location; the owner
// reads it in the app, answers, and the chat is wiped when the owner taps the tag. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const TIPS_OK = t => /เจ้าของ|ช่วย|ตำแหน่ง|ใจดี/.test(t) && !/ยืนยันนะ$|ลูปดีใจมาก|ลูปคอยดู/.test(t)
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const open = async (path, init) => {
    const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, permissions: ['geolocation'], geolocation: { latitude: 13.7466, longitude: 100.5393 } })
    await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
    if (init) await ctx.addInitScript(init)
    await ctx.route('**/supabase-js**', r => r.abort())
    await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.goto(BASE + path); await p.waitForTimeout(4500); return { p, errs }
  }
  fs.mkdirSync(__dirname + '/out', { recursive: true })

  // 1. A stranger (signed out) taps someone's tag.
  let { p, errs } = await open('/t/ZX98WV76')
  const txt = () => p.$eval('#scr', e => e.textContent)
  check('finder page with owner message', /คุณเจอกระเป๋าสตางค์/.test(await txt()) && /ในนั้นมีบัตรสำคัญ/.test(await txt()), (await txt()).slice(0, 200))
  check('น้องลูป asks to contact the owner', await p.$('#scr .fplead .mas[data-pose=sad]') !== null && /ช่วยติดต่อเจ้าของ/.test(await txt()), '')
  await p.waitForTimeout(600)
  const vis = await p.$$eval('#scr .fplead .mas img', a => a.filter(i => +getComputedStyle(i).opacity > 0).map(i => i.dataset.p))
  check('only one sad น้องลูป picture shows (no stacked poses)', vis.length === 1 && vis[0] === 'sad', vis.join(','))
  check('no phone shown when owner hid it', await p.$('#scr .fcall') === null, '')
  await p.screenshot({ path: __dirname + '/out/finder-1.png' })
  await p.fill('#fname', 'นัท'); await p.fill('#ftxt', 'เจอที่ร้านกาแฟชั้น 2 ฝากไว้ที่เคาน์เตอร์นะครับ')
  await p.$eval('[data-fact=send]', e => e.click()); await p.waitForTimeout(1200)
  check('message sent and shown', await p.$$eval('#fmsgs .fm.me', e => e.length) === 1, await p.$eval('#ferr', e => e.textContent))
  await p.$eval('[data-fact=loc]', e => e.click()); await p.waitForTimeout(800)
  check('location attached', await p.$('.fatt.loc') !== null, '')
  await p.$eval('[data-fact=send]', e => e.click()); await p.waitForTimeout(1200)
  check('location message links to Google Maps', await p.$eval('#fmsgs', e => !!e.querySelector('a.floc[href^="https://www.google.com/maps?q=13.74"]')), '')
  check('empty send refused', await p.evaluate(async () => { document.querySelector('[data-fact=send]').click(); await new Promise(r => setTimeout(r, 300)); return /พิมพ์ข้อความ/.test(document.querySelector('#ferr').textContent) }), '')
  check('only Google Maps links become links', await p.evaluate(async () => { document.querySelector('#ftxt').value = 'ดู https://evil.example/x และ https://maps.app.goo.gl/abc123'; document.querySelector('[data-fact=send]').click(); await new Promise(r => setTimeout(r, 1200)); const last = [...document.querySelectorAll('#fmsgs .fm')].pop(); return last.querySelectorAll('a').length === 1 && last.querySelector('a').href.startsWith('https://maps.app.goo.gl/') }), '')
  await p.screenshot({ path: __dirname + '/out/finder-2.png' })
  check('chat kept after reopening (same browser)', await p.evaluate(async () => { F_reload = 1; R.name = 'home'; render(); window.FOUND_TC = 'ZX98WV76'; nav('found', 'owned'); await new Promise(r => setTimeout(r, 900)); return document.querySelectorAll('#fmsgs .fm').length === 3 }), '')
  check('no page errors (1)', errs.length === 0, errs)

  // 2. Owner: push opens the chat, sees the finder's messages, answers; tapping the tag wipes the chat.
  const seed = `window.addEventListener('DOMContentLoaded',()=>{__DB.fth=[{id:'th9',tc:'AB23CD45',owner:'u1',item_id:'it1',item_name:'กระเป๋าเป้',hash:'x'.repeat(40),name:'นัท',blocked:false,closed:false,seen:0,last:new Date().toISOString(),msgs:[{id:1,from:'finder',body:'เจอที่ร้านกาแฟชั้น 2 ฝากไว้ที่เคาน์เตอร์นะครับ',at:new Date().toISOString()},{id:2,from:'finder',lat:13.7466,lng:100.5393,at:new Date().toISOString()}]}]})`
  ;({ p, errs } = await open('/', seed))
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(2500)
  await p.evaluate(() => { ST.items.unshift({ id: 'it1', cat: 'bag', name: 'กระเป๋าเป้', msg: '', every: 60, mode: 'idle', with: false, tagId: 'x', tagKind: 'code', tagCode: 'AB23CD45', cloud: 1 }); loadInbox() }); await p.waitForTimeout(800)
  check('home banner: someone found your item', /มีคนเจอกระเป๋าเป้ของคุณ/.test(await p.$eval('#scr', e => e.textContent)), '')
  await p.screenshot({ path: __dirname + '/out/owner-home.png' })
  check('drawer shows unread badge', await p.evaluate(() => { drawer(true); const b = document.querySelector('#dNav [data-menu=inbox] .fbadge'); const ok = b && !b.hidden && b.textContent === '2'; drawer(false); return ok }), '')
  await p.$eval('#scr .fban', e => e.click()); await p.waitForTimeout(900)
  check('owner chat opened', await p.evaluate(() => R.name === 'chat' && document.querySelectorAll('#fmsgs .fm.them').length === 2), await p.evaluate(() => R.name))
  await p.fill('#ftxt', 'ขอบคุณมากครับ เดี๋ยวเย็นนี้ไปรับ'); await p.$eval('[data-fact=send]', e => e.click()); await p.waitForTimeout(1000)
  check('owner reply shown', await p.$$eval('#fmsgs .fm.me', e => e.length) === 1, '')
  await p.screenshot({ path: __dirname + '/out/owner-chat.png' })
  await p.evaluate(() => { confirmIt(byId('it1')) }); await p.waitForTimeout(800)
  check('owner tap wipes the chat', await p.evaluate(() => (window.__cleared || []).includes('AB23CD45') && __DB.fth[0].closed && !document.querySelector('#scr .fban')), await p.evaluate(() => window.__cleared))
  check('push "chat:" link opens the chat screen', await p.evaluate(async () => { __DB.fth[0].closed = false; __DB.fth[0].msgs = [{ id: 1, from: 'finder', body: 'hi', at: new Date().toISOString() }]; OPEN_ITEM = 'chat:th9'; openPendingItem(); await new Promise(r => setTimeout(r, 700)); return R.name === 'chat' && R.arg === 'th9' }), '')
  check('no page errors (2)', errs.length === 0, errs)

  // 3. After the owner got it back the finder sees a thank-you, and the phone shows when the owner chose to show it.
  ;({ p, errs } = await open('/t/ZX98WV76', `window.addEventListener('DOMContentLoaded',()=>{__DB.fitems={ZX98WV76:{owner:'u2',item_id:'iz',name:'ร่ม',cat:'umb',message:'',phone:'081-234-5678',lost:true}};localStorage.setItem('looply.f.ZX98WV76','y'.repeat(48));__DB.fth=[{id:'t1',tc:'ZX98WV76',owner:'u2',hash:'y'.repeat(48),closed:true,msgs:[]}]})`))
  check('closed chat: thank-you, no composer', /ได้ของคืนแล้ว/.test(await p.$eval('#scr', e => e.textContent)) && await p.$('#ftxt') === null, '')
  check('phone button when the owner shows it', await p.$eval('#scr .fcall', e => e.getAttribute('href')) === 'tel:0812345678', '')
  check('no page errors (3)', errs.length === 0, errs)

  // 3b. Not reported lost: only the item and the owner's nickname, น้องลูป standing and blinking, no chat/message/phone.
  ;({ p, errs } = await open('/t/ZX98WV76', `window.addEventListener('DOMContentLoaded',()=>{__DB.fitems={ZX98WV76:{owner:'u2',item_id:'iz',name:'ร่ม',cat:'umb',message:'ข้อความลับ',phone:'081-234-5678',ownerName:'ต้น'}}})`))
  const nt = await p.$eval('#scr', e => e.textContent)
  check('normal tag: item name and owner nickname shown', /ของชิ้นนี้มีเจ้าของแล้ว/.test(nt) && /ร่ม/.test(nt) && /ต้น/.test(nt), nt.slice(0, 200))
  check('normal tag: no chat, message or phone', await p.$('#ftxt') === null && await p.$('#scr .fcall') === null && !/ข้อความลับ/.test(nt) && await p.$('#scr .fplead') === null, '')
  const seen = new Set(await p.evaluate(() => new Promise(res => { const m = document.querySelector('#scr .fstand .mas'); const s = new Set([m.querySelector('img.on').dataset.p]); const o = new MutationObserver(() => { const on = m.querySelector('img.on'); if (on) s.add(on.dataset.p) }); o.observe(m, { subtree: true, attributes: true, attributeFilter: ['class'] }); setTimeout(() => { o.disconnect(); res([...s]) }, 7000) })))
  check('normal tag: น้องลูป stands and blinks', seen.has('idle') && seen.has('blink') && [...seen].every(x => x === 'idle' || x === 'blink'), [...seen])
  check('normal tag: one picture at a time', await p.$$eval('#scr .fstand .mas img', a => a.filter(i => +getComputedStyle(i).opacity > 0).length) === 1, '')
  check('normal tag: sending is refused', await p.evaluate(async () => (await sb.rpc('finder_send', { p_tag_code: 'ZX98WV76', p_token: 'q'.repeat(40), p_body: 'hi' })).data) === 'not_lost', '')
  await p.screenshot({ path: __dirname + '/out/finder-normal.png' })
  check('no page errors (3b)', errs.length === 0, errs)

  // 4. Lost mode: owner marks an item lost, a stranger's tap shows "owner is looking", the owner's tap ends it.
  ;({ p, errs } = await open('/'))
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(2500)
  await p.evaluate(() => { __DB.tags.push({ id: 'g7', tag_code: 'LS77LS77', owner_id: 'u1' }); __DB.items.push({ id: 'it7', owner_id: 'u1', tag_id: 'g7', category: 'bag', name: 'กระเป๋าเป้', message: 'ช่วยด้วยครับ' }); ST.items.unshift({ id: 'it7', cat: 'bag', name: 'กระเป๋าเป้', msg: '', every: 60, mode: 'idle', with: false, tagId: 'x', tagKind: 'code', tagCode: 'LS77LS77', cloud: 1 }); loadInbox(); nav('item', 'it7') }); await p.waitForTimeout(900)
  check('item page has "แจ้งของหาย"', await p.$('#scr .flostbtn') !== null, '')
  await p.$eval('#scr .flostbtn', e => e.click()); await p.waitForTimeout(400)
  await p.$eval('.cfm [data-v="1"]', e => e.click()); await p.waitForTimeout(800)
  check('lost bar shown after confirming', await p.$('#scr .flostbar') !== null && await p.evaluate(() => !!__DB.items.find(i => i.id === 'it7').lost_at), '')
  await p.screenshot({ path: __dirname + '/out/owner-lost.png' })
  check('home shows "กำลังตามหา" banner', await p.evaluate(async () => { R.stack = []; nav('home'); await new Promise(r => setTimeout(r, 300)); return /กำลังตามหากระเป๋าเป้/.test(document.querySelector('#scr').textContent) }), '')
  const lostView = await p.evaluate(async () => (await sb.rpc('finder_view', { p_tag_code: 'LS77LS77' })).data)
  check('finder view says lost: true', lostView && lostView.lost === true, lostView)
  check('owner tap ends lost mode', await p.evaluate(async () => { confirmIt(byId('it7')); await new Promise(r => setTimeout(r, 600)); return !byId('it7').lostAt && !__DB.items.find(i => i.id === 'it7').lost_at }), '')
  check('no page errors (4)', errs.length === 0, errs)

  // 5. User report 2026-12-18: the owner taps the tag of a lost item right after the tag link opens the app (lost flag and
  // inbox not loaded yet) → must still end lost mode, wipe the chat and say "เจอ…แล้ว!".
  check('cold owner tap of a lost item shows "เจอของแล้ว"', await p.evaluate(async () => {
    __DB.items.find(i => i.id === 'it7').lost_at = new Date().toISOString(); const it = byId('it7'); it.lostAt = null
    __DB.fth = [{ id: 'th7', tc: 'LS77LS77', owner: 'u1', item_id: 'it7', item_name: 'กระเป๋าเป้', hash: 'z'.repeat(40), name: '', blocked: false, closed: false, seen: 0, last: new Date().toISOString(), msgs: [{ id: 1, from: 'finder', body: 'เจอแล้วครับ', at: new Date().toISOString() }] }]
    confirmIt(it); await new Promise(r => setTimeout(r, 900))
    const t = document.querySelector('#scr').textContent
    return R.name === 'gotback' && /เจอกระเป๋าเป้แล้ว!/.test(t) && /ยกเลิกแจ้งของหายแล้ว/.test(t) && /ลบแชทกับคนที่เจอเรียบร้อย/.test(t) && !__DB.items.find(i => i.id === 'it7').lost_at && __DB.fth[0].closed }), await p.evaluate(() => R.name))
  await p.screenshot({ path: __dirname + '/out/owner-gotback.png' })
  await p.waitForTimeout(2600) // sad → notices you → happy jump (motion.js)
  check('gotback: น้องลูป shows her joy face', await p.$eval('#scr .fjoy .mas img.on', e => e.dataset.p) === 'joy', '')
  check('plain tap of an item that was not lost stays on the item page', await p.evaluate(async () => { R.stack = []; R.name = 'home'; nav('item', 'it7'); confirmIt(byId('it7')); await new Promise(r => setTimeout(r, 900)); return R.name === 'item' }), await p.evaluate(() => R.name))
  // item page: lost + someone wrote → "แชทกับคนที่เจอ" button; "เจอแล้ว" asks, then the same page
  await p.evaluate(async () => { __DB.items.find(i => i.id === 'it7').lost_at = new Date().toISOString(); __DB.fth[0].closed = false; __DB.fth[0].msgs = [{ id: 1, from: 'finder', body: 'อยู่ที่ป้อมยามครับ', at: new Date().toISOString() }]; await loadInbox(); R.stack = []; R.name = 'home'; nav('item', 'it7') }); await p.waitForTimeout(500)
  check('item page: open the finder chat from the lost bar', await p.$('#scr .fchatbtn') !== null && /อยู่ที่ป้อมยาม/.test(await p.$eval('#scr .fchatbtn', e => e.textContent)), '')
  await p.screenshot({ path: __dirname + '/out/owner-lost-chatbtn.png' })
  check('lost push opens the chat', await p.evaluate(async () => { OPEN_ITEM = 'lost:it7'; openPendingItem(); await new Promise(r => setTimeout(r, 700)); return R.name === 'chat' && R.arg === 'th7' }), await p.evaluate(() => [R.name, R.arg]))
  check('owner chat: Loop talks about the found item, not home tips', /คนที่เจอกำลังรอคำตอบ/.test(await p.$eval('#scr', e => e.textContent)) && !/แต่ละชิ้นเพื่อยืนยัน/.test(await p.$eval('#scr', e => e.textContent)), '')
  check('owner chat: wipe notice, no delete-only button', await p.$('#scr .fwipe') !== null && /ได้ของคืนแล้ว/.test(await p.$eval('#scr [data-fact=back]', e => e.textContent)), '')
  await p.screenshot({ path: __dirname + '/out/owner-chat-wipe.png' })
  await p.evaluate(() => { R.stack = []; R.name = 'home'; nav('item', 'it7') }); await p.waitForTimeout(300)
  await p.$eval('#scr .ffound', e => e.click()); await p.waitForTimeout(400)
  await p.$eval('.cfm [data-v="1"]', e => e.click()); await p.waitForTimeout(900)
  check('"เจอแล้ว" on the item page → gotback, chat wiped', await p.evaluate(() => R.name === 'gotback' && __DB.fth[0].closed && !__DB.items.find(i => i.id === 'it7').lost_at), await p.evaluate(() => R.name))
  check('no page errors (5)', errs.length === 0, errs)

  // 6. Finder page: clear message box, no delete button but the notice, น้องลูป talks only about the lost item (all recorded).
  ;({ p, errs } = await open('/t/ZX98WV76'))
  check('finder: labelled white message box', await p.$('#scr .fcomp .flab') !== null && await p.$eval('#scr .fbox', e => getComputedStyle(e).backgroundColor) === 'rgb(255, 255, 255)', '')
  check('finder: worded send button', /ส่ง/.test(await p.$eval('#scr .fsend', e => e.textContent)), '')
  await p.fill('#ftxt', 'เจอที่ป้ายรถเมล์'); await p.$eval('[data-fact=send]', e => e.click()); await p.waitForTimeout(1200)
  check('finder: no delete-chat button, notice instead', await p.$('[data-pact=fforget]') === null && /จะหายไปเมื่อเจ้าของยืนยันว่าได้ของคืนเรียบร้อยแล้ว/.test(await p.$eval('#scr .fwipe', e => e.textContent)), '')
  await p.screenshot({ path: __dirname + '/out/finder-composer.png', fullPage: true })
  const tips = await p.evaluate(() => { const m = document.querySelector('#scr .fplead .mas'); const out = []; for (let i = 0; i < 6; i++) { masTip(m); out.push(document.querySelector('#scr .fplead .mb').textContent) } return out })
  check('finder: Loop tips are about the lost item only', tips.every(t => TIPS_OK(t)), tips)
  check('finder pages: every Loop line has her recorded voice', await p.evaluate(() => ['found_lost', 'found_owned', 'found_closed', 'found_unknown', 'gotback', 'inbox', 'inbox_has', 'chat', 'once'].every(k => TIPS[k].every(t => clipOf(t)))), '')
  check('no page errors (6)', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
