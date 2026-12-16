// Sign-in hand-off: LINE sends iPhone users back to Safari, the home-screen app picks the sign-in up. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS || ''
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
async function open(b, path, pre) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, deviceScaleFactor: SHOTS ? 2 : 1 })
  if (pre) await ctx.addInitScript(pre)
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  await ctx.route('**/auth/v1/settings', r => r.fulfill({ status: 200, body: '{"external":{}}', headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + path); await p.waitForTimeout(4500)
  return { p, errs }
}
;(async () => {
  const b = await chromium.launch()
  // 1. home-screen app starts LINE sign-in and waits
  let { p, errs } = await open(b, '/')
  await p.click('[data-act=sso][data-p=line]', F); await p.waitForTimeout(400)
  const to = await p.evaluate(() => __oauth[0].options.redirectTo)
  const key = (to.match(/\/auth\/([A-Za-z0-9_-]+)$/) || [])[1] || ''
  check('LINE returns to a one-time /auth/<key> link', key.length >= 40 && (await p.evaluate(() => localStorage.getItem('looply.ho'))).startsWith(key), to)
  // the Safari page parks the sign-in (simulated by putting it in the mock DB)
  await p.evaluate(k => { (__DB.ho = __DB.ho || {})[k] = 'rt1' }, key)
  await p.waitForTimeout(3500)
  check('app picked up the sign-in', (await p.evaluate(() => window.__refresh || [])).join() === 'rt1' && await p.evaluate(() => !!SESS), await p.evaluate(() => window.__refresh))
  check('app left the login screen', await p.evaluate(() => R.name) !== 'login', await p.evaluate(() => R.name))
  check('key used once', await p.evaluate(() => !localStorage.getItem('looply.ho') && !Object.keys(__DB.ho).length), '')
  check('no page errors (app)', errs.length === 0, errs)
  await p.context().close()
  // 2. Safari receives the sign-in for a key it did not make
  const k2 = 'A'.repeat(43)
  ;({ p, errs } = await open(b, '/auth/' + k2, () => {
    window.__SSO = { refresh_token: 'rtS', user: { id: 'u1', email: '', app_metadata: { provider: 'custom:line', providers: ['custom:line'] }, user_metadata: { name: 'สมชาย' } } }
    localStorage.setItem('looply.sb', '{"x":1}')
  }))
  check('Safari parks the sign-in under the key', await p.evaluate(k => __DB.ho && __DB.ho[k], k2) === 'rtS', await p.evaluate(() => __DB.ho))
  check('Safari tells the person to go back to the app', await p.evaluate(() => R.name) === 'handoff' && /กลับไปเปิดแอป/.test(await p.textContent('#scr')), await p.evaluate(() => R.name))
  check('Safari forgot the session', await p.evaluate(() => !SESS && !localStorage.getItem('looply.sb') && window.__stopped === 1), '')
  check('address bar cleaned', await p.evaluate(() => location.pathname) === '/', await p.evaluate(() => location.pathname))
  if (SHOTS) await p.screenshot({ path: SHOTS + '/6-handoff-safari.png' })
  await p.click('[data-act=hohere]', F); await p.waitForTimeout(1200)
  check('can still use it in Safari', await p.evaluate(() => !!SESS) && (await p.evaluate(() => window.__refresh || [])).join() === 'rtS', await p.evaluate(() => window.__refresh))
  check('no page errors (Safari)', errs.length === 0, errs)
  await p.context().close()
  // 3. sign-in comes back to the same app: nothing parked
  ;({ p, errs } = await open(b, '/auth/' + 'B'.repeat(43), () => {
    localStorage.setItem('looply.ho', 'B'.repeat(43) + '|' + Date.now())
    window.__SSO = { refresh_token: 'rtX', user: { id: 'u1', email: 'a@b.co', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: {} } }
  }))
  check('same app: signed in here, nothing parked', await p.evaluate(() => !!SESS && !(__DB.ho && Object.keys(__DB.ho).length) && !localStorage.getItem('looply.ho')) && await p.evaluate(() => R.name) !== 'handoff', await p.evaluate(() => R.name))
  check('no page errors (same app)', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
