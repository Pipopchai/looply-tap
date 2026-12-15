// PDPA: privacy & my data screen (policy links, marketing consent, data download, account deletion), the banner
// asking to accept an updated policy, the full privacy policy inside the app, and a finder erasing their own chat.
// Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  fs.mkdirSync(__dirname + '/out', { recursive: true })
  const open = async (path, init) => {
    const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, acceptDownloads: true })
    if (init) await ctx.addInitScript(init)
    await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
    await ctx.route('**/supabase-js**', r => r.abort())
    await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.goto(BASE + path); await p.waitForTimeout(4500); return { p, errs }
  }
  const login = async p => { await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(2500) }

  // 1. An owner who accepted an older policy sees the banner on home and accepts.
  let { p, errs } = await open('/', 'window.__TERMS="2026-12-draft"')
  await login(p)
  await p.evaluate(() => { R.stack = []; R.name = 'home'; render() })
  check('home asks to accept the updated policy', await p.$('#scr .pban [data-pact=accept]') !== null, await p.evaluate(() => [R.name, JSON.stringify(window.PROF)]))
  await p.screenshot({ path: __dirname + '/out/pdpa-banner.png' })
  await p.$eval('#scr .pban [data-pact=accept]', e => e.click()); await p.waitForTimeout(700)
  check('accepting records the new version and hides the banner', await p.$('#scr .pban') === null && await p.evaluate(() => __DB.user_profiles[0].terms_version === TERMS_VERSION), '')

  // 2. Account → privacy & my data
  await p.evaluate(() => { R.stack = []; R.name = 'home'; nav('account') }); await p.waitForTimeout(400)
  check('account lists "privacy and my data"', await p.$('#scr [data-go=mydata]') !== null, '')
  await p.$eval('#scr [data-go=mydata]', e => e.click()); await p.waitForTimeout(500)
  const t = await p.$eval('#scr', e => e.textContent)
  check('privacy screen has policy, terms, marketing, download, delete', /นโยบายความเป็นส่วนตัว/.test(t) && /ข้อกำหนดการใช้งาน/.test(t) && await p.$('[data-pact=mkt]') && await p.$('[data-pact=export]') && await p.$('[data-go=delacct]'), t.slice(0, 200))
  await p.screenshot({ path: __dirname + '/out/pdpa-mydata.png', fullPage: true })
  await p.$eval('[data-pact=mkt]', e => e.click()); await p.waitForTimeout(500)
  check('marketing consent switch saves', await p.evaluate(() => __DB.user_profiles[0].marketing_opt_in === true && document.querySelector('[data-pact=mkt]').getAttribute('aria-checked') === 'true'), '')
  await p.$eval('[data-pact=mkt]', e => e.click()); await p.waitForTimeout(500)
  check('marketing consent can be withdrawn', await p.evaluate(() => __DB.user_profiles[0].marketing_opt_in === false), '')
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.$eval('[data-pact=export]', e => e.click())])
  check('download my data gives a JSON file', !!dl && /^looply-tap-data-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), dl && dl.suggestedFilename())
  check('export holds account and device data', await p.evaluate(() => !!(window.__exported && __exported.account_data.account.email === 'a@b.co' && __exported.this_device)), '')

  // 3. The full policy opens inside the app with its tables
  await p.$eval('#scr a[data-legal=privacy]', e => e.click()); await p.waitForTimeout(1200)
  check('privacy policy opens in the app with rights and retention tables', await p.evaluate(() => R.name === 'legal' && document.querySelectorAll('#lgbody table').length >= 4 && /มาตรา 33/.test(document.querySelector('#lgbody').textContent)), '')
  await p.screenshot({ path: __dirname + '/out/pdpa-policy.png' })
  await p.$eval('[data-act=legalback]', e => e.click()); await p.waitForTimeout(500)

  // 4. Delete account: wrong password refused, right password deletes everything
  await p.evaluate(() => { __DB.items.push({ id: 'i9', owner_id: 'u1', category: 'bag', name: 'กระเป๋า' }); ST.items.push({ id: 'i9', cat: 'bag', name: 'กระเป๋า', every: 60, mode: 'idle', cloud: 1 }); save() })
  await p.$eval('#scr [data-go=delacct]', e => e.click()); await p.waitForTimeout(500)
  await p.screenshot({ path: __dirname + '/out/pdpa-delete.png' })
  await p.$eval('[data-pact=delete]', e => e.click()); await p.waitForTimeout(300)
  check('delete needs the password', /รหัสผ่าน/.test(await p.$eval('#derr', e => e.textContent)), '')
  await p.fill('#dpw', 'wrongpass'); await p.$eval('[data-pact=delete]', e => e.click()); await p.waitForTimeout(400)
  await p.$eval('.cfm [data-v="1"]', e => e.click()); await p.waitForTimeout(800)
  check('wrong password is refused', /ไม่ถูกต้อง/.test(await p.$eval('#derr', e => e.textContent)) && !(await p.evaluate(() => window.__deleted)), '')
  await p.fill('#dpw', 'goodpass1'); await p.$eval('[data-pact=delete]', e => e.click()); await p.waitForTimeout(400)
  await p.$eval('.cfm [data-v="1"]', e => e.click()); await p.waitForTimeout(1500)
  const after = await p.evaluate(() => ({ del: window.__deleted, r: R.name, sess: !!SESS, items: ST.items.length, rm: window.__rm || [], prof: __DB.user_profiles.length }))
  check('account deleted, signed out, back to login', after.del === 1 && after.r === 'login' && !after.sess && after.items === 0 && after.prof === 0, after)
  check('item photos removed from storage', after.rm.includes('u1/i9.jpg'), after.rm)
  check('no page errors (owner)', errs.length === 0, errs)

  // 5. A finder sees the notice before sending, and can erase their own chat
  ;({ p, errs } = await open('/t/ZX98WV76'))
  check('finder sees the privacy notice above the message box', await p.evaluate(() => { const n = document.querySelector('#fnotice'), c = document.querySelector('.fcomp'); return !!n && !!c && !!(n.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) && /เจ้าของของชิ้นนี้เท่านั้น/.test(n.textContent) }), '')
  await p.fill('#ftxt', 'เจอที่ร้านกาแฟครับ'); await p.$eval('[data-fact=send]', e => e.click()); await p.waitForTimeout(1200)
  check('finder can erase their chat', await p.$('[data-pact=fforget]') !== null, '')
  await p.screenshot({ path: __dirname + '/out/pdpa-finder.png' })
  await p.$eval('[data-pact=fforget]', e => e.click()); await p.waitForTimeout(300); await p.$eval('.cfm [data-v="1"]', e => e.click()); await p.waitForTimeout(1500)
  check('chat erased on the server and screen', await p.evaluate(() => (__DB.fth || []).length === 0 && !document.querySelector('#fmsgs .fm')), await p.evaluate(() => JSON.stringify([window.__pd, (__DB.fth || []).map(t => [t.tc, t.hash]), finderSelf().tc])))
  check('no page errors (finder)', errs.length === 0, errs)

  await b.close(); console.log(fail ? `${fail} FAILED` : 'ALL PASS'); process.exit(fail ? 1 : 0)
})()
