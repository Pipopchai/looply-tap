// น้องลูป speaks her lines with the text (recorded clips, else the device Thai voice), stops when switched off, and the setting mutes her.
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
    window.__clips = []; window.__paused = 0
    window.Audio = function (src) { this.src = src; this.paused = true; this.play = () => { this.paused = false; const my = this.src; if (!/^data:/.test(my)) window.__clips.push(my); setTimeout(() => { if (!this.paused && this.src === my) { this.paused = true; this.onended && this.onended() } }, 400); return Promise.resolve() }; this.pause = () => { if (!this.paused) window.__paused++; this.paused = true } }
  })
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(1500)
  await p.evaluate(() => { window.__clips = []; nav('items') }); await p.waitForTimeout(1600)
  const arr = await p.evaluate(() => { const m = document.querySelector('#scr .mas.live:not(.hid)'); const t = m && bubbleOf(m).textContent; const c = t && clipOf(t); return [window.__clips[0], c && '/audio/loop/loop_' + c[0] + '.mp3', t] })
  check('arriving on a page, she says its line aloud without a tap', !!arr[0] && arr[0] === arr[1], arr)
  await p.evaluate(() => { window.__clips = []; tipSaid = 0; window.__tick = () => {} }); await p.waitForTimeout(11800)
  check('her rotating tip is spoken too', await p.evaluate(() => window.__clips.length >= 1), await p.evaluate(() => window.__clips))
  await p.evaluate(() => back()); await p.waitForTimeout(600)
  await p.evaluate(() => { window.__spoken = []; window.__clips = [] })
  await p.click('#scr .mas.live', { force: true }); await p.waitForTimeout(300)
  const tip = await p.evaluate(() => { const t = (document.querySelector('#scr .mb') || {}).textContent; const c = clipOf(t); return [window.__clips.slice(-1)[0], c && '/audio/loop/loop_' + c[0] + '.mp3', t] })
  check('tapping home mascot plays the recorded clip of the tip shown', !!tip[0] && tip[0] === tip[1], tip)
  const all = await p.evaluate(async () => { const bad = []; for (const [t, [n]] of Object.entries(VOICE_CLIPS)) { const r = await fetch('/audio/loop/loop_' + n + '.mp3', { method: 'HEAD' }); if (!r.ok) bad.push(n) } return [Object.keys(VOICE_CLIPS).length, bad] })
  check('all 89 voice clips are served', all[0] === 89 && all[1].length === 0, all)
  const al = await p.evaluate(() => [clipOf('TAP นี้ผูกกับ “กุญแจบ้าน” อยู่แล้วนะ'), clipOf('“กระเป๋า” ชื่อน่ารักดี'), clipOf('เรียบร้อย โอ๋!')].map(x => x && x[0]))
  check('lines with a name use the generic clip', al.join() === '020,026,051', al)
  await p.evaluate(() => { window.__clips = []; say('เลือกหมวดก่อนนะ') }); await p.waitForTimeout(200)
  check('a scripted line plays its clip, not the device voice', await p.evaluate(() => window.__clips[0] === '/audio/loop/loop_024.mp3' && document.getElementById('bubble').classList.contains('talking')), await p.evaluate(() => window.__clips))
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
  await p.evaluate(() => { window.__clips = []; say('เลือกหมวดก่อนนะ') }); await p.waitForTimeout(200)
  check('voice setting off also mutes recorded clips', await p.evaluate(() => window.__clips.length === 0), await p.evaluate(() => window.__clips))
  const glass = await p.evaluate(() => getComputedStyle(document.getElementById('bubble')).backdropFilter || getComputedStyle(document.getElementById('bubble')).webkitBackdropFilter)
  check('speech bubble is glass', /blur/.test(glass), glass)
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
