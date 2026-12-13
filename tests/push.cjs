// Web Push: turning reminders on saves this phone's subscription, tapping a reminder opens the item, iPhone guide. Run against `npm run preview`.
const { chromium, devices } = require('playwright'); const fs = require('fs')
const BASE = process.env.APP_URL || 'http://localhost:4173'
const F = { force: true }; let fail = 0; let window_keyCalls = 0
const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
const ITEM = { id: 'it1', owner_id: 'u1', category: 'keys', name: 'กุญแจ', message: '', remind_every_min: 30, mode: 'idle', next_at: null, done_at: null, tag_id: null, created_at: 1 }
// a fake push service: permission starts "default", subscribe returns a fixed endpoint
const FAKE_PUSH = () => {
  let perm = 'default'; window.__permAsks = 0; let sub = null
  Object.defineProperty(Notification, 'permission', { get: () => perm, configurable: true })
  Notification.requestPermission = async () => { window.__permAsks++; perm = window.__permAnswer || 'granted'; return perm }
  const mkSub = () => ({ endpoint: 'https://push.example/ep1', toJSON: () => ({ endpoint: 'https://push.example/ep1', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { sub = null; window.__unsub = true; return true } })
  const pm = { getSubscription: async () => sub, subscribe: async o => { window.__subOpts = o; sub = mkSub(); return sub } }
  const reg = { pushManager: pm }
  Object.defineProperty(ServiceWorkerContainer.prototype, 'ready', { get: () => Promise.resolve(reg), configurable: true })
  ServiceWorkerContainer.prototype.getRegistration = async () => reg
  ServiceWorkerContainer.prototype.register = async () => reg
}
async function open(b, url, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 820 }, ...opts })
  await ctx.addInitScript(fs.readFileSync(__dirname + '/mock.js', 'utf8'))
  await ctx.addInitScript(it => { __DB.items.push(it) }, ITEM)
  await ctx.addInitScript(FAKE_PUSH)
  await ctx.route('**/supabase-js**', r => r.abort())
  await ctx.route('**/functions/v1/push-due', r => { window_keyCalls++; r.fulfill({ status: 200, body: JSON.stringify({ publicKey: Buffer.alloc(65, 4).toString('base64url') }), headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } }) })
  await ctx.route('**/auth/v1/health', r => r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }))
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message))
  await p.goto(BASE + url); await p.waitForTimeout(4500)
  return p
}
const login = async p => { await p.fill('#lem', 'a@b.co'); await p.fill('#lpw', 'goodpass1'); await p.click('[data-act=login]', F); await p.waitForTimeout(1500) }
const txt = p => p.evaluate(() => document.body.innerText)
;(async () => {
  const b = await chromium.launch()
  // Android / desktop Chrome
  let p = await open(b, '/')
  await login(p)
  check('no permission prompt just for logging in', await p.evaluate(() => __permAsks) === 0, await p.evaluate(() => __permAsks))
  await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  check('account offers to turn on reminders', /เตือนได้แม้ปิดแอป/.test(await txt(p)) && !(await p.isDisabled('[data-act=perm]')), '')
  await p.click('[data-act=perm]', F); await p.waitForTimeout(800)
  const subs = await p.evaluate(() => __DB.push_subs)
  check('subscription saved for this phone', subs.length === 1 && subs[0].endpoint === 'https://push.example/ep1' && subs[0].p256dh === 'P' && subs[0].user_id === 'u1', subs)
  check('uses the app push key', await p.evaluate(() => { const k = __subOpts.applicationServerKey; return __subOpts.userVisibleOnly === true && k instanceof Uint8Array && k.length === 65 }), '')
  check('public key fetched from the server', window_keyCalls === 1, window_keyCalls)
  check('row says it is on', /เปิดอยู่/.test(await txt(p)) && await p.isDisabled('[data-act=perm]'), '')
  check('toast confirms', /ปิดแอปไว้ก็ยังเตือน/.test(await txt(p)), '')
  await p.evaluate(() => { R.stack = []; R.name = 'home'; render() })
  await p.evaluate(() => askPerm()); await p.waitForTimeout(400)
  check('starting a reminder later does not ask again', await p.evaluate(() => __permAsks) === 1 && (await p.evaluate(() => __DB.push_subs.length)) === 1, await p.evaluate(() => __permAsks))
  await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  await p.click('[data-act=logout]', F); await p.waitForTimeout(300); await p.click('.cfm [data-v="1"]', F); await p.waitForTimeout(800)
  check('logging out removes this phone', (await p.evaluate(() => __DB.push_subs.length)) === 0 && await p.evaluate(() => window.__unsub === true), await p.evaluate(() => __DB.push_subs))
  check('no page errors (android)', p.errs.length === 0, p.errs)
  await p.context().close()

  // permission refused
  p = await open(b, '/')
  await p.evaluate(() => { window.__permAnswer = 'denied' })
  await login(p); await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  await p.click('[data-act=perm]', F); await p.waitForTimeout(600)
  check('refused: nothing saved and the row explains', (await p.evaluate(() => __DB.push_subs.length)) === 0 && /เปิดอนุญาตที่นั่น/.test(await txt(p)), await txt(p))
  await p.context().close()

  // tapping a reminder opens that item (the service worker opens /?item=<id>)
  p = await open(b, '/?item=it1')
  await login(p); await p.waitForTimeout(500)
  check('reminder link opens the item', await p.evaluate(() => R.name === 'item' && R.arg === 'it1'), await p.evaluate(() => [R.name, R.arg]))
  check('item id removed from the address', !/item=/.test(p.url()), p.url())
  await p.evaluate(() => { R.stack = []; R.name = 'home'; render() })
  await p.evaluate(() => { OPEN_ITEM = 'it1'; openPendingItem() }); await p.waitForTimeout(200)
  check('reminder tapped while the app is open opens the item', await p.evaluate(() => R.name === 'item'), await p.evaluate(() => R.name))
  check('no page errors (open item)', p.errs.length === 0, p.errs)
  await p.context().close()

  // iPhone in Safari (not added to the home screen)
  const { defaultBrowserType, ...iphone } = devices['iPhone 13']
  p = await open(b, '/', iphone)
  await login(p); await p.evaluate(() => nav('account')); await p.waitForTimeout(300)
  check('iPhone: asks to add to home screen first', /หน้าจอโฮมก่อน/.test(await txt(p)), '')
  await p.click('[data-act=iosguide]', F); await p.waitForTimeout(400)
  check('iPhone guide shows 6 steps', await p.evaluate(() => R.name) === 'iosguide' && (await p.$$('.steps li')).length === 6, await p.evaluate(() => R.name))
  await p.click('[data-act=legalback]', F); await p.waitForTimeout(300)
  check('guide goes back to settings', await p.evaluate(() => R.name) === 'account', await p.evaluate(() => R.name))
  check('no page errors (iphone)', p.errs.length === 0, p.errs)
  await b.close(); process.exit(fail ? 1 : 0)
})()
