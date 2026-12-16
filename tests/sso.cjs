// One-tap sign-in with Google / LINE, and the consent step the first time. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS || ''
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
async function open(b, pre) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, deviceScaleFactor: SHOTS ? 2 : 1 })
  if (pre) await ctx.addInitScript(pre)
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  await ctx.route('**/auth/v1/settings', r => r.fulfill({ status: 200, body: JSON.stringify({ external: { google: true, email: true } }), headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  return { p, errs }
}
;(async () => {
  const b = await chromium.launch()
  // 1. buttons on login and sign-up start the right provider
  let { p, errs } = await open(b)
  check('login has Google and LINE', (await p.$$('[data-act=sso]')).length === 2 && /Google/.test(await p.textContent('.sso')) && /LINE/.test(await p.textContent('.sso')), '')
  if (SHOTS) await p.screenshot({ path: SHOTS + '/1-login.png' })
  await p.click('[data-act=sso][data-p=google]', F); await p.waitForTimeout(400)
  let o = await p.evaluate(() => __oauth.slice())
  check('Google sign-in started', o[0] && o[0].provider === 'google' && /\/auth\/[A-Za-z0-9_-]{40,}$/.test(o[0].options.redirectTo), o)
  await p.click('[data-act=sso][data-p=line]', F); await p.waitForTimeout(400)
  o = await p.evaluate(() => __oauth.slice())
  check('LINE sign-in started as custom provider', o[1] && o[1].provider === 'custom:line', o)
  await p.click('[data-act=gosignup]', F); await p.waitForTimeout(500)
  check('sign-up has the same buttons and no phone', (await p.$$('[data-act=sso]')).length === 2 && !(await p.$('#sphone')), '')
  if (SHOTS) { await p.screenshot({ path: SHOTS + '/2-signup-top.png' }); await p.evaluate(() => document.querySelector('#sterms').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/3-signup-bottom.png' }) }
  check('no page errors (buttons)', errs.length === 0, errs)
  await p.context().close()
  // 2. back from Google for the first time: consent screen before anything else
  ;({ p, errs } = await open(b, () => {
    window.__TERMS = null
    window.__SSO = { user: { id: 'u1', email: 'som@gmail.com', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: 'สมชาย ใจดี', avatar_url: 'https://x.test/a.png' } } }
  }))
  await p.evaluate(() => { const r = __DB.user_profiles[0]; r.display_name = null; r.full_name = null; r.phone = null })
  await p.evaluate(() => cloudPull()); await p.waitForTimeout(1200)
  check('first Google sign-in lands on consent', await p.evaluate(() => R.name) === 'welcome', await p.evaluate(() => R.name))
  check('nickname prefilled from Google name', await p.inputValue('#wnick') === 'สมชาย', await p.inputValue('#wnick'))
  if (SHOTS) await p.screenshot({ path: SHOTS + '/4-welcome-consent.png' })
  await p.click('[data-act=welcome]', F); await p.waitForTimeout(300)
  check('terms must be accepted', /ยอมรับ/.test(await p.textContent('#werr')), await p.textContent('#werr'))
  await p.click('a[data-legal=privacy]', F); await p.waitForTimeout(1000)
  check('privacy readable from consent', await p.evaluate(() => R.name) === 'legal', await p.evaluate(() => R.name))
  await p.click('[data-act=legalback]', F); await p.waitForTimeout(400)
  check('back to consent', await p.evaluate(() => R.name) === 'welcome', await p.evaluate(() => R.name))
  await p.fill('#wnick', 'ชาย'); await p.check('#wterms', F); await p.check('#wmkt', F)
  await p.click('[data-act=welcome]', F); await p.waitForTimeout(1200)
  const row = await p.evaluate(() => __DB.user_profiles[0])
  check('consent recorded with version', row.terms_version === await p.evaluate(() => TERMS_VERSION) && !!row.terms_accepted_at && row.marketing_opt_in === true, row)
  check('nickname and full name saved', row.display_name === 'ชาย' && row.full_name === 'สมชาย ใจดี', row)
  check('home after consent, no banner', await p.evaluate(() => R.name) === 'home' && !(await p.$('.pban')), await p.evaluate(() => R.name))
  // 3. delete account without a password
  await p.evaluate(() => nav('delacct')); await p.waitForTimeout(400)
  check('Google account confirms delete by typing', /ลบบัญชี/.test(await p.textContent('label[for=dpw]')) && await p.getAttribute('#dpw', 'type') !== 'password', await p.textContent('label[for=dpw]'))
  if (SHOTS) await p.screenshot({ path: SHOTS + '/5-delete-google.png' })
  await p.fill('#dpw', 'ลบ'); await p.click('[data-pact=delete]', F); await p.waitForTimeout(300)
  check('wrong word refused', /ให้ตรง/.test(await p.textContent('#derr')), await p.textContent('#derr'))
  check('no page errors (consent)', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
