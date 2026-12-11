// Tag links: /t/<tag code> opened on any phone. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const open = async path => {
    const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
    await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
    await ctx.route('**/supabase-js**', r => r.abort())
    await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.goto(BASE + path); await p.waitForTimeout(4500); return { p, errs }
  }
  const login = async p => { await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500) }

  // 1. New tag, signed out: asks to sign in, then opens activation with the tag remembered.
  let { p, errs } = await open('/t/ab23cd45')
  check('url cleaned', new URL(p.url()).pathname === '/', p.url())
  check('signed-out new tag goes to login', await p.evaluate(() => R.name) === 'login', await p.evaluate(() => R.name))
  check('login hint shown', /TAP ใหม่/.test(await p.$eval('#scr', e => e.textContent)), '')
  await login(p)
  check('activation opened for tag', await p.evaluate(() => document.querySelector('#vOnb').classList.contains('show') && S.urlTag), await p.evaluate(() => S.urlTag))
  // wrong card for this tag
  await p.fill('#code', 'BBBB2222'); await p.click('#codego', F); await p.waitForTimeout(2300)
  await p.click('.cat[data-k=bottle]', F); await p.click('#cta', F); await p.waitForTimeout(500); await p.click('#cta', F); await p.waitForTimeout(1500)
  check('mismatched card refused', /ไม่ตรงกับ TAP/.test(await p.$eval('#codeerr', e => e.textContent)), await p.$eval('#codeerr', e => e.textContent))
  // right card
  await p.fill('#code', 'AAAA1111'); await p.click('#codego', F); await p.waitForTimeout(2300)
  await p.click('.cat[data-k=bottle]', F); await p.click('#cta', F); await p.waitForTimeout(500); await p.click('#cta', F); await p.waitForTimeout(1500)
  check('claimed with tag code', await p.evaluate(() => S.step === 4 && __DB.codes['AAAA-1111'] === 'u1' && ST.items[0].tagCode === 'AB23CD45'), await p.evaluate(() => [S.step, __DB.codes['AAAA-1111'], ST.items[0] && ST.items[0].tagCode]))
  check('no page errors (1)', errs.length === 0, errs)

  // 2. Someone else's tag: finder screen, no sign-in needed.
  ;({ p, errs } = await open('/t/ZX98WV76'))
  check('owned tag shows finder screen', await p.evaluate(() => [R.name, R.arg].join()) === 'found,owned', await p.evaluate(() => [R.name, R.arg]))
  await p.screenshot({ path: __dirname + '/out/found.png' })
  check('no page errors (2)', errs.length === 0, errs)

  // 3. Unknown tag.
  ;({ p, errs } = await open('/t/QQQQQQQQ'))
  check('unknown tag screen', await p.evaluate(() => [R.name, R.arg].join()) === 'found,unknown', await p.evaluate(() => [R.name, R.arg]))
  await b.close(); process.exit(fail ? 1 : 0)
})()
