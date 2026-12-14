// Every page's mascot is alive (moves on its own); confirmed item can be set again; demo sticker has no CSS filter (iOS white box).
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(4500)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', { force: true }); await p.waitForTimeout(1500)
  // watch a mascot for 13 s and record whether it changed pose, moved or hopped
  const lively = () => p.evaluate(async () => { const m = document.querySelector('#scr .mas.live:not(.hid)'); if (!m) return 'no live mascot'; const seen = new Set(); let moved = false
    for (let i = 0; i < 130; i++) { seen.add(m._p || 'idle'); const t = getComputedStyle(m).translate; if ((t && t !== 'none' && t !== '0px') || m.classList.contains('hop') || m.getAnimations().length > 1) moved = true; await new Promise(r => setTimeout(r, 100)) }
    return { poses: [...seen], moved } })
  for (const scr of ['home', 'items', 'account']) {
    await p.evaluate(s => { R.stack = []; R.name = s; R.arg = null; render() }, scr); await p.waitForTimeout(200)
    const r = await lively(); check(`${scr}: mascot moves on its own`, r.moved && r.poses.length > 1, r)
  }
  await p.evaluate(() => { ST.items.push({ id: 'x1', name: 'กุญแจ', cat: 'key', every: 30, mode: 'done', tagId: 'AAAA-1111' }); R.stack = []; R.name = 'item'; R.arg = 'x1'; render() }); await p.waitForTimeout(200)
  const r = await lively(); check('confirmed page: mascot jumps for joy', r.moved && r.poses.includes('jump'), r)
  await p.click('[data-act=again]', { force: true }); await p.waitForTimeout(300)
  check('set a new reminder after confirming', await p.evaluate(() => byId('x1').mode === 'idle' && !!document.querySelector('#gauge')), '')
  await p.evaluate(() => openOnb()); await p.waitForTimeout(800)
  check('glass tag shown, not dimmed', await p.evaluate(() => { const t = document.getElementById('tag3d'); return !!t && !t.style.filter && getComputedStyle(t).opacity === '1' }), '')
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
