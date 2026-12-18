import './admin.css'
import { supabase } from '../lib/supabase'
import qrcode from 'qrcode-generator'
import { tagBaseUrl, tagUrl } from '../lib/tags'

// Minimal Web NFC types (Chrome on Android only; not in TypeScript's DOM lib).
type NdefWriteOptions = { overwrite?: boolean; signal?: AbortSignal }
interface NdefReaderLike {
  write(message: { records: { recordType: string; data: string }[] }, options?: NdefWriteOptions): Promise<void>
  makeReadOnly(options?: { signal?: AbortSignal }): Promise<void>
}
declare global {
  interface Window { NDEFReader?: new () => NdefReaderLike }
}

type Row = {
  batch: string | null; tag_code: string; code: string; pack_size: number; written_at: string | null; created_at: string | null
  locked: boolean; claimed: boolean; pending: boolean
}
// One activation code per package: a 3-pack is 3 tags (each its own tag_code) sharing one code, printed for the envelope.
type Next = { tag_code: string; code: string; pack_no: number; pack_size: number }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const el = {
  gate: $<HTMLElement>('gate'), gateMsg: $<HTMLElement>('gatemsg'), tool: $<HTMLElement>('tool'),
  batch: $<HTMLInputElement>('batch'), lock: $<HTMLInputElement>('lock'), base: $<HTMLElement>('base'),
  baseWarn: $<HTMLElement>('basewarn'), start: $<HTMLButtonElement>('start'), stop: $<HTMLButtonElement>('stop'),
  status: $<HTMLElement>('status'), rows: $<HTMLElement>('rows'), count: $<HTMLElement>('count'), csv: $<HTMLButtonElement>('csv'),
  lockRow: $<HTMLElement>('lockrow'), manual: $<HTMLElement>('manual'), job: $<HTMLElement>('job'), url: $<HTMLInputElement>('url'),
  copy: $<HTMLButtonElement>('copy'), copyShort: $<HTMLButtonElement>('copyshort'), qr: $<HTMLElement>('qr'),
  actCode: $<HTMLElement>('actcode'), actLbl: $<HTMLElement>('actlbl'), done: $<HTMLButtonElement>('done'),
  size: $<HTMLSelectElement>('packsize'), view: $<HTMLSelectElement>('view'), batches: $<HTMLDataListElement>('batches'),
  listNote: $<HTMLElement>('listnote'), pendingCount: $<HTMLElement>('pendingcount'),
}

/** Android Chrome writes tags from the page; iPhone (no Web NFC) gets a link to write with the NFC Tools app. */
const webNfc = () => typeof window.NDEFReader === 'function'

/** Every tag of every batch from the server (newest first). The list and CSV show `shown()`, a filter of it. */
let all: Row[] = []
/** true when the database does not have admin_tags yet (SQL not run): only the typed batch can be listed. */
let legacy = false
let abort: AbortController | null = null

const setStatus = (kind: '' | 'ok' | 'err' | 'wait', text: string, big?: string) => {
  el.status.className = `card status ${kind}`
  el.status.textContent = text
  if (big) {
    const b = document.createElement('span')
    b.className = 'big'
    b.textContent = big
    el.status.append(b)
  }
}

const gate = (msg: string) => {
  el.gateMsg.textContent = msg
  el.gate.hidden = false
  el.tool.hidden = true
}

const isTemporaryBase = (base: string) =>
  !import.meta.env.VITE_TAG_BASE_URL || /localhost|127\.0\.0\.1|netlify\.app|pages\.dev/.test(base)

const statusText = (r: Row) => r.pending ? 'ยังไม่กดเขียนเสร็จ' : r.claimed ? 'เปิดใช้แล้ว' : r.locked ? 'ล็อกแล้ว' : 'ไม่ล็อก'
const shown = () => el.view.value ? all.filter(r => r.batch === el.view.value) : all
const writtenIn = (batch: string) => all.filter(r => r.batch === batch && !r.pending).length

const renderView = () => {
  const names = [...new Set(all.map(r => r.batch).filter((b): b is string => !!b))]
  const keep = el.view.value
  const opt = (value: string, text: string) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o }
  el.view.replaceChildren(opt('', `ทุกล็อต (${all.length})`), ...names.map(b => opt(b, `${b} (${all.filter(r => r.batch === b).length})`)))
  el.view.value = names.includes(keep) ? keep : ''
  el.view.disabled = legacy
  el.batches.replaceChildren(...names.map(b => opt(b, b)))
}

