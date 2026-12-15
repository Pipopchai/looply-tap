// Item page: own photo stays after reload, glass frame, tag number, red delete confirm, splash. Run against `npm run preview`.
const { chromium } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
// 2x2 red PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAeBQEBqnqVEQAAAABJRU5ErkJggg==', 'base64')
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 } })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  // keep the fake cloud between reloads, like a real account
  await ctx.addInitScript(() => { try { const d = sessionStorage.getItem('__DB'); if (d) window.__DB = JSON.parse(d) } catch (e) {} })
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(600)
  check('splash shows icon ring, wordmark and bar', await p.evaluate(() => ['.sp-loop', '.sp-word', '.sp-bar'].every(s => document.querySelector('#splash ' + s) || document.querySelector(s))), null)
  await p.waitForTimeout(3700)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500)
  // item with a tag number
  const ID = await p.evaluate(async () => { const it = { id: 777, cat: 'bag', name: 'กระเป๋าทดสอบ', photo: null, msg: '', every: 60, mode: 'idle', with: false, tagId: '', tagKind: 'url', tagCode: 'AB23CD45', actCode: 'AAAA-1111' }; ST.items.unshift(it); save(); await cloudCreate(it); R.stack = []; nav('item', it.id); return it.id })
  await p.waitForTimeout(600)
  check('tag number shown on item page', /AB23CD45/.test(await p.$eval('.dtl .tagno', e => e.textContent).catch(() => '')), null)
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=photo]', F)])
  await fc.setFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(900)
  const head = () => p.evaluate(() => { const i = document.querySelector('.dtl .hpic img'); return i ? [i.getAttribute('src').slice(0, 15), i.className, document.querySelector('.dtl .hpic').className] : null })
  let h = await head(); check('photo replaces category picture with glass frame', h && h[0].startsWith("data:image/jpe") && /uph/.test(h[1]) && /isph/.test(h[2]), h)
  check('photo uploaded to the account', await p.evaluate(() => (window.__up || []).length === 1 && /^https:/.test(__DB.items[0].photo_url || '')), null)
  await p.evaluate(() => { __DB.items.forEach(i => { i.mode = 'idle' }); sessionStorage.setItem('__DB', JSON.stringify(__DB)) })
  await p.reload(); await p.waitForTimeout(4300)
  await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500)
  await p.evaluate(id => { R.stack = []; nav('item', id) }, ID); await p.waitForTimeout(600)
  h = await head(); check('photo still there after leaving and coming back', h && h[0].startsWith('data:image/jpe') && /uph/.test(h[1]), h)
  await p.evaluate(() => { R.stack = []; nav('items') }); await p.waitForTimeout(600)
  check('list uses the photo too', await p.evaluate(() => [...document.querySelectorAll('img.uph')].some(i => i.src.startsWith('data:image/jpe'))), null)
  await p.evaluate(id => { R.stack = []; nav('item', id) }, ID); await p.waitForTimeout(600)
  await p.screenshot({ path: __dirname + '/out/photo-item.png' })
  // red delete confirm: cancel keeps, ok deletes
  await p.click('[data-act=del]', F); await p.waitForTimeout(400)
  check('delete asks with a red popup', await p.evaluate(() => !!document.querySelector('.cfm.red.on .cfm-ic') && /AB23CD45/.test(document.querySelector('#cfmD').textContent)), null)
  await p.screenshot({ path: __dirname + '/out/del-confirm.png' })
  await p.click('.cfm [data-v="0"]', F); await p.waitForTimeout(400)
  check('cancel keeps the item', await p.evaluate(id => !!byId(id) && !document.querySelector('.cfm'), ID), null)
  await p.click('[data-act=del]', F); await p.waitForTimeout(400); await p.click('.cfm [data-v="1"]', F); await p.waitForTimeout(600)
  check('ok deletes the item and its photo', await p.evaluate(id => !byId(id) && R.name === 'items' && !(JSON.parse(localStorage.getItem('looply.photos') || '{}')[id]) && (window.__rm || []).length === 1 && !__DB.items.length, ID), null)
  check('no page errors', errs.length === 0, errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
