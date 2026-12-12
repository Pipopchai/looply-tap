// Sign-up screen and staff menu. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.click('[data-act=gosignup]', F); await p.waitForTimeout(500)
  check('signup screen', await p.evaluate(() => R.name) === 'signup', await p.evaluate(() => R.name))
  const err = () => p.$eval('#serr', e => e.textContent)
  const submit = async () => { await p.click('[data-act=signup]', F); await p.waitForTimeout(300) }
  await submit(); check('needs nickname', /ชื่อที่ให้น้องลูปเรียก/.test(await err()), await err())
  await p.fill('#snick', 'พี'); await p.fill('#sname', 'สมชาย'); await submit(); check('needs full name', /นามสกุล/.test(await err()), await err())
  await p.fill('#sname', 'สมชาย ใจดี'); await p.fill('#sphone', '12345'); await submit(); check('bad phone', /เบอร์มือถือ/.test(await err()), await err())
  await p.fill('#sphone', '081-234-5678'); await p.fill('#sem', 'a@b.co'); await p.fill('#spw', 'goodpass1'); await p.fill('#spw2', 'goodpass2'); await submit()
  check('password mismatch', /ไม่ตรงกัน/.test(await err()), await err())
  await p.fill('#spw2', 'goodpass1'); await submit(); check('terms required', /ยอมรับ/.test(await err()), await err())
  await p.check('#sterms', F); await submit(); await p.waitForTimeout(500)
  const sent = await p.evaluate(() => __signups[0])
  check('sign-up sent with profile', sent && sent.email === 'a@b.co' && sent.options.data.phone === '0812345678' && sent.options.data.full_name === 'สมชาย ใจดี' && sent.options.data.terms_version && sent.options.data.marketing_opt_in === false, sent)
  check('confirm email message', /ส่งลิงก์ยืนยัน/.test(await err()), await err())
  // staff menu after login
  await p.click('[data-act=gologin]', F); await p.waitForTimeout(400)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500)
  check('staff menu entry', /เขียนแท็ก/.test(await p.$eval('#dNav', e => e.textContent)), await p.$eval('#dNav', e => e.textContent))
  await p.goto(BASE + '/privacy'); check('privacy page', /นโยบายความเป็นส่วนตัว/.test(await p.textContent('h1')), '')
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