const renderRows = () => {
  const list = shown()
  el.count.textContent = String(list.length)
  const pending = list.filter(r => r.pending).length
  el.pendingCount.hidden = !pending
  el.pendingCount.textContent = `ยังไม่กดเขียนเสร็จ ${pending} ชิ้น`
  el.rows.replaceChildren(...list.map((r, i) => {
    const tr = document.createElement('tr')
    if (r.pending) tr.className = 'pending'
    const td = (text: string, cls = '') => { const c = document.createElement('td'); c.textContent = text; if (cls) c.className = cls; tr.append(c); return c }
    td(String(list.length - i))
    const tag = td(r.tag_code, 'code')
    if (r.batch) { const b = document.createElement('small'); b.textContent = `ล็อต ${r.batch}`; tag.append(b) }
    td(r.code, 'code')
    const st = td(statusText(r))
    if (r.pending) {
      const btn = document.createElement('button')
      btn.className = 'btn ghost xs'
      btn.textContent = webNfc() ? 'ยืนยันว่าเขียนแล้ว' : 'ทำต่อ'
      btn.addEventListener('click', () => (webNfc() ? confirmPending(r) : resumeJob(r)))
      st.append(btn)
    }
    return tr
  }))
}

const render = () => { renderView(); renderRows() }

const batchName = () => el.batch.value.trim().toUpperCase()
const packSize = () => Number(el.size.value) || 1
const packText = (n: Next) => n.pack_size > 1 ? `ซอง ${n.code} · ชิ้นที่ ${n.pack_no}/${n.pack_size}` : `ซอง ${n.code}`
const doneText = (n: Next) => n.pack_size > 1 && n.pack_no < n.pack_size
  ? `ชิ้นที่ ${n.pack_no}/${n.pack_size} ของซองนี้เขียนแล้ว · แตะแท็กชิ้นต่อไปของซองเดียวกัน · เลขเปิดใช้งานของซอง`
  : `ซองนี้ครบ ${n.pack_size} ชิ้นแล้ว · พิมพ์เลขเปิดใช้งานนี้ใส่ซอง`

const isMissingFn = (e: { code?: string; message?: string }) => e.code === 'PGRST202' || /could not find the function/i.test(e.message ?? '')

/** Loads every tag from the server. Falls back to the old per-batch list if the new SQL has not been run yet. */
const loadTags = async () => {
  if (!supabase) return
  const { data, error } = await supabase.rpc('admin_tags', { p_batch: null })
  if (!error && data) {
    legacy = false
    all = data as Row[]
  } else if (error && isMissingFn(error)) {
    legacy = true
    const b = batchName()
    const old = b ? await supabase.rpc('admin_batch', { p_batch: b }) : { data: [], error: null }
    if (old.error || !old.data) return
    all = (old.data as Omit<Row, 'batch' | 'created_at' | 'pending'>[])
      .map(r => ({ ...r, batch: b, created_at: r.written_at, pending: false })).reverse()
  } else return
  el.listNote.hidden = !legacy
  render()
}

/** Puts a row the phone just wrote at the top (replacing its pending copy) without waiting for the server. */
const addWritten = (n: Next, batch: string, locked: boolean) => {
  const old = all.find(r => r.tag_code === n.tag_code)
  all = [{ batch, tag_code: n.tag_code, code: n.code, pack_size: n.pack_size, written_at: new Date().toISOString(),
    created_at: old?.created_at ?? null, locked, claimed: false, pending: false }, ...all.filter(r => r !== old)]
  render()
}

const errorText = (e: unknown): string => {
  const name = (e as { name?: string })?.name
  const msg = String((e as { message?: string })?.message ?? e)
  if (name === 'NotAllowedError') return 'ยังไม่ได้อนุญาตให้ใช้ NFC กดอนุญาตแล้วลองใหม่'
  if (name === 'NotSupportedError') return 'แท็กนี้เขียนไม่ได้ หรือถูกล็อกไว้แล้ว ใช้แท็กเปล่าชิ้นอื่น'
  if (name === 'NetworkError') return 'แตะไม่นิ่งพอ ลองแตะค้างไว้ใหม่อีกครั้ง'
  if (/not_admin/.test(msg)) return 'บัญชีนี้ไม่ใช่ทีมงาน'
  return 'เขียนไม่สำเร็จ ลองแตะใหม่อีกครั้ง'
}

