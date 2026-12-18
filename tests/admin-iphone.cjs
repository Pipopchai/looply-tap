// Staff tag writer on iPhone (no Web NFC): makes the code, shows the link to copy into NFC Tools, saves when done. Run against `npm run preview`.
const { chromium } = require('playwright')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const SESSION = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: { id: 'u1', email: 'staff@example.com', aud: 'authenticated', role: 'authenticated' } }
async function open(b, withNfc, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.addInitScript(s => { localStorage.setItem('looply.sb', JSON.stringify(s)) }, SESSION)
  if (withNfc) await ctx.addInitScript(() => { window.NDEFReader = function () { this.write = async () => {}; this.makeReadOnly = async () => {} } })
  if (opts.store) await ctx.addInitScript(st => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in st) localStorage.setItem(k, st[k]) } }, opts.store)
  const calls = []; let n = 0
  const tags = opts.tags || []
  await ctx.route('**/rest/v1/rpc/**', async r => {
    const fn = r.request().url().split('/rpc/')[1].split('?')[0]; const body = r.request().postDataJSON() || {}
    calls.push([fn, body])
    const json = fn === 'admin_next_tag' ? [{ tag_code: 'AB23CD4' + (n === 0 ? '5' : '6'), code: 'WXYZ-2345', pack_no: n + 1, pack_size: body.p_size }] : fn === 'admin_tags' ? tags : fn === 'admin_batch' ? [] : null
    if (fn === 'admin_mark_written') { n++; const t = tags.find(x => x.tag_code === body.p_tag_code); if (t) { t.pending = false; t.written_at = new Date().toISOString() } }
    if (opts.noTagsFn && fn === 'admin_tags') return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST202', message: 'Could not find the function public.admin_tags' }), headers: { 'access-control-allow-origin': '*' } })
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
  // Tags written earlier stay listed even when this phone forgot the batch name (iPhone clears it)
  const tags = [
    { batch: 'TEST 002', tag_code: '4SRGWQDC', code: 'MYRC-7G8A', pack_size: 1, written_at: '2026-12-17T15:25:36Z', created_at: '2026-12-17T14:46:44Z', locked: false, claimed: true, pending: false },
    { batch: 'TEST2', tag_code: '76B4ATPA', code: '5YC5-H4TR', pack_size: 1, written_at: null, created_at: '2026-12-17T14:44:59Z', locked: false, claimed: false, pending: true },
    { batch: 'TEST 001', tag_code: 'BWRPMWJV', code: 'A7N2-CVKT', pack_size: 1, written_at: '2026-12-16T12:38:28Z', created_at: '2026-12-16T12:36:11Z', locked: false, claimed: true, pending: false },
  ]
  p = await open(b, false, { tags })
  const listed = await p.textContent('#rows')
  check('empty batch name: every batch is still listed', (await p.textContent('#count')) === '3' && /MYRC-7G8A/.test(listed) && /A7N2-CVKT/.test(listed) && /ล็อต TEST 001/.test(listed), listed)
  check('batch name refilled with the newest batch', (await p.inputValue('#batch')) === 'TEST 002', await p.inputValue('#batch'))
  check('pending tag flagged', /ยังไม่กดเขียนเสร็จ 1 ชิ้น/.test(await p.textContent('#pendingcount')), await p.textContent('#pendingcount'))
  await p.selectOption('#view', 'TEST 001')
  check('filter by batch', (await p.textContent('#count')) === '1' && /A7N2-CVKT/.test(await p.textContent('#rows')), await p.textContent('#rows'))
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')])
  const csv = require('fs').readFileSync(await dl.path(), 'utf8')
  check('CSV has the tag and its activation code', /TEST 001,BWRPMWJV,[^,]+\/t\/BWRPMWJV,A7N2-CVKT/.test(csv), csv)
  await p.selectOption('#view', '')
  await p.click('tr.pending button'); await p.waitForTimeout(300)
  check('pending tag: "ทำต่อ" reopens its link and code', /\/t\/76B4ATPA$/.test(await p.inputValue('#url')) && (await p.textContent('#actcode')) === '5YC5-H4TR', await p.inputValue('#url'))
  await p.reload(); await p.waitForSelector('#tool:not([hidden])'); await p.waitForTimeout(500)
  check('job survives a reload (back from NFC Tools)', await p.isVisible('#job') && /\/t\/76B4ATPA$/.test(await p.inputValue('#url')), await p.inputValue('#url'))
  await p.click('#done'); await p.waitForTimeout(500)
  check('done clears the pending mark', (await p.textContent('#pendingcount').catch(() => '')) && await p.isHidden('#pendingcount') && !(await p.$('tr.pending')), '')
  await p.reload(); await p.waitForSelector('#tool:not([hidden])'); await p.waitForTimeout(400)
  check('finished job not reopened after reload', await p.isHidden('#job'), '')
  check('no page errors (list)', p.errs.length === 0, p.errs)
  await p.context().close()
  p = await open(b, false, { noTagsFn: true })
  check('old database: falls back with a note', await p.isVisible('#listnote'), '')
  await p.context().close()
  p = await open(b, true)
  check('Android: web writer kept (lock option, no NFC Tools steps)', await p.isHidden('#manual') && await p.isVisible('#lockrow') && /เริ่มเขียนแท็ก/.test(await p.textContent('#start')), '')
  check('no page errors (android)', p.errs.length === 0, p.errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
