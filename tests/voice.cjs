// น้องลูป speaks her lines with the text (device Thai voice), stops when switched off, and the setting mutes her.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.addInitScript(() => {
    window.__spoken = []; window.__cancels = 0
    const fake = { getVoices: () => [{ name: 'Kanya', lang: 'th-TH', localService: true }], speak: u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 400) }, cancel: () => { window.__cancels++ }, addEventListener() {} }
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true })
    window.SpeechSynthesisUtterance = function (t) { this.text = t }
  })
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(1500)
  await p.evaluate(() => { window.__spoken = [] })
  await p.click('#scr .mas.live', { force: true }); await p.waitForTimeout(300)
  const tip = await p.evaluate(() => [window.__spoken.slice(-1)[0], (document.querySelector('#scr .mb') || {}).textContent])
  check('tapping home mascot speaks the tip shown', !!tip[0] && tip[0] === tip[1], tip)
  await p.evaluate(() => openOnb()); await p.waitForTimeout(3000)
  await p.evaluate(() => { window.__spoken = []; say('ทดสอบเสียงน้องลูป') }); await p.waitForTimeout(250)
  const s1 = await p.evaluate(() => [window.__spoken.includes('ทดสอบเสียงน้องลูป') ? 'ทดสอบเสียงน้องลูป' : window.__spoken, document.getElementById('bubble').classList.contains('talking')])
  check('onboarding line is spoken while text types', s1[0] === 'ทดสอบเสียงน้องลูป' && s1[1], s1)
  await p.waitForTimeout(2500)
  check('bubble stops talking when speech ends', await p.evaluate(() => !document.getElementById('bubble').classList.contains('talking')), '')
  const c0 = await p.evaluate(() => window.__cancels); await p.click('#guide'); await p.waitForTimeout(300)
  check('switching น้องลูป off stops her voice', await p.evaluate(c => window.__cancels > c, c0), '')
  await p.click('#guide'); await p.waitForTimeout(5000); await p.click('#back'); await p.waitForTimeout(300)
  await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  await p.click('[data-act=vtog]', { force: true }); await p.waitForTimeout(200)
  await p.evaluate(() => { window.__spoken = []; openOnb(); say('ไม่ควรมีเสียง') }); await p.waitForTimeout(300)
  check('voice setting off keeps her silent', await p.evaluate(() => ST.voice === false && window.__spoken.length === 0), await p.evaluate(() => window.__spoken))
  const glass = await p.evaluate(() => getComputedStyle(document.getElementById('bubble')).backdropFilter || getComputedStyle(document.getElementById('bubble')).webkitBackdropFilter)
  check('speech bubble is glass', /blur/.test(glass), glass)
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
