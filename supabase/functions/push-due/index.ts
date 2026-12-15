// @ts-nocheck  (the shared <sched> block below is plain JS, kept identical to the app)
// push-due: sends น้องลูป's reminders as Web Push, so they arrive even when the app is closed.
// POST from pg_cron every minute (x-cron-key header, see migration 20261213050000_web_push.sql): sends what is due.
// POST {act, items, exp, sig} from a notification button (หยิบแล้ว / อีก 10 นาที / วันนี้ไม่ต้อง): signed by this function.
// GET returns only the public push key for the app. The key pair is made on first use and kept in Vault,
// so the private key never leaves the server. Optional secret: VAPID_SUBJECT (e.g. mailto:you@example.com).
// Deploy with "Verify JWT" OFF: the cron key and the signed buttons are checked here instead.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const MAX_ITEMS = 500
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// <sched> The same block is in public/legacy/app.js and here: keep them identical (tests/sched.cjs checks).
// Clock reminders: remind_at 'HH:MM' in remind_tz on the days in remind_days (bit 0 = Sunday … bit 6 = Saturday).
// At the time she reminds (step 1), then every nag_gap minutes up to nag_count more times, then one silent step marks it missed.
function zparts(ms, tz) {
  const p = {}
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms))) p[x.type] = +x.value || 0
  return p
}
function zonedToUtc(y, m, d, h, mi, tz) {
  const guess = Date.UTC(y, m - 1, d, h, mi)
  const off = (ms) => { const p = zparts(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 60000) * 60000 }
  let t = guess - off(guess)
  t = guess - off(t)
  return t
}
function nextOcc(at, days, tz, after) {
  const m = /^(\d\d):(\d\d)$/.exec(at || '')
  if (!m || !(days & 127)) return null
  const b = zparts(after, tz)
  for (let i = 0; i < 8; i++) {
    const dd = new Date(Date.UTC(b.year, b.month - 1, b.day + i))
    if (!((days >> dd.getUTCDay()) & 1)) continue
    const c = zonedToUtc(dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), +m[1], +m[2], tz)
    if (c > after) return c
  }
  return null
}
// first moment of the next local day: confirming or skipping covers the rest of today
function endOfDay(now, tz) { const p = zparts(now, tz); return zonedToUtc(p.year, p.month, p.day + 1, 0, 0, tz) - 1 }
// one due step of a clock reminder. Returns the new fields and the step to announce (0 = silent).
function schedStep(it, nagCount, nagGap, now) {
  const step = (it.nag_step || 0) + 1
  const total = 1 + nagCount
  if (step <= total) return { set: { mode: 'on', nag_step: step, next_at: now + nagGap * 60000 }, say: step, last: step === total }
  return { set: { mode: 'on', nag_step: 0, missed_at: now, next_at: nextOcc(it.remind_at, it.remind_days, it.remind_tz, now) }, say: 0, last: false }
}
function schedAct(it, act, now) {
  const tz = it.remind_tz || 'Asia/Bangkok'
  const nextDay = it.remind_at ? nextOcc(it.remind_at, it.remind_days, tz, endOfDay(now, tz)) : null
  // a tap long before the time (more than 2 hours) is not today's answer: the reminder stays as it is
  if (act === 'taken') return it.remind_at && !it.nag_step && it.next_at && +new Date(it.next_at) - now > 7200000 ? { mode: 'on', nag_step: 0 } : { mode: 'done', done_at: now, nag_step: 0, next_at: nextDay }
  if (act === 'snooze') return { next_at: now + 10 * 60000 }
  if (act === 'skip') return it.remind_at ? { mode: 'on', nag_step: 0, next_at: nextDay } : { mode: 'idle', nag_step: 0, next_at: null }
  return null
}
// </sched>

// only the time columns (…_at) hold milliseconds; nag_step and the rest stay numbers
const iso = (k: string, v: unknown) => (k.endsWith('_at') && typeof v === 'number' ? new Date(v).toISOString() : v)
const isoAll = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, iso(k, v)]))

