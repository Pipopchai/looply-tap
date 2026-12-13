// push-due: sends น้องลูป's reminders as Web Push, so they arrive even when the app is closed.
// Called every minute by pg_cron (see migration 20261213050000_web_push.sql) with the x-cron-key header.
// GET returns only the public push key for the app. The key pair is made on first use and kept in Vault,
// so the private key never leaves the server. Optional secret: VAPID_SUBJECT (e.g. mailto:you@example.com).
// Deploy with "Verify JWT" OFF: the cron key is checked here instead.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const MAX_ITEMS = 500

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }

async function vapid(sb: ReturnType<typeof createClient>) {
  const read = async () => { const { data } = await sb.rpc('push_vapid_get'); const r = Array.isArray(data) ? data[0] : data; return r && r.pub && r.priv ? r as { pub: string; priv: string } : null }
  let k = await read()
  if (!k) { const g = webpush.generateVAPIDKeys(); await sb.rpc('push_vapid_set', { p_pub: g.publicKey, p_priv: g.privateKey }); k = await read() }
  return k
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  if (req.method === 'GET') {
    const k = await vapid(sb)
    if (!k) return new Response('no key', { status: 500, headers: CORS })
    return new Response(JSON.stringify({ publicKey: k.pub }), { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } })
  }
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  const key = req.headers.get('x-cron-key') ?? ''
  const ok = key && (await sb.rpc('push_cron_ok', { k: key })).data === true
  if (!ok) return new Response('forbidden', { status: 403 })

  const k = await vapid(sb)
  if (!k) return new Response('vapid keys missing', { status: 500 })
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:hello@looply.app', k.pub, k.priv)

  const now = new Date()
  const { data: due, error } = await sb.from('items')
    .select('id,owner_id,category,name,remind_every_min,next_at,pushed_at')
    .eq('mode', 'on').lte('next_at', now.toISOString()).order('next_at').limit(MAX_ITEMS)
  if (error) return new Response(error.message, { status: 500 })

  let sent = 0, gone = 0
  const subsByUser = new Map<string, { id: string; endpoint: string; p256dh: string; auth: string }[]>()
  for (const it of due ?? []) {
    // Already sent for this time (e.g. an old copy of the app wrote back an older next_at): just move it forward.
    const already = !!it.pushed_at && new Date(it.pushed_at) >= new Date(it.next_at)
    // Next reminder: same rule as the app (keep adding the interval until it is in the future).
    const step = Math.max(1, it.remind_every_min || 60) * 60000
    let next = new Date(it.next_at).getTime()
    while (next <= now.getTime()) next += step
    // Claim this reminder (only if nobody moved next_at meanwhile), so it is sent once.
    const { data: claimed } = await sb.from('items')
      .update(already ? { next_at: new Date(next).toISOString() } : { next_at: new Date(next).toISOString(), pushed_at: now.toISOString() })
      .eq('id', it.id).eq('next_at', it.next_at).select('id')
    if (!claimed || claimed.length === 0 || already) continue

    if (!subsByUser.has(it.owner_id)) {
      const { data: subs } = await sb.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', it.owner_id)
      subsByUser.set(it.owner_id, subs ?? [])
    }
    const payload = JSON.stringify({
      title: `อย่าลืม${it.name}ของคุณ`,
      body: 'ก่อนออกจากที่นี่ แตะ TAP เพื่อยืนยันหยิบแล้ว',
      item: it.id,
      tag: `item-${it.id}`,
    })
    for (const s of subsByUser.get(it.owner_id)!) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 600, urgency: 'high' })
        sent++
        await sb.from('push_subs').update({ last_ok_at: now.toISOString() }).eq('id', s.id)
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) { await sb.from('push_subs').delete().eq('id', s.id); gone++ }
        else console.error('push failed', code, String(e).slice(0, 200))
      }
    }
  }
  return new Response(JSON.stringify({ due: due?.length ?? 0, sent, gone }), { headers: { 'Content-Type': 'application/json' } })
})
