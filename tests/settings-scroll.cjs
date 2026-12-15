// Account settings: switches flip in place and saving keeps the scroll position. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 640 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4300)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500)
  await p.evaluate(() => { R.stack = []; nav('account') }); await p.waitForTimeout(800)
  const y = () => p.$eval('#scr .abody', e => e.scrollTop)
  await p.$eval('#scr .abody', e => { e.scrollTop = e.scrollHeight }); await p.waitForTimeout(200); const y0 = await y()
  check('page scrolled down for the test', y0 > 50, y0)
  for (const act of ['vtog', 'ctog', 'gtog']) {
    const before = await p.getAttribute(`[data-act=${act}]`, 'aria-checked')
    await p.$eval(`[data-act=${act}]`, e => e.click()); await p.waitForTimeout(250)
    check(`${act}: switch flips, page stays put`, (await p.getAttribute(`[data-act=${act}]`, 'aria-checked')) !== before && Math.abs(await y() - y0) < 2, [before, await y(), y0])
  }
  await p.$eval('#scr .abody', e => { e.scrollTop = 150 }); await p.evaluate(() => render()); await p.waitForTimeout(200)
  check('re-drawing the same page (after a save) keeps the place', Math.abs(await y() - 150) < 2 && !(await p.$eval('#scr .abody', e => e.classList.contains('rise'))), await y())
  check('replay row has its own play icon', await p.$('[data-tut] .tutic') !== null && await p.$('[data-tut] .swapic .b') === null, '')
  await p.evaluate(() => { R.stack = []; nav('home') }); await p.waitForTimeout(300); await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  check('opening the page fresh starts at the top', await y() === 0, await y())
  await p.$eval('#scr .abody', e => { e.scrollTop = 200 }); await p.waitForTimeout(100); await p.screenshot({ path: __dirname + '/out/settings.png' })
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
