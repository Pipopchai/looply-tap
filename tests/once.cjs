// One-off reminder: the owner taps their own tag outside reminder time → the item opens with "remind me once"
// choices; the regular reminder is not changed. During a running reminder the tap still confirms, as before.
// Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(2500)
  const tap = () => p.evaluate(async () => { setPendingTag('AB23CD45'); await handleTagLink(); await new Promise(r => setTimeout(r, 700)); return R.name })
  // a bottle with a regular 16:45 weekday reminder, far from now (next at +6 h)
  await p.evaluate(() => { __DB.codes['AAAA-1111'] = 'u1'; __DB.tags.push({ id: 'g1', tag_code: 'AB23CD45', owner_id: 'u1' }); __DB.items.push({ id: 'i1', owner_id: 'u1', tag_id: 'g1', category: 'bottle', name: 'ขวดน้ำ' })
    ST.items = [{ id: 'i1', cat: 'bottle', name: 'ขวดน้ำ', msg: '', every: 60, mode: 'on', at: '16:45', days: 62, nag: 0, nextAt: Date.now() + 6 * 3600e3, with: false, tagId: 'x', tagKind: 'code', tagCode: 'AB23CD45', cloud: 1 }]; save() })
  const before = await p.evaluate(() => JSON.stringify([byId('i1').mode, byId('i1').nextAt, byId('i1').at]))
  check('tap outside reminder time opens "remind once"', await tap() === 'once', await p.evaluate(() => R.name))
  check('shows the item and its regular reminder, unchanged', await p.evaluate(() => /ขวดน้ำ/.test(scr.textContent) && /16:45/.test(scr.textContent) && /ไม่เปลี่ยน/.test(scr.textContent)), '')
  await p.screenshot({ path: __dirname + '/out/once.png' })
  await p.click('[data-oact=in][data-m="60"]'); await p.waitForTimeout(700)
  const st = await p.evaluate(() => ({ r: R.name, once: byId('i1').onceAt, db: __DB.items.find(i => i.id === 'i1').once_at, reg: JSON.stringify([byId('i1').mode, byId('i1').nextAt, byId('i1').at]) }))
  check('+1 hour sets a one-off ~1 h ahead (local and account)', st.once && Math.abs(st.once - Date.now() - 3600e3) < 60e3 && !!st.db, st)
  check('regular reminder not touched', st.reg === before, [st.reg, before])
  check('item page shows the one-off with cancel', st.r === 'item' && await p.$('#scr .oset [data-oact=cancel]') !== null, st.r)
  await p.screenshot({ path: __dirname + '/out/once-item.png' })
  // pick a time on the dial
  await tap(); await p.evaluate(() => { scr._dh && scr._dh(60) }); await p.waitForTimeout(200)
  const lbl = await p.$eval('#oAt', e => e.textContent); await p.click('#oAt'); await p.waitForTimeout(600)
  check('picked time is saved', /เตือน(วันนี้|พรุ่งนี้) \d\d:\d\d/.test(lbl) && await p.evaluate(() => byId('i1').onceAt > Date.now()), lbl)
  // the time comes: in-app banner, then the tap clears it without confirming the regular reminder
  await p.evaluate(() => { const it = byId('i1'); it.onceAt = Date.now() - 1000; it.onceShown = false; save() }); await p.waitForTimeout(16000)
  check('in-app banner when the one-off time comes', await p.evaluate(() => document.querySelector('#notif').classList.contains('on') && /อย่าลืม/.test(document.querySelector('#notif').textContent)), '')
  check('tap after the one-off time clears it, regular untouched', await tap() === 'item' && await p.evaluate(() => !byId('i1').onceAt && byId('i1').mode === 'on' && !__DB.items.find(i => i.id === 'i1').once_at), '')
  // during a running reminder the tap confirms as before
  await p.evaluate(() => { const it = byId('i1'); it.nag = 1; it.nextAt = Date.now() + 600e3; save() })
  check('tap during a running reminder still confirms', await tap() === 'item' && await p.evaluate(() => byId('i1').mode === 'done'), await p.evaluate(() => byId('i1').mode))
  // countdown items: running → confirms; idle → remind once
  await p.evaluate(() => { const it = byId('i1'); delete it.at; it.mode = 'idle'; it.nag = 0; save() })
  check('idle countdown item: tap opens "remind once"', await tap() === 'once', '')
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
