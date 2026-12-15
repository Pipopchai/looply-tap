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

type Row = { tag_code: string; code: string; written_at: string; locked: boolean; claimed: boolean; pack_size: number }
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
  size: $<HTMLSelectElement>('packsize'),
}

/** Android Chrome writes tags from the page; iPhone (no Web NFC) gets a link to write with the NFC Tools app. */
const webNfc = () => typeof window.NDEFReader === 'function'

let rows: Row[] = []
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

const renderRows = () => {
  el.count.textContent = String(rows.length)
  el.rows.replaceChildren(...rows.map((r, i) => {
    const tr = document.createElement('tr')
    const cells = [String(i + 1), r.tag_code, r.code, r.claimed ? 'เปิดใช้แล้ว' : r.locked ? 'ล็อกแล้ว' : 'ไม่ล็อก']
    cells.forEach((c, j) => {
      const td = document.createElement('td')
      td.textContent = c
      if (j === 1 || j === 2) td.className = 'code'
      tr.append(td)
    })
    return tr
  }))
}

const batchName = () => el.batch.value.trim().toUpperCase()
const packSize = () => Number(el.size.value) || 1
const packText = (n: Next) => n.pack_size > 1 ? `ซอง ${n.code} · ชิ้นที่ ${n.pack_no}/${n.pack_size}` : `ซอง ${n.code}`
const doneText = (n: Next) => n.pack_size > 1 && n.pack_no < n.pack_size
  ? `ชิ้นที่ ${n.pack_no}/${n.pack_size} ของซองนี้เขียนแล้ว · แตะแท็กชิ้นต่อไปของซองเดียวกัน · เลขเปิดใช้งานของซอง`
  : `ซองนี้ครบ ${n.pack_size} ชิ้นแล้ว · พิมพ์เลขเปิดใช้งานนี้ใส่ซอง`

const loadBatch = async () => {
  const b = batchName()
  if (!b || !supabase) { rows = []; renderRows(); return }
  const { data, error } = await supabase.rpc('admin_batch', { p_batch: b })
  if (!error && data) { rows = data as Row[]; renderRows() }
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
      setStatus('wait', `แตะแท็กเปล่าชิ้นที่ ${rows.length + 1} ค้างไว้ที่หลังมือถือ · เลขแท็ก ${pair.tag_code} (${packText(pair)}) · พิมพ์เลขแท็กนี้บนสติกเกอร์ชิ้นนี้ด้วย ลูกค้าที่ไม่มี NFC ใช้เลขนี้เลือกแท็ก`)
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
      rows.push({ tag_code: pair.tag_code, code: pair.code, written_at: new Date().toISOString(), locked: lock, claimed: false, pack_size: pair.pack_size })
      renderRows()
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
    if (signal.aborted) setStatus('', `หยุดแล้ว เขียนไป ${rows.length} ชิ้นในล็อตนี้`)
  }
}

let job: Next | null = null

const manualNext = async () => {
  if (!supabase) return
  const batch = batchName()
  if (!batch) { setStatus('err', 'ตั้งชื่อล็อตก่อนเริ่ม'); el.batch.focus(); return }
  el.start.disabled = true
  try {
    const next = await supabase.rpc('admin_next_tag', { p_batch: batch, p_size: packSize() })
    if (next.error) throw next.error
    job = (next.data as Next[])[0]
    const url = tagUrl(job.tag_code)
    el.url.value = url
    el.actCode.textContent = job.code
    el.actLbl.textContent = `เลขเปิดใช้งานของซองนี้ (พิมพ์ใส่ซอง) · ${packText(job)}`
    const qr = qrcode(0, 'M')
    qr.addData(url)
    qr.make()
    el.qr.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
    el.job.hidden = false
    el.start.hidden = true
    el.batch.disabled = el.size.disabled = true
    setStatus('wait', `แท็กชิ้นที่ ${rows.length + 1} · เลขแท็ก ${job.tag_code} (${packText(job)}): คัดลอกลิงก์ไปเขียนด้วย NFC Tools แล้วพิมพ์เลขแท็กนี้บนสติกเกอร์`)
    el.job.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } catch (e) {
    setStatus('err', errorText(e))
  } finally {
    el.start.disabled = false
  }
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
    rows.push({ tag_code: job.tag_code, code: job.code, written_at: new Date().toISOString(), locked: false, claimed: false, pack_size: job.pack_size })
    renderRows()
    setStatus('ok', doneText(job), job.code)
    job = null
    el.job.hidden = true
    el.start.hidden = false
    el.batch.disabled = el.size.disabled = false
  } catch (e) {
    setStatus('err', errorText(e))
  } finally {
    el.done.disabled = false
  }
}

const downloadCsv = () => {
  const head = ['no', 'tag_code', 'url', 'activation_code', 'pack_size', 'locked', 'written_at']
  const lines = rows.map((r, i) => [i + 1, r.tag_code, tagUrl(r.tag_code), r.code, r.pack_size ?? 1, r.locked, r.written_at].join(','))
  const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `looply-tags-${batchName() || 'batch'}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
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
  loadBatch()
}

let t = 0
el.batch.addEventListener('input', () => {
  localStorage.setItem('looply.admin.batch', batchName())
  clearTimeout(t)
  t = window.setTimeout(loadBatch, 400)
})
el.size.addEventListener('change', () => localStorage.setItem('looply.admin.packsize', el.size.value))
el.start.addEventListener('click', () => (webNfc() ? writeLoop() : manualNext()))
el.copy.addEventListener('click', () => copyText(el.url.value, el.copy))
el.copyShort.addEventListener('click', () => copyText(el.url.value.replace(/^https?:\/\//, ''), el.copyShort))
el.done.addEventListener('click', manualDone)
el.stop.addEventListener('click', () => abort?.abort())
el.csv.addEventListener('click', downloadCsv)
init()
