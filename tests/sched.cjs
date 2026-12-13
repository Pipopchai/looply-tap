// The schedule rules are written once and kept identical in the app and in push-due. This checks both copies match,
// then checks the rules: next time on the chosen days, nags, the silent "missed" step, and the notification buttons.
const fs = require('fs')
const grab = f => { const s = fs.readFileSync(f, 'utf8'); const a = s.indexOf('// <sched>'), b = s.indexOf('// </sched>'); return s.slice(a, b) }
const app = grab(__dirname + '/../public/legacy/app.js'), fn = grab(__dirname + '/../supabase/functions/push-due/index.ts')
let fail = 0; const check = (n, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : JSON.stringify(got)); if (!ok) fail++ }
check('app and push-due share the same schedule code', app === fn && app.length > 500, [app.length, fn.length])
const S = new Function(app + '; return {zparts, zonedToUtc, nextOcc, endOfDay, schedStep, schedAct}')()
const BKK = 'Asia/Bangkok', bkk = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h - 7, mi)
const iso = t => new Date(t).toISOString()
// 2026-12-14 is a Monday
check('zonedToUtc Bangkok', S.zonedToUtc(2026, 12, 14, 16, 45, BKK) === bkk(2026, 12, 14, 16, 45), '')
check('later today', S.nextOcc('16:45', 127, BKK, bkk(2026, 12, 14, 9, 0)) === bkk(2026, 12, 14, 16, 45), '')
check('after the time -> tomorrow', S.nextOcc('16:45', 127, BKK, bkk(2026, 12, 14, 16, 45)) === bkk(2026, 12, 15, 16, 45), '')
check('Friday evening, weekdays -> Monday', S.nextOcc('16:45', 62, BKK, bkk(2026, 12, 18, 17, 0)) === bkk(2026, 12, 21, 16, 45), iso(S.nextOcc('16:45', 62, BKK, bkk(2026, 12, 18, 17, 0))))
check('Saturday only', S.nextOcc('07:30', 64, BKK, bkk(2026, 12, 14, 8, 0)) === bkk(2026, 12, 19, 7, 30), '')
check('no days -> none', S.nextOcc('07:30', 0, BKK, Date.now()) === null && S.nextOcc('bad', 127, BKK, Date.now()) === null, '')
check('end of day', S.endOfDay(bkk(2026, 12, 14, 16, 45), BKK) === bkk(2026, 12, 15, 0, 0) - 1, '')
check('other zone (Tokyo)', S.nextOcc('08:00', 127, 'Asia/Tokyo', Date.UTC(2026, 11, 14, 0, 0)) === Date.UTC(2026, 11, 14, 23, 0), '')
// nags: count 2, gap 10 -> at time, +10, +20 (last), then silent missed step back to tomorrow
let it = { nag_step: 0, remind_at: '16:45', remind_days: 127, remind_tz: BKK }, t = bkk(2026, 12, 14, 16, 45), seen = []
for (let i = 0; i < 4; i++) { const r = S.schedStep(it, 2, 10, t); seen.push([r.say, r.last]); it = { ...it, ...r.set }; t = r.set.next_at }
check('nags 1,2,3(last) then silent', JSON.stringify(seen) === JSON.stringify([[1, false], [2, false], [3, true], [0, false]]), seen)
check('after missing: back to waiting for tomorrow', it.nag_step === 0 && it.mode === 'on' && it.next_at === bkk(2026, 12, 15, 16, 45) && !!it.missed_at, it)
check('no nags: one reminder then missed', S.schedStep({ nag_step: 0, remind_at: '16:45', remind_days: 127, remind_tz: BKK }, 0, 10, t).last === true, '')
const now = bkk(2026, 12, 14, 16, 50), row = { nag_step: 1, remind_at: '16:45', remind_days: 62, remind_tz: BKK }
const tk = S.schedAct(row, 'taken', now)
check('taken: done, next weekday', tk.mode === 'done' && tk.nag_step === 0 && tk.next_at === bkk(2026, 12, 15, 16, 45), tk)
check('tap long before the time keeps today\'s reminder', S.schedAct({ ...row, nag_step: 0, next_at: bkk(2026, 12, 14, 16, 45) }, 'taken', bkk(2026, 12, 14, 8, 0)).mode === 'on', '')
check('tap within 2 hours before counts for today', S.schedAct({ ...row, nag_step: 0, next_at: bkk(2026, 12, 14, 16, 45) }, 'taken', bkk(2026, 12, 14, 15, 0)).next_at === bkk(2026, 12, 15, 16, 45), '')
check('snooze: +10 minutes', S.schedAct(row, 'snooze', now).next_at === now + 600000, '')
const sk = S.schedAct(row, 'skip', now)
check('skip today: armed for next day', sk.mode === 'on' && sk.nag_step === 0 && sk.next_at === bkk(2026, 12, 15, 16, 45), sk)
check('skip countdown item: off', S.schedAct({ nag_step: 0 }, 'skip', now).mode === 'idle', '')
check('unknown act', S.schedAct(row, 'x', now) === null, '')
// push-due turns only the …_at fields into dates before writing: nag_step must stay a number (a 1 written as a date broke every claim)
{
  const src = fs.readFileSync(__dirname + '/../supabase/functions/push-due/index.ts', 'utf8')
  const lines = src.split('\n').filter(l => /^const (iso|isoAll) =/.test(l)).join('\n').replace(/: (unknown|string|Record<string, unknown>)/g, '')
  const isoAll = new Function(lines + '; return isoAll')()
  const out = isoAll({ mode: 'on', nag_step: 1, next_at: bkk(2026, 12, 14, 16, 55), pushed_at: bkk(2026, 12, 14, 16, 45), missed_at: null })
  check('push-due write: nag_step stays a number, times become ISO', out.nag_step === 1 && out.next_at === iso(bkk(2026, 12, 14, 16, 55)) && out.pushed_at === iso(bkk(2026, 12, 14, 16, 45)) && out.missed_at === null && out.mode === 'on', out)
}
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0)