const writeLoop = async () => {
  if (!supabase) return
  const Reader = window.NDEFReader
  if (!Reader) { setStatus('err', 'อุปกรณ์นี้เขียน NFC ผ่านเว็บไม่ได้ ต้องใช้ Chrome บนมือถือ Android'); return }
  const batch = batchName()
  if (!batch) { setStatus('err', 'ตั้งชื่อล็อตก่อนเริ่ม'); el.batch.focus(); return }
  const lock = el.lock.checked
  if (lock && isTemporaryBase(tagBaseUrl()) && !confirm('โดเมนยังเป็นของชั่วคราว ถ้าล็อกแล้วจะแก้ไม่ได้อีก ยืนยันจะล็อกหรือไม่')) return

  abort = new AbortController()
  const { signal } = abort
  el.start.hidden = true
  el.stop.hidden = false
  el.batch.disabled = el.lock.disabled = el.size.disabled = true
  const reader = new Reader()

  try {
    while (!signal.aborted) {
      const next = await supabase.rpc('admin_next_tag', { p_batch: batch, p_size: packSize() })
      if (next.error) throw next.error
      const pair = (next.data as Next[])[0]
      const url = tagUrl(pair.tag_code)
      setStatus('wait', `แตะแท็กเปล่าชิ้นที่ ${writtenIn(batch) + 1} ของล็อตนี้ ค้างไว้ที่หลังมือถือ · เลขแท็ก ${pair.tag_code} (${packText(pair)}) · พิมพ์เลขแท็กนี้บนสติกเกอร์ชิ้นนี้ด้วย ลูกค้าที่ไม่มี NFC ใช้เลขนี้เลือกแท็ก`)
      try {
        await reader.write({ records: [{ recordType: 'url', data: url }] }, { overwrite: true, signal })
        if (lock) {
          setStatus('wait', 'เขียนแล้ว แตะค้างไว้อีกนิด กำลังล็อกชิป…')
          await reader.makeReadOnly({ signal })
        }
      } catch (e) {
        if (signal.aborted) break
        setStatus('err', errorText(e))
        await new Promise(r => setTimeout(r, 1800))
        continue
      }
      const mark = await supabase.rpc('admin_mark_written', { p_tag_code: pair.tag_code, p_locked: lock })
      if (mark.error) throw mark.error
      addWritten(pair, batch, lock)
      const full = pair.pack_no >= pair.pack_size
      navigator.vibrate?.(full ? [120, 80, 120] : 120)
      setStatus('ok', doneText(pair), pair.code)
      await new Promise(r => setTimeout(r, full ? 3200 : 1600))
    }
  } catch (e) {
    if (!signal.aborted) setStatus('err', errorText(e))
  } finally {
    abort = null
    el.start.hidden = false
    el.stop.hidden = true
    el.batch.disabled = el.lock.disabled = el.size.disabled = false
    if (signal.aborted) setStatus('', `หยุดแล้ว ล็อต ${batch} เขียนแล้ว ${writtenIn(batch)} ชิ้น`)
  }
}

let job: Next | null = null
let jobBatch = ''
const JOB_KEY = 'looply.admin.job'

