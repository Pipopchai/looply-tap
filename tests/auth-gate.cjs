// Signed-out visitors only see login/sign-up; the name shown comes from the account profile.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  // an old device that still has the demo name and local-only mode saved
  await ctx.addInitScript(() => { if (!localStorage.getItem('looply.app.v4')) localStorage.setItem('looply.app.v4', JSON.stringify({ user: 'คุณพี', guide: true, localOnly: true, items: [] })) })
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  const txt = () => p.evaluate(() => document.body.innerText)
  check('starts on login', await p.evaluate(() => R.name) === 'login', await p.evaluate(() => R.name))
  check('no demo name', !/คุณพี/.test(await txt()), '')
  check('no local-only option', !(await p.$('[data-act=localonly]')), '')
  check('menu hidden', await p.isHidden('#aMenu') && await p.isHidden('#aL'), '')
  await p.evaluate(() => { R.name = 'items'; render() }); check('items blocked', await p.evaluate(() => R.name) === 'login', '')
  await p.evaluate(() => openOnb()); check('add TAP blocked', !(await p.evaluate(() => document.querySelector('#vOnb').classList.contains('show'))), '')
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500)
  check('home after login', await p.evaluate(() => R.name) === 'home', await p.evaluate(() => R.name))
  check('greets with account name', /สวัสดี มายด์/.test(await txt()), (await txt()).slice(0, 80))
  check('menu shows account name', (await p.textContent('#dName')) === 'มายด์', await p.textContent('#dName'))
  await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  check('account shows profile', /มายด์ ทดสอบ/.test(await txt()) && /0812345678/.test(await txt()), '')
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
