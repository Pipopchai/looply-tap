// Reminder settings with no items: suggests linking a TAP first (button opens add-item). Wrong-item screen rows have no
// square glass box of their own inside the rounded panel. Run against `npm run preview`.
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
  await p.evaluate(() => { ST.items = []; save(); R.stack = []; nav('remset') }); await p.waitForTimeout(900)
  check('no items: settings suggest linking a TAP first', await p.$('#scr .remnone [data-act=addtap]') !== null, '')
  await p.click('#scr .remnone [data-act=addtap]'); await p.waitForTimeout(700)
  check('button opens add-item', await p.evaluate(() => document.querySelector('#vOnb').classList.contains('show')), '')
  await p.evaluate(() => { closeOnb(); ST.items = [{ id: 'a1', cat: 'bottle', name: 'ขวดน้ำ', msg: '', every: 60, mode: 'on', nextAt: Date.now() + 6e5, with: true, tagId: 't1' }, { id: 'a2', cat: 'bag', name: 'กระเป๋า', msg: '', every: 60, mode: 'idle', with: true, tagId: 't2' }]; ST.items[0].wrongSn = 't2'; save(); R.stack = []; nav('remset') }); await p.waitForTimeout(700)
  check('with items: no "link a TAP" card', await p.$('#scr .remnone') === null, '')
  await p.evaluate(() => { R.stack = []; nav('wrong', 'a1') }); await p.waitForTimeout(900)
  const st = await p.$$eval('#scr .pairs .pair', a => a.map(e => { const c = getComputedStyle(e); return [c.backgroundImage, c.backgroundColor, c.boxShadow, c.borderTopWidth] }))
  check('wrong-item rows: no box of their own', st.length === 2 && st.every(([bi, bc, sh, bt]) => bi === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(bc) && sh === 'none' && bt === '0px'), st)
  check('wrong-item panel is rounded', parseFloat(await p.$eval('#scr .pairs', e => getComputedStyle(e).borderTopLeftRadius)) >= 20, '')
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