/** Shows the link, QR and activation code for one tag. Saved so it survives Safari reloading the page after NFC Tools. */
const showJob = (n: Next, batch: string) => {
  job = n
  jobBatch = batch
  localStorage.setItem(JOB_KEY, JSON.stringify({ job: n, batch }))
  const url = tagUrl(n.tag_code)
  el.url.value = url
  el.actCode.textContent = n.code
  el.actLbl.textContent = `เลขเปิดใช้งานของซองนี้ (พิมพ์ใส่ซอง) · ${packText(n)}`
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  el.qr.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
  el.job.hidden = false
  el.start.hidden = true
  el.batch.disabled = el.size.disabled = true
  setStatus('wait', `ล็อต ${batch} · เลขแท็ก ${n.tag_code} (${packText(n)}): คัดลอกลิงก์ไปเขียนด้วย NFC Tools แล้วพิมพ์เลขแท็กนี้บนสติกเกอร์`)
  el.job.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const clearJob = () => {
  job = null
  localStorage.removeItem(JOB_KEY)
  el.job.hidden = true
  el.start.hidden = false
  el.batch.disabled = el.size.disabled = false
}

const manualNext = async () => {
  if (!supabase) return
  const batch = batchName()
  if (!batch) { setStatus('err', 'ตั้งชื่อล็อตก่อนเริ่ม'); el.batch.focus(); return }
  el.start.disabled = true
  try {
    const next = await supabase.rpc('admin_next_tag', { p_batch: batch, p_size: packSize() })
    if (next.error) throw next.error
    const n = (next.data as Next[])[0]
    if (!all.some(r => r.tag_code === n.tag_code)) {
      all = [{ batch, tag_code: n.tag_code, code: n.code, pack_size: n.pack_size, written_at: null, created_at: new Date().toISOString(),
        locked: false, claimed: false, pending: true }, ...all]
      render()
    }
    showJob(n, batch)
  } catch (e) {
    setStatus('err', errorText(e))
  } finally {
    el.start.disabled = false
  }
}

/** A pending tag from the list: open its link again to finish writing it (iPhone). */
const resumeJob = (r: Row) => {
  const before = all.filter(x => x.code === r.code && !x.pending).length
  showJob({ tag_code: r.tag_code, code: r.code, pack_no: Math.min(before + 1, r.pack_size), pack_size: r.pack_size }, r.batch ?? '')
}

/** A pending tag from the list: staff says it was already written (Android). */
const confirmPending = async (r: Row) => {
  if (!supabase) return
  if (!confirm(`แท็ก ${r.tag_code} เขียนลิงก์ลงชิปเรียบร้อยแล้วใช่ไหม`)) return
  const mark = await supabase.rpc('admin_mark_written', { p_tag_code: r.tag_code, p_locked: false })
  if (mark.error) { setStatus('err', errorText(mark.error)); return }
  await loadTags()
}

const copyText = async (text: string, btn: HTMLButtonElement) => {
  try { await navigator.clipboard.writeText(text) } catch {
    el.url.value = text; el.url.select(); document.execCommand('copy'); el.url.value = job ? tagUrl(job.tag_code) : ''
  }
  const was = btn.textContent
  btn.textContent = 'คัดลอกแล้ว ✓'
  setTimeout(() => { btn.textContent = was }, 1500)
}

const manualDone = async () => {
  if (!supabase || !job) return
  el.done.disabled = true
  try {
    const mark = await supabase.rpc('admin_mark_written', { p_tag_code: job.tag_code, p_locked: false })
    if (mark.error) throw mark.error
    addWritten(job, jobBatch, false)
    setStatus('ok', doneText(job), job.code)
    clearJob()
  } catch (e) {
    setStatus('err', errorText(e))
  } finally {
    el.done.disabled = false
  }
}

const csvCell = (v: unknown) => /[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? '')

const downloadCsv = async () => {
  await loadTags()
  const list = shown()
  if (!list.length) { setStatus('err', 'ยังไม่มีแท็กให้ดาวน์โหลด'); return }
  const head = ['no', 'batch', 'tag_code', 'url', 'activation_code', 'pack_size', 'status', 'locked', 'written_at']
  const lines = [...list].reverse().map((r, i) =>
    [i + 1, r.batch, r.tag_code, tagUrl(r.tag_code), r.code, r.pack_size ?? 1, statusText(r), r.locked, r.written_at ?? ''].map(csvCell).join(','))
  const blob = new Blob(['\uFEFF' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `looply-tags-${(el.view.value || 'all').replace(/[^\w-]+/g, '_')}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const init = async () => {
  if (!supabase) return gate('ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล')
  const { data } = await supabase.auth.getSession()
  if (!data.session) return gate('เข้าสู่ระบบในแอปก่อน แล้วกลับมาที่หน้านี้')
  const probe = await supabase.rpc('admin_batch', { p_batch: '' })
  if (probe.error) return gate(/not_admin/.test(probe.error.message) ? `บัญชี ${data.session.user.email ?? ''} ยังไม่ได้เป็นทีมงาน` : 'ตรวจสิทธิ์ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง')
  const base = tagBaseUrl()
  el.base.textContent = base
  el.baseWarn.hidden = !isTemporaryBase(base)
  if (!webNfc()) {
    el.manual.hidden = false
    el.lockRow.hidden = true
    el.lock.checked = false
    el.start.textContent = 'สร้างแท็กชิ้นต่อไป'
    setStatus('', 'กด “สร้างแท็กชิ้นต่อไป” แล้วทำตามขั้นตอนเพื่อเขียนลิงก์ด้วยแอป NFC Tools')
  }
  el.tool.hidden = false
  el.batch.value = localStorage.getItem('looply.admin.batch') ?? ''
  el.size.value = localStorage.getItem('looply.admin.packsize') ?? '3'
  await loadTags()
  // iPhone can forget the saved batch name: carry on with the newest batch instead of an empty field
  if (!el.batch.value && all[0]?.batch) el.batch.value = all[0].batch
  const saved = localStorage.getItem(JOB_KEY)
  if (saved && !webNfc()) {
    try {
      const { job: n, batch } = JSON.parse(saved) as { job: Next; batch: string }
      const row = all.find(r => r.tag_code === n.tag_code)
      if (row && !row.pending) localStorage.removeItem(JOB_KEY)
      else showJob(n, batch)
    } catch { localStorage.removeItem(JOB_KEY) }
  }
}

let t = 0
el.batch.addEventListener('input', () => {
  localStorage.setItem('looply.admin.batch', batchName())
  if (!legacy) return
  clearTimeout(t)
  t = window.setTimeout(loadTags, 400)
})
el.view.addEventListener('change', renderRows)
el.size.addEventListener('change', () => localStorage.setItem('looply.admin.packsize', el.size.value))
el.start.addEventListener('click', () => (webNfc() ? writeLoop() : manualNext()))
el.copy.addEventListener('click', () => copyText(el.url.value, el.copy))
el.copyShort.addEventListener('click', () => copyText(el.url.value.replace(/^https?:\/\//, ''), el.copyShort))
el.done.addEventListener('click', manualDone)
el.stop.addEventListener('click', () => abort?.abort())
el.csv.addEventListener('click', downloadCsv)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !abort) loadTags() })
init()
