// loop-name: makes น้องลูป's "คุณ<name>!" clip for a Thai nickname the app has no clip for yet.
// Signed-in users only. The ElevenLabs key stays here (secret ELEVENLABS_API_KEY), never in the app.
// A clip is made once per spelling and kept in the public bucket loop-names/<key>.mp3.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const VOICE_ID = 'N5f7peHD8u829MLA8EfL' // "Nong Loop (Looply Tap)"
const MODEL_ID = 'eleven_v4'
const BUCKET = 'loop-names'
const PER_USER_PER_DAY = 3
const ALL_PER_DAY = 300

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Same rule as the app (nameNorm in public/legacy/app.js): Thai letters only, no "คุณ" prefix.
// Any Latin letter means no name clip: English spellings are read too unreliably.
export function nameNorm(raw: string): string {
  const s = String(raw ?? '').normalize('NFC')
  if (/[A-Za-z]/.test(s)) return ''
  const n = s.replace(/[^฀-๿]/g, '').replace(/^คุณ/, '')
  return n.length >= 1 && n.length <= 20 ? n : ''
}
async function nameKey(n: string) {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(n))
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const xi = Deno.env.get('ELEVENLABS_API_KEY')

  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: { user } } = await userClient.auth.getUser()
  if (!user) return json({ error: 'auth' }, 401)

  let body: { name?: string } = {}
  try { body = await req.json() } catch { /* empty */ }
  const n = nameNorm(body.name ?? '')
  if (!n) return json({ error: 'not_thai' }, 400)
  const key = await nameKey(n)
  const path = `${key}.mp3`
  const admin = createClient(url, service)
  const publicUrl = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl

  // already made (by anyone)?
  const head = await fetch(publicUrl, { method: 'HEAD' })
  if (head.ok) return json({ url: publicUrl, key })
  if (!xi) return json({ error: 'not_configured' }, 503)

  // keep credit use bounded
  const since = new Date(Date.now() - 864e5).toISOString()
  const mine = await admin.from('loop_name_gen').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since)
  const all = await admin.from('loop_name_gen').select('id', { count: 'exact', head: true }).gte('created_at', since)
  if ((mine.count ?? 0) >= PER_USER_PER_DAY || (all.count ?? 0) >= ALL_PER_DAY) return json({ error: 'limit' }, 429)

  const tts = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': xi, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: `[excited] คุณ${n}!`, model_id: MODEL_ID }),
  })
  if (!tts.ok) return json({ error: 'tts', status: tts.status }, 502)
  const audio = new Uint8Array(await tts.arrayBuffer())
  const up = await admin.storage.from(BUCKET).upload(path, audio, { contentType: 'audio/mpeg', cacheControl: '31536000', upsert: false })
  if (up.error && !/exists/i.test(up.error.message)) return json({ error: 'store' }, 500)
  await admin.from('loop_name_gen').insert({ user_id: user.id, name_key: key })
  return json({ url: publicUrl, key, made: true })
})
