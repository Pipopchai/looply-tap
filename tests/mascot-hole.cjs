// Mascot on/off hides her in a hole and brings her back; header back goes home; demo sticker is visible.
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
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(1500)
  await p.evaluate(() => openOnb()); await p.waitForTimeout(1500)
  check('demo sticker visible', await p.evaluate(() => getComputedStyle(document.getElementById('tgs')).opacity !== '0' ), '')
  await p.click('#guide'); await p.waitForTimeout(3500)
  const off = await p.evaluate(() => [inHole, ST.guide, roam.className, document.querySelector('#guide').getAttribute('aria-pressed'), (document.querySelector('#fig .seq img.on')||{}).src||''])
  check('off: mascot went into the hole (last frame shown)', off[0] === true && off[1] === false && /inhole/.test(off[2]) && /seqon/.test(off[2]) && off[3] === 'false' && /h_d5/.test(off[4]), off)
  await p.click('#mas', { force: true }); await p.waitForTimeout(3500)
  const on = await p.evaluate(() => [inHole, ST.guide, roam.className])
  check('on: mascot climbed back out', on[0] === false && on[1] === true && !/seqon|inhole/.test(on[2]), on)
  await p.click('#back'); await p.waitForTimeout(400)
  check('onboarding back goes home', await p.evaluate(() => R.name === 'home' && !document.querySelector('#vOnb').classList.contains('show')), '')
  await p.evaluate(() => { nav('items'); nav('account') }); await p.click('#aL'); await p.waitForTimeout(300)
  check('header back goes straight home', await p.evaluate(() => R.name === 'home' && R.stack.length === 0), await p.evaluate(() => R.name))
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