async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))
  return btoa(String.fromCharCode(...s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

type Sb = ReturnType<typeof createClient>
async function vapid(sb: Sb) {
  const read = async () => { const { data } = await sb.rpc('push_vapid_get'); const r = Array.isArray(data) ? data[0] : data; return r && r.pub && r.priv ? r as { pub: string; priv: string } : null }
  let k = await read()
  if (!k) { const g = webpush.generateVAPIDKeys(); await sb.rpc('push_vapid_set', { p_pub: g.publicKey, p_priv: g.privateKey }); k = await read() }
  return k
}

const list = (names: string[]) => names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} และอีก ${names.length - 3} ชิ้น`
function message(names: string[], step: number, last: boolean) {
  const one = names.length === 1, n = list(names)
  if (step <= 1) return { title: one ? `อย่าลืม${n}ของคุณนะ!` : `อย่าลืมของ ${names.length} ชิ้นนะ!`, body: one ? 'ก่อนออกจากที่นี่ แตะ TAP เพื่อยืนยันหยิบแล้ว' : `${n} · แตะ TAP เพื่อยืนยันทีละชิ้น` }
  if (last) return { title: 'ครั้งสุดท้ายแล้วนะ', body: `เช็ก${one ? n : `ของ ${names.length} ชิ้น: ${n}`} ก่อนออกเลย!` }
  return { title: one ? `ยังไม่ได้แตะ${n}เลยนะ` : `ยังขาดอีก ${names.length} ชิ้น`, body: one ? 'แตะ TAP หรือกด “หยิบแล้ว” ได้เลย' : n }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  if (req.method === 'GET') {
    const k = await vapid(sb)
    if (!k) return new Response('no key', { status: 500, headers: CORS })
    return new Response(JSON.stringify({ publicKey: k.pub }), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } })
  }
  if (req.method !== 'POST') return new Response('method', { status: 405, headers: CORS })
  const k = await vapid(sb)
  if (!k) return json({ error: 'vapid keys missing' }, 500)
  const now = Date.now()

  // ---- a button on a notification ----
  const key = req.headers.get('x-cron-key') ?? ''
  if (!key) {
    let b: { act?: string; items?: string[]; exp?: number; sig?: string } = {}
    try { b = await req.json() } catch { /* empty */ }
    const ids = Array.isArray(b.items) ? b.items.slice(0, 20).map(String) : []
    if (!ids.length || !b.exp || b.exp < now || !b.sig || b.sig !== await hmac(k.priv, `${ids.join(',')}|${b.exp}`)) return json({ error: 'forbidden' }, 403)
    if (!['taken', 'snooze', 'skip'].includes(String(b.act))) return json({ error: 'act' }, 400)
    const { data: its } = await sb.from('items').select('id,remind_at,remind_days,remind_tz,nag_step,next_at').in('id', ids)
    let n = 0
    for (const it of its ?? []) {
      const set = schedAct(it, b.act, now)
      if (!set) continue
      const { error: e } = await sb.from('items').update({ ...isoAll(set), updated_at: new Date(now).toISOString() }).eq('id', it.id)
      if (e) console.error('push-due act', it.id, e.message); else n++
    }
    return json({ ok: n })
  }
  if ((await sb.rpc('push_cron_ok', { k: key })).data !== true) return json({ error: 'forbidden' }, 403)

  // ---- every minute: what is due ----
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:hello@looply.app', k.pub, k.priv)
  const { data: due, error } = await sb.from('items')
    .select('id,owner_id,name,mode,remind_every_min,remind_at,remind_days,remind_tz,nag_step,next_at,pushed_at')
    .or('mode.eq.on,and(mode.eq.done,remind_at.not.is.null)').lte('next_at', new Date(now).toISOString()).order('next_at').limit(MAX_ITEMS)
  if (error) return json({ error: error.message }, 500)

  const owners = [...new Set((due ?? []).map((i) => i.owner_id))]
  const prefs = new Map<string, { c: number; g: number }>()
  if (owners.length) {
    const { data: ps, error: pe } = await sb.from('user_profiles').select('user_id,nag_count,nag_gap').in('user_id', owners)
    if (pe) console.error('push-due prefs', pe.message)
    for (const p of ps ?? []) prefs.set(p.user_id, { c: p.nag_count ?? 2, g: p.nag_gap ?? 10 })
  }
  // owner -> items to announce now
  const outbox = new Map<string, { id: string; name: string; step: number; last: boolean }[]>()
  for (const it of due ?? []) {
    if (it.mode === 'done' && !it.remind_at) continue
    let set: Record<string, unknown>, say = 0, last = false
    if (it.remind_at) {
      const p = prefs.get(it.owner_id) ?? { c: 2, g: 10 }
      const r = schedStep(it, p.c, p.g, now)
      set = r.set; say = r.say; last = r.last
    } else {
      // countdown reminder: every remind_every_min until confirmed (as before)
      const step = Math.max(1, it.remind_every_min || 60) * 60000
      let next = new Date(it.next_at).getTime()
      while (next <= now) next += step
      set = { next_at: next }
      say = !(it.pushed_at && new Date(it.pushed_at) >= new Date(it.next_at)) ? 1 : 0
    }
    if (say) set.pushed_at = now
    // claim it (only if nobody moved next_at meanwhile), so each step is sent once
    const { data: claimed, error: ce } = await sb.from('items').update(isoAll(set)).eq('id', it.id).eq('next_at', it.next_at).select('id')
    if (ce) { console.error('push-due claim', it.id, ce.message); continue }
    if (!claimed || claimed.length === 0 || !say) continue
    const box = outbox.get(it.owner_id) ?? []
    box.push({ id: it.id, name: it.name, step: say, last })
    outbox.set(it.owner_id, box)
  }

  let sent = 0, gone = 0
  const api = Deno.env.get('SUPABASE_URL') + '/functions/v1/push-due'
  for (const [owner, items] of outbox) {
    const { data: subs } = await sb.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', owner)
    if (!subs?.length) continue
    const step = Math.max(...items.map((i) => i.step))
    const msg = message(items.map((i) => i.name), step, items.some((i) => i.last))
    const ids = items.map((i) => i.id)
    const exp = now + 24 * 3600000
    const payload = JSON.stringify({ ...msg, item: ids.length === 1 ? ids[0] : 'check', items: ids, tag: ids.length === 1 ? `item-${ids[0]}` : 'looply-check', api, exp, sig: await hmac(k.priv, `${ids.join(',')}|${exp}`) })
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 600, urgency: 'high' })
        sent++
        await sb.from('push_subs').update({ last_ok_at: new Date(now).toISOString() }).eq('id', s.id)
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) { await sb.from('push_subs').delete().eq('id', s.id); gone++ }
        else console.error('push failed', code, String(e).slice(0, 200))
      }
    }
  }
  // ---- someone who found an item wrote to its owner (finder chat) ----
  const { data: fm, error: fe } = await sb.rpc('finder_to_push')
  if (fe) console.error('push-due finder', fe.message)
  if (fm?.length) {
    await sb.rpc('finder_mark_pushed', { p_threads: fm.map((r: { thread_id: string }) => r.thread_id) })
    for (const r of fm as { thread_id: string; owner_id: string; item_name: string | null; n: number }[]) {
      const { data: subs } = await sb.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', r.owner_id)
      const payload = JSON.stringify({ title: `มีคนเจอ${r.item_name || 'ของ'}ของคุณ!`, body: r.n > 1 ? `ส่งข้อความมา ${r.n} ข้อความ แตะเพื่ออ่านในแอป` : 'ส่งข้อความมาหาคุณ แตะเพื่ออ่านในแอป', item: 'chat:' + r.thread_id, tag: 'chat-' + r.thread_id })
      for (const s of subs ?? []) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' }); sent++ }
        catch (e) {
          const code = (e as { statusCode?: number }).statusCode
          if (code === 404 || code === 410) { await sb.from('push_subs').delete().eq('id', s.id); gone++ }
          else console.error('push failed', code, String(e).slice(0, 200))
        }
      }
    }
  }
  // ---- one-off reminders ("เตือนครั้งเดียว"): sent once, the regular reminder is not touched ----
  const { data: od, error: oe } = await sb.from('items').select('id,owner_id,name,once_at')
    .lte('once_at', new Date(now).toISOString()).gt('once_at', new Date(now - 6 * 3600000).toISOString()).is('once_pushed_at', null).limit(MAX_ITEMS)
  if (oe) console.error('push-due once', oe.message)
  for (const it of od ?? []) {
    const { data: claimed } = await sb.from('items').update({ once_pushed_at: new Date(now).toISOString() }).eq('id', it.id).is('once_pushed_at', null).select('id')
    if (!claimed?.length) continue
    const { data: subs } = await sb.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', it.owner_id)
    const payload = JSON.stringify({ title: `ถึงเวลาแล้ว อย่าลืม${it.name}นะ!`, body: 'เตือนครั้งเดียวที่ตั้งไว้ แตะ TAP เมื่อเก็บแล้ว', item: it.id, tag: 'once-' + it.id })
    for (const s of subs ?? []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 1800, urgency: 'high' }); sent++ }
      catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) { await sb.from('push_subs').delete().eq('id', s.id); gone++ }
        else console.error('push failed', code, String(e).slice(0, 200))
      }
    }
  }
  // ---- someone tapped an item its owner marked lost ----
  const { data: lm, error: le } = await sb.rpc('lost_to_push')
  if (le) console.error('push-due lost', le.message)
  if (lm?.length) {
    await sb.rpc('lost_mark_pushed', { p_items: lm.map((r: { item_id: string }) => r.item_id) })
    for (const r of lm as { item_id: string; owner_id: string; item_name: string | null }[]) {
      const { data: subs } = await sb.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', r.owner_id)
      const payload = JSON.stringify({ title: `มีคนแตะ TAP ของ${r.item_name || 'ของ'}ที่คุณตามหา!`, body: 'คนที่เจออาจฝากข้อความไว้ แตะเพื่อเปิดในแอป', item: r.item_id, tag: 'lost-' + r.item_id })
      for (const s of subs ?? []) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' }); sent++ }
        catch (e) {
          const code = (e as { statusCode?: number }).statusCode
          if (code === 404 || code === 410) { await sb.from('push_subs').delete().eq('id', s.id); gone++ }
          else console.error('push failed', code, String(e).slice(0, 200))
        }
      }
    }
  }
  return json({ due: due?.length ?? 0, sent, gone, finder: fm?.length ?? 0, lost: lm?.length ?? 0, once: od?.length ?? 0 })
})
