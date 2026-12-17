// Typing the activation code: smooth, no iOS autocorrect, Loop speaks at most once on the page. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS || ''
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'
const APP = () => { Object.defineProperty(navigator, 'standalone', { get: () => true }); window.__SSO = { refresh_token: 'r', user: { id: 'u1', email: 'a@b.co', app_metadata: {}, user_metadata: {} } } }
async function open(b) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, deviceScaleFactor: SHOTS ? 2 : 1, userAgent: UA, hasTouch: true })
  await ctx.addInitScript(APP)
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  await ctx.route('**/auth/v1/settings', r => r.fulfill({ status: 200, body: '{"external":{}}', headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.evaluate(() => openOnb()); await p.waitForTimeout(600)
  return { p, errs }
}
const said = p => p.evaluate(() => speakTok)
;(async () => {
  const b = await chromium.launch()
  // 1. Code step reached from a tag (Loop already spoke there): typing adds no speech at all
  let { p, errs } = await open(b)
  await p.evaluate(() => { s1Phase('code', 'AB23CD45'); say('เจอแล้ว! ต่อไปใส่เลขในซองนะ') }); await p.waitForTimeout(1500)
  const attrs = await p.$eval('#code', e => [e.getAttribute('autocorrect'), e.getAttribute('autocomplete'), e.getAttribute('spellcheck'), e.getAttribute('autocapitalize')])
  check('no iOS autocorrect / suggestions on the code field', attrs.join() === 'off,off,false,characters', attrs)
  const ink = await p.$eval('#code', e => { const s = getComputedStyle(e); return [s.webkitTextFillColor, s.textIndent] })
  check('hidden field draws no text of its own (no grey block over the boxes)', /rgba\(0, 0, 0, 0\)|transparent/.test(ink[0]) && parseFloat(ink[1]) < -1000, ink)
  let t0 = await said(p)
  await p.focus('#code')
  for (const ch of 'ety7') { await p.keyboard.type(ch); await p.waitForTimeout(120) }
  check('boxes fill as you type', await p.$$eval('#boxes span', s => s.map(x => x.textContent).join('')) === 'ETY7', await p.$$eval('#boxes span', s => s.map(x => x.textContent).join('')))
  if (SHOTS) await p.screenshot({ path: SHOTS + '/1-typing-no-chatter.png' })
  for (const ch of 'm2q') { await p.keyboard.type(ch); await p.waitForTimeout(120) }
  check('value formatted with the dash', await p.inputValue('#code') === 'ETY7-M2Q', await p.inputValue('#code'))
  check('Loop stays quiet while typing (already spoke on this page)', await said(p) === t0, [t0, await said(p)])
  check('no page errors (1)', errs.length === 0, errs)
  await p.context().close()

  // 2. Code step opened by hand (Loop has not spoken here): exactly one line for the whole code
  ;({ p, errs } = await open(b))
  await p.click('#tocode', F); await p.waitForTimeout(800)
  t0 = await said(p)
  await p.focus('#code')
  for (const ch of 'ety7m2q') { await p.keyboard.type(ch); await p.waitForTimeout(100) }
  check('Loop speaks once for the whole code, not per character', await said(p) === t0 + 1, [t0, await said(p)])
  await p.keyboard.press('Backspace'); await p.keyboard.type('q'); await p.waitForTimeout(200)
  check('still once after fixing a character', await said(p) === t0 + 1, [t0, await said(p)])
  // 3. leaving and coming back to the code step: may speak once again
  await p.click('#totap', F); await p.waitForTimeout(300); await p.click('#tocode', F); await p.waitForTimeout(800)
  const t1 = await said(p); await p.focus('#code'); await p.fill('#code', ''); await p.keyboard.type('a'); await p.keyboard.type('b'); await p.waitForTimeout(200)
  check('a fresh visit to the page gets one line again', await said(p) === t1 + 1, [t1, await said(p)])
  if (SHOTS) await p.screenshot({ path: SHOTS + '/2-typing-once.png' })
  check('no page errors (2)', errs.length === 0, errs)
  await p.context().close()
  await b.close()
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0)
})()
