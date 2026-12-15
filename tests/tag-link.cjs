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
  // pick a kind and go on: clicks the elements themselves, so a passing mascot can't swallow the tap
  const nameAndSave = async (p, k) => { await p.$eval(`.cat[data-k=${k}]`, e => e.click()); await p.$eval('#cta', e => e.click()); await p.waitForTimeout(500); await p.$eval('#cta', e => e.click()); await p.waitForTimeout(1500) }
  const login = async p => { await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500) }

  // 1. New tag, signed out: asks to sign in, then opens activation with the tag remembered.
  let { p, errs } = await open('/t/ab23cd45')
  check('url cleaned', new URL(p.url()).pathname === '/', p.url())
  check('signed-out new tag goes to login', await p.evaluate(() => R.name) === 'login', await p.evaluate(() => R.name))
  check('login hint shown', /TAP ใหม่/.test(await p.$eval('#scr', e => e.textContent)), '')
  await login(p)
  check('activation opened for tag', await p.evaluate(() => document.querySelector('#vOnb').classList.contains('show') && S.urlTag), await p.evaluate(() => S.urlTag))
  // the wrong package's code is refused right away (step 1), before anything is saved
  await p.fill('#code', 'BBBB2222'); await p.waitForTimeout(1200)
  check('code of another package refused', /ไม่ใช่ของซอง/.test(await p.$eval('#codeerr', e => e.textContent)) && await p.evaluate(() => S.step) === 1, await p.$eval('#codeerr', e => e.textContent))
  // right code for this tag
  await p.fill('#code', 'AAAA1111'); await p.waitForTimeout(2300)
  await nameAndSave(p, 'bottle')
  check('claimed with tag code', await p.evaluate(() => S.step === 4 && __DB.codes['AAAA-1111'] === 'u1' && ST.items[0].tagCode === 'AB23CD45'), await p.evaluate(() => [S.step, __DB.codes['AAAA-1111'], ST.items[0] && ST.items[0].tagCode]))
  check('no page errors (1)', errs.length === 0, errs)

  // 2. Someone else's tag: finder screen, no sign-in needed.
  ;({ p, errs } = await open('/t/ZX98WV76'))
  check('owned tag shows finder screen', await p.evaluate(() => [R.name, R.arg].join()) === 'found,owned', await p.evaluate(() => [R.name, R.arg]))
  await p.screenshot({ path: __dirname + '/out/found.png' })
  check('no page errors (2)', errs.length === 0, errs)

  // 2b. The owner, signed out: finder screen first; "เป็นเจ้าของ? เข้าสู่ระบบ" brings the tap back after login.
  check('owner hint on finder screen', await p.$('#scr [data-act=gologin]') !== null, '')
  await p.$eval('#scr [data-act=gologin]', e => e.click()); await p.waitForTimeout(400)
  check('tag remembered for login', await p.evaluate(() => PENDING_TAG()) === 'ZX98WV76', await p.evaluate(() => PENDING_TAG()))
  // 2c. A tap before sign-up survives a new tab (the confirmation e-mail link)
  check('pending tag kept in localStorage', await p.evaluate(() => (localStorage.getItem('looply.pendingTag') || '').startsWith('ZX98WV76|')), '')

  // 3. Unknown tag.
  ;({ p, errs } = await open('/t/QQQQQQQQ'))
  check('unknown tag screen', await p.evaluate(() => [R.name, R.arg].join()) === 'found,unknown', await p.evaluate(() => [R.name, R.arg]))

  // 4. A 3-pack: one code (in the envelope) opens the package; its other tags then need only a tap.
  ;({ p, errs } = await open('/'))
  await login(p)
  await p.evaluate(() => openOnb()); await p.waitForTimeout(600); await p.click('#tocode', F); await p.waitForTimeout(400)
  await p.fill('#code', 'PPPP3333'); await p.waitForTimeout(1500)
  check('pack code without a tag: pick the sticker number (no NFC needed)', await p.evaluate(() => S.step === 1 && document.querySelectorAll('#pick.on button[data-tc]').length === 3 && !S.urlTag), await p.evaluate(() => [S.step, document.querySelector('#pick').outerHTML.slice(0, 300)]))
  await p.screenshot({ path: __dirname + '/out/pick.png' })
  await p.evaluate(() => { closeOnb() })
  const viaLink = async tc => { await p.evaluate(tc => { closeOnb(); setPendingTag(tc); handleTagLink() }, tc); await p.waitForTimeout(900) }
  await viaLink('PK3AAAAA')
  check('unopened pack tag opens the envelope for the code', await p.evaluate(() => S.urlTag === 'PK3AAAAA' && S.ph === 'code' && /PK3AAAAA/.test(document.querySelector('#found').textContent) && !document.querySelector('#codeerr').textContent), await p.evaluate(() => [S.urlTag, S.ph, document.querySelector('#found').textContent, document.querySelector('#codeerr').textContent]))
  await p.fill('#code', 'PPPP3333'); await p.waitForTimeout(2300)
  await nameAndSave(p, 'bag')
  check('first tag of pack registered', await p.evaluate(() => S.step === 4 && __DB.codes['PPPP-3333'] === 'u1' && __DB.tags.some(t => t.tag_code === 'PK3AAAAA')), await p.evaluate(() => [S.step, __DB.codes['PPPP-3333'], __DB.tags.map(t => t.tag_code)]))
  await viaLink('PK3BBBBB'); await p.waitForTimeout(1500)
  check('second tag of my pack: no code, straight to naming', await p.evaluate(() => S.step === 2 && S.tag === 'PK3BBBBB' && !S.actCode), await p.evaluate(() => [S.step, S.tag, S.actCode]))
  await nameAndSave(p, 'keys')
  check('second tag registered without code', await p.evaluate(() => S.step === 4 && __DB.tags.some(t => t.tag_code === 'PK3BBBBB')), await p.evaluate(() => [S.step, __DB.tags.map(t => t.tag_code)]))
  await p.evaluate(() => { closeOnb(); openOnb() }); await p.waitForTimeout(600); await p.click('#tocode', F); await p.waitForTimeout(400)
  await p.fill('#code', 'PPPP3333'); await p.waitForTimeout(2300)
  await nameAndSave(p, 'umb')
  check('code alone uses the last tag left in the pack', await p.evaluate(() => S.step === 4 && __DB.tags.some(t => t.tag_code === 'PK3CCCCC')), await p.evaluate(() => [S.step, __DB.tags.map(t => t.tag_code), document.querySelector('#codeerr').textContent]))
  await p.evaluate(() => { closeOnb(); openOnb() }); await p.waitForTimeout(600); await p.click('#tocode', F); await p.waitForTimeout(400)
  await p.fill('#code', 'PPPP3333'); await p.waitForTimeout(1200)
  check('used-up pack code refused', /ถูกใช้/.test(await p.$eval('#codeerr', e => e.textContent)), await p.$eval('#codeerr', e => e.textContent))
  check('no page errors (4)', errs.length === 0, errs)

  // 5. Phone without NFC, a fresh 3-pack: code, pick the sticker number, name it; then the 2nd tag the same way with no code check failing
  ;({ p, errs } = await open('/'))
  await p.evaluate(() => { __DB.codes['QQQQ-4444'] = null; Object.assign(__DB.tagCodes, { NN4AAAAA: 'QQQQ-4444', NN4BBBBB: 'QQQQ-4444', NN4CCCCC: 'QQQQ-4444' }) })
  await login(p)
  await p.evaluate(() => openOnb()); await p.waitForTimeout(600); await p.click('#tocode', F); await p.waitForTimeout(400)
  await p.fill('#code', 'QQQQ4444'); await p.waitForTimeout(1500)
  await p.$eval('#pick button[data-tc=NN4BBBBB]', e => e.click()); await p.waitForTimeout(2300)
  check('picked tag goes on to naming', await p.evaluate(() => S.step === 2 && S.urlTag === 'NN4BBBBB'), await p.evaluate(() => [S.step, S.urlTag, document.querySelector('#codeerr').textContent]))
  await nameAndSave(p, 'bag')
  check('picked tag registered', await p.evaluate(() => S.step === 4 && __DB.codes['QQQQ-4444'] === 'u1' && __DB.tags.some(t => t.tag_code === 'NN4BBBBB')), await p.evaluate(() => [S.step, __DB.tags.map(t => t.tag_code)]))
  await p.evaluate(() => { closeOnb(); openOnb() }); await p.waitForTimeout(600); await p.click('#tocode', F); await p.waitForTimeout(400)
  await p.fill('#code', 'QQQQ4444'); await p.waitForTimeout(1500)
  check('used tag shown as used', await p.evaluate(() => document.querySelector('#pick button[data-tc=NN4BBBBB]').disabled), '')
  await p.$eval('#pick button[data-tc=NN4CCCCC]', e => e.click()); await p.waitForTimeout(2300)
  await nameAndSave(p, 'keys')
  check('second picked tag registered', await p.evaluate(() => __DB.tags.some(t => t.tag_code === 'NN4CCCCC')), '')
  // no NFC on the tap screen: a real "taken" button, no demo "wrong tag" button
  await p.evaluate(() => { closeOnb(); R.ctx = ''; nav('tap', ST.items[0].id) }); await p.waitForTimeout(800)
  check('taken button instead of demo pair', await p.evaluate(() => { const d = document.querySelector('#scr .demo'), b = document.querySelector('#scr .afoot [data-act=simok]'); return getComputedStyle(d).display !== 'none' && getComputedStyle(b).display !== 'none' && /ไม่ต้องแตะ/.test(b.textContent) && !document.querySelector('#scr [data-act=simbad]') && !/ตัวอย่าง/.test(d.textContent) }), await p.$eval('#scr .demo', e => e.textContent))
  await p.screenshot({ path: __dirname + '/out/tap-nonfc.png' })
  await p.$eval('#scr [data-act=simok]', e => e.click()); await p.waitForTimeout(600)
  check('taken without tapping', await p.evaluate(() => ST.items[0].mode === 'done' || ST.items[0].with), await p.evaluate(() => ST.items[0].mode))
  check('no page errors (5)', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
