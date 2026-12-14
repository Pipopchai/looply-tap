// Staff tag writer on iPhone (no Web NFC): makes the code, shows the link to copy into NFC Tools, saves when done. Run against `npm run preview`.
const { chromium } = require('playwright')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const SESSION = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: { id: 'u1', email: 'staff@example.com', aud: 'authenticated', role: 'authenticated' } }
async function open(b, withNfc) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.addInitScript(s => { localStorage.setItem('looply.sb', JSON.stringify(s)) }, SESSION)
  if (withNfc) await ctx.addInitScript(() => { window.NDEFReader = function () { this.write = async () => {}; this.makeReadOnly = async () => {} } })
  const calls = []; let n = 0
  await ctx.route('**/rest/v1/rpc/**', async r => {
    const fn = r.request().url().split('/rpc/')[1].split('?')[0]; const body = r.request().postDataJSON() || {}
    calls.push([fn, body])
    const json = fn === 'admin_next_tag' ? [{ tag_code: 'AB23CD4' + (n === 0 ? '5' : '6'), code: 'WXYZ-2345', pack_no: n + 1, pack_size: body.p_size }] : fn === 'admin_batch' ? [] : null
    if (fn === 'admin_mark_written') n++
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json), headers: { 'access-control-allow-origin': '*' } })
  })
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.calls = calls
  await p.goto(BASE + '/admin.html'); await p.waitForSelector('#tool:not([hidden])', { timeout: 8000 })
  return p
}
;(async () => {
  const b = await chromium.launch()
  let p = await open(b, false)
  check('iPhone: NFC Tools steps shown, lock option hidden', await p.isVisible('#manual') && await p.isHidden('#lockrow') && /สร้างแท็กชิ้นต่อไป/.test(await p.textContent('#start')), '')
  await p.click('#start'); await p.waitForTimeout(300)
  check('needs a batch name first', /ตั้งชื่อล็อต/.test(await p.textContent('#status')), await p.textContent('#status'))
  await p.fill('#batch', 'test-01'); await p.click('#start'); await p.waitForTimeout(500)
  const url = await p.inputValue('#url')
  check('shows the full tag link', /^https?:\/\/[^/]+\/t\/AB23CD45$/.test(url), url)
  check('asks for a 3-pack by default', p.calls.some(c => c[0] === 'admin_next_tag' && c[1].p_size === 3), p.calls)
  check('label says which package and piece', /ชิ้นที่ 1\/3/.test(await p.textContent('#actlbl')), await p.textContent('#actlbl'))
  check('shows the activation code and a QR', (await p.textContent('#actcode')) === 'WXYZ-2345' && !!(await p.$('#qr svg')), '')
  check('steps say not to lock test tags', /ห้ามกด Lock tag/.test(await p.textContent('#manual')), '')
  await p.click('#copy'); await p.waitForTimeout(200)
  check('copy puts the link on the clipboard', (await p.evaluate(() => navigator.clipboard.readText())) === url, '')
  await p.click('#copyshort'); await p.waitForTimeout(200)
  check('copy without https://', (await p.evaluate(() => navigator.clipboard.readText())) === url.replace(/^https?:\/\//, ''), '')
  check('nothing saved before "done"', !p.calls.some(c => c[0] === 'admin_mark_written'), p.calls)
  await p.click('#done'); await p.waitForTimeout(500)
  const mark = p.calls.find(c => c[0] === 'admin_mark_written')
  check('done saves it as written, not locked', mark && mark[1].p_tag_code === 'AB23CD45' && mark[1].p_locked === false, mark)
  check('row added, says write the next tag of the same package', (await p.textContent('#count')) === '1' && /WXYZ-2345/.test(await p.textContent('#status')) && /ชิ้นต่อไปของซองเดียวกัน/.test(await p.textContent('#status')) && await p.isHidden('#job'), await p.textContent('#status'))
  await p.click('#start'); await p.waitForTimeout(500)
  check('next tag: new tag number, same package code', /\/t\/AB23CD46$/.test(await p.inputValue('#url')) && (await p.textContent('#actcode')) === 'WXYZ-2345' && /ชิ้นที่ 2\/3/.test(await p.textContent('#actlbl')), await p.inputValue('#url'))
  check('no page errors (iphone)', p.errs.length === 0, p.errs)
  await p.context().close()
  p = await open(b, true)
  check('Android: web writer kept (lock option, no NFC Tools steps)', await p.isHidden('#manual') && await p.isVisible('#lockrow') && /เริ่มเขียนแท็ก/.test(await p.textContent('#start')), '')
  check('no page errors (android)', p.errs.length === 0, p.errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
