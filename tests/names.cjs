// น้องลูป calls the customer by their Thai nickname ("คุณ<name>!" clip, then the line); English names and the off switch get the line alone.
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const key = n => crypto.createHash('sha1').update(n.normalize('NFC')).digest('hex').slice(0, 16)
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.addInitScript(() => {
    const fake = { getVoices: () => [{ name: 'Kanya', lang: 'th-TH', localService: true }], speak: u => setTimeout(() => u.onend && u.onend(), 300), cancel() {}, addEventListener() {} }
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true })
    window.SpeechSynthesisUtterance = function (t) { this.text = t }
    window.__clips = []
    window.Audio = function () { this.paused = true; this.play = () => { this.paused = false; const my = this.src; if (!/^data:/.test(my)) window.__clips.push(my); setTimeout(() => { if (!this.paused && this.src === my) { this.paused = true; this.onended && this.onended() } }, 250); return Promise.resolve() }; this.pause = () => { this.paused = true } }
  })
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  await ctx.route('**/storage/v1/object/public/loop-names/**', r => r.fulfill({ status: 404, body: '' }))
  // her rotating tips (every 11 s) may also speak during a check; look at what follows the name clip
  const after = (c, k) => { const i = c.indexOf('/audio/names/' + k + '.mp3'); return i < 0 ? null : c[i + 1] || '' }
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(2500)

  const idx = await p.evaluate(async () => (await (await fetch('/audio/names/index.json')).json()).length)
  check('2625 nickname clips are listed', idx === 2625, idx)
  const k = await p.evaluate(async () => [await nameKey(nameNorm('คุณ ต้น ✨')), nameNorm('Ton'), nameNorm('ต้นTon'), nameNorm('จันทร์')])
  check('names are cleaned the same way as the clip files (no คุณ, spaces, emoji; Latin = none)', k[0] === key('ต้น') && k[1] === '' && k[2] === '' && k[3] === 'จันทร์', k)
  const hd = await p.evaluate(async k => (await fetch('/audio/names/' + k + '.mp3', { method: 'HEAD' })).headers.get('content-type'), key('มายด์'))
  check('a shipped name clip is served as audio', /audio/.test(hd || ''), hd)

  const greet = async (fresh = true) => { await p.evaluate(f => { if (f) greeted = false; window.__clips = []; nav('items'); }, fresh); await p.waitForTimeout(300); await p.evaluate(() => { window.__clips = []; back() }); await p.waitForTimeout(3200); return p.evaluate(() => window.__clips.slice()) }
  let c = await greet()
  check('home greets the signed-in user by name first (มายด์), then her line', /\/audio\/loop\/loop_\d+\.mp3/.test(after(c, key('มายด์')) || ''), c)
  c = await greet(false)
  check('the name greeting happens once per visit to the app', !c.some(x => x.includes('/audio/names/')), c)

  await p.evaluate(() => { ST.user = 'Ton'; syncName() }); c = await greet()
  check('an English nickname gets the line without a name', c.length >= 1 && !c.some(x => x.includes('/audio/names/')), c)
  await p.evaluate(() => { ST.user = 'ปุ๋ย'; return syncName() }); await p.evaluate(() => { ST.callName = false }); c = await greet()
  check('"น้องลูปเรียกชื่อ" off: no name', !c.some(x => x.includes('/audio/names/')), c)
  await p.evaluate(() => { ST.callName = true }); c = await greet()
  check('switched back on: ปุ๋ย is called by name', /loop_\d+\.mp3/.test(after(c, key('ปุ๋ย')) || ''), c)

  await p.evaluate(() => nav('account')); await p.waitForTimeout(400)
  check('settings show the name-calling switch', await p.evaluate(() => !!document.querySelector('[data-act=ctog][role=switch]')), '')
  await p.evaluate(() => nav('profile')); await p.waitForTimeout(400)
  await p.fill('#pnick', 'ภูมิ'); await p.evaluate(() => { window.__clips = [] }); await p.click('[data-act=namepv]'); await p.waitForTimeout(900)
  c = await p.evaluate(() => [window.__clips.slice(), $('#pnmsg').textContent])
  check('"ฟังเสียงชื่อ" plays the typed name then "ยินดีต้อนรับนะ!"', after(c[0], key('ภูมิ')) === '/audio/loop/loop_049.mp3', c)
  await p.fill('#pnick', 'Phum'); await p.evaluate(() => { window.__clips = [] }); await p.click('[data-act=namepv]'); await p.waitForTimeout(600)
  c = await p.evaluate(() => [window.__clips.slice(), $('#pnmsg').textContent])
  check('preview of an English name explains she will greet without it', !c[0].some(x => x.includes('/audio/names/')) && /ภาษาอังกฤษ/.test(c[1]), c)
  await p.fill('#pnick', 'ฉันทนา'); await p.evaluate(() => { window.__clips = []; window.__fn = [] }); await p.click('[data-act=namepv]'); await p.waitForTimeout(900)
  c = await p.evaluate(() => [window.__fn, window.__clips.slice(), $('#pnmsg').textContent])
  check('an unknown Thai name asks the server to make it once (name sent cleaned)', c[0].length === 1 && c[0][0][0] === 'loop-name' && c[0][0][1].name === 'ฉันทนา', c)
  check('...and until it exists she greets without a name', !c[1].some(x => x.includes('/audio/names/')) && /ยังไม่มีเสียงชื่อนี้/.test(c[2]), c)
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
