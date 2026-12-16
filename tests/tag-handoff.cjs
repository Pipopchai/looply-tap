// Tag hand-off on iPhone: a tag tap opens Safari; a new tag is handed to the app on the home screen. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS || ''
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'
async function open(b, path, pre) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, deviceScaleFactor: SHOTS ? 2 : 1, userAgent: UA, hasTouch: true })
  if (pre) await ctx.addInitScript(pre)
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  await ctx.route('**/auth/v1/settings', r => r.fulfill({ status: 200, body: '{"external":{}}', headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + path); await p.waitForTimeout(4500)
  return { p, errs }
}
// the home-screen app, signed in (one function: init scripts are sent to the page on their own)
const APP = () => { Object.defineProperty(navigator, 'standalone', { get: () => true }); window.__SSO = { refresh_token: 'r', user: { id: 'u1', email: 'a@b.co', app_metadata: {}, user_metadata: {} } } }
const resume = p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
;(async () => {
  const b = await chromium.launch()
  // 1. Safari, signed out, new tag: parked, told to go back to the app
  let { p, errs } = await open(b, '/t/ab23cd45')
  const th = await p.evaluate(() => __DB.th)
  check('Safari parks the new tag for this phone', th && th.tc === 'AB23CD45' && th.uid === null && /^ios18_2\|/.test(th.dev), th)
  check('Safari says go back to the app', await p.evaluate(() => R.name) === 'taghand' && /กลับไปเปิดแอป/.test(await p.textContent('#scr')), await p.evaluate(() => R.name))
  if (SHOTS) await p.screenshot({ path: SHOTS + '/1-safari-go-back.png' })
  const dev = th && th.dev
  // ...or carry on in Safari: the old way (sign in, then the code)
  await p.click('[data-act=thhere]', F); await p.waitForTimeout(1200)
  check('"use it here" goes on in Safari (sign in first)', await p.evaluate(() => R.name) === 'login' && await p.evaluate(() => localStorage.getItem('looply.tagHere')) === '1', await p.evaluate(() => R.name))
  check('no page errors (Safari)', errs.length === 0, errs)
  await p.context().close()
  // 1b. Safari remembers "use it here": next tag goes straight on
  ;({ p, errs } = await open(b, '/t/ab23cd45', () => localStorage.setItem('looply.tagHere', '1')))
  check('Safari "here" choice remembered', await p.evaluate(() => R.name) === 'login' && !(await p.evaluate(() => __DB.th)), await p.evaluate(() => R.name))
  await p.context().close()
  // 2. Someone else's tag (in use): finder page as before, nothing parked
  ;({ p, errs } = await open(b, '/t/ZX98WV76'))
  check('tag in use: finder page, nothing parked', await p.evaluate(() => R.name) === 'found' && !(await p.evaluate(() => __DB.th)), await p.evaluate(() => R.name))
  check('no page errors (finder)', errs.length === 0, errs)
  await p.context().close()

  // 3. Home-screen app, signed in: opens, finds the parked tag, asks, goes to the code step
  ;({ p, errs } = await open(b, '/', APP))
  check('app looked for a parked tag with the same device details', (await p.evaluate(() => window.__thTakes || [])).includes(dev), await p.evaluate(() => window.__thTakes))
  await p.evaluate(d => { __DB.th = { tc: 'AB23CD45', uid: null, dev: d } }, dev)
  await resume(p); await p.waitForTimeout(800)
  check('app asks to register the new tag', /เจอ TAP ใหม่/.test(await p.textContent('.cfm') || '') && /AB23CD45/.test(await p.textContent('.cfm')), '')
  if (SHOTS) await p.screenshot({ path: SHOTS + '/2-app-found-tag.png' })
  await p.click('.cfm [data-v="1"]', F); await p.waitForTimeout(1500)
  check('goes to step 1 with the code boxes for that tag', await p.evaluate(() => document.querySelector('#vOnb').classList.contains('show') && S.step === 1 && S.ph === 'code' && S.urlTag === 'AB23CD45'), await p.evaluate(() => [S.step, S.ph, S.urlTag]))
  check('nothing registered without the code', await p.evaluate(() => __DB.codes['AAAA-1111']) === null, '')
  if (SHOTS) await p.screenshot({ path: SHOTS + '/3-app-enter-code.png' })
  await p.fill('#code', 'AAAA1111'); await p.waitForTimeout(2300)
  check('code accepted, moves on', await p.evaluate(() => S.step) === 2, await p.evaluate(() => S.step))
  check('handed out once', await p.evaluate(() => __DB.th) === null, '')
  check('no page errors (app)', errs.length === 0, errs)
  await p.context().close()

  // 4. App already waiting on "tap your first tag": no question, straight to the code
  ;({ p, errs } = await open(b, '/', APP))
  await p.evaluate(() => openOnb()); await p.waitForTimeout(600)
  await p.evaluate(d => { __DB.th = { tc: 'AB23CD45', uid: null, dev: d } }, dev)
  await resume(p); await p.waitForTimeout(1200)
  check('waiting app skips the question', !(await p.$('.cfm')) && await p.evaluate(() => S.ph === 'code' && S.urlTag === 'AB23CD45'), await p.evaluate(() => [S.ph, S.urlTag]))
  check('iPhone hint says come back to the app', /กลับมาที่แอปนี้/.test(await p.textContent('#ctahint') || ''), await p.textContent('#ctahint'))
  await p.context().close()

  // 5. A different phone (other device details) gets nothing
  ;({ p, errs } = await open(b, '/', APP))
  await p.evaluate(() => { __DB.th = { tc: 'AB23CD45', uid: null, dev: 'ios17_0|390x844@3|Asia/Bangkok|th' } })
  await resume(p); await p.waitForTimeout(800)
  check('other phone is not offered the tag', !(await p.$('.cfm')) && await p.evaluate(() => !!__DB.th), '')
  await p.context().close()

  // 5b. Safari signed in with ANOTHER account (e.g. admin), same phone: the app still gets it
  ;({ p, errs } = await open(b, '/', APP))
  await p.evaluate(d => { __DB.th = { tc: 'AB23CD45', uid: 'u-admin', dev: d } }, dev)
  await resume(p); await p.waitForTimeout(800)
  check('same phone, other account in Safari: app is offered the tag', /AB23CD45/.test((await p.$('.cfm')) ? await p.textContent('.cfm') : ''), '')
  await p.context().close()

  // 6. Plain Safari (not the home-screen app) never takes parked tags
  ;({ p, errs } = await open(b, '/', () => { window.__SSO = { refresh_token: 'r', user: { id: 'u1', email: 'a@b.co', app_metadata: {}, user_metadata: {} } } }))
  check('Safari does not take', !(await p.evaluate(() => window.__thTakes)), '')
  check('no page errors (Safari signed in)', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
