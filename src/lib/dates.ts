import type { DateVal } from './types'

export const TIMEZONES: Record<string, { abbr: string; offset: number; label: string }> = {
  'Asia/Kolkata': { abbr: 'IST', offset: 330, label: 'India · IST (UTC+5:30)' },
  'Asia/Dubai': { abbr: 'GST', offset: 240, label: 'Dubai · GST (UTC+4)' },
  'Asia/Singapore': { abbr: 'SGT', offset: 480, label: 'Singapore · SGT (UTC+8)' },
  'Europe/London': { abbr: 'GMT', offset: 0, label: 'London · GMT (UTC+0)' },
  'America/New_York': { abbr: 'EST', offset: -300, label: 'New York · EST (UTC−5)' },
  'America/Los_Angeles': { abbr: 'PST', offset: -480, label: 'Los Angeles · PST (UTC−8)' },
}

export const tzAbbr = (tz: string) => TIMEZONES[tz]?.abbr ?? tz
function offsetOf(tz:string,ms:number){
 const token=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'longOffset'}).formatToParts(ms).find(p=>p.type==='timeZoneName')?.value
 const m=/GMT([+-])(\d\d):(\d\d)/.exec(token??'')
 return m?(m[1]==='-'?-1:1)*(Number(m[2])*60+Number(m[3])):0
}
function civilTime(utc:number,tz:string){
 // PostgreSQL resolves ambiguous and skipped wall times using the standard offset.
 const before=offsetOf(tz,utc-DAY),after=offsetOf(tz,utc+DAY)
 const a=utc-before*60000,b=utc-after*60000
 if(before===after)return a
 if(offsetOf(tz,a)===before && offsetOf(tz,b)!==after)return a
 if(offsetOf(tz,b)===after && offsetOf(tz,a)!==before)return b
 return Math.max(a,b)
}

const DAY = 86_400_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Prototype clock: Monday, 16 November 2026, 9:00 am IST */
const demoDay = '2026-11-16'
const demoTime = Date.UTC(2026, 10, 16, 9, 0) - 330 * 60_000
export let TODAY = demoDay
export let NOW_MS = demoTime

// The store presents a single account or the demo at a time.
export function setAccountClock(timeZone?: string) {
  NOW_MS = timeZone ? Date.now() : demoTime
  TODAY = timeZone
    ? new Intl.DateTimeFormat('sv-SE', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(NOW_MS)
    : demoDay
}

const split = (date: string) => date.split('-').map(Number) as [number, number, number]
const dayIndex = (date: string) => {
  const [y, m, d] = split(date)
  return Date.UTC(y, m - 1, d) / DAY
}

export function addDays(date: string, n: number) {
  const [y, m, d] = split(date)
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10)
}
export const daysBetween = (a: string, b: string) => dayIndex(b) - dayIndex(a)
export const daysFromToday = (date: string) => daysBetween(TODAY, date)

const dowOf = (date: string) => {
  const [y, m, d] = split(date)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export const fmtDay = (date: string) => {
  const [, m, d] = split(date)
  return `${d} ${MONTHS[m - 1]}`
}
export const fmtDowDay = (date: string) => `${DOW[dowOf(date)]}, ${fmtDay(date)}`
export const fmtLong = (date: string) => {
  const [y, m, d] = split(date)
  return `${DOW_LONG[dowOf(date)]}, ${d} ${MONTHS_LONG[m - 1]} ${y}`
}
export const dateParts = (date: string) => {
  const [, m, d] = split(date)
  return { day: d, month: MONTHS[m - 1], dow: DOW[dowOf(date)] }
}

export function fmtTime(time: string) {
  const [h, mi] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return mi ? `${h12}:${String(mi).padStart(2, '0')} ${suffix}` : `${h12} ${suffix}`
}

/** "Thu, 19 Nov · 5 pm IST" or, for a date with no stated time, "Thu, 19 Nov" */
export function fmtDateVal(v: DateVal) {
  return v.time ? `${fmtDowDay(v.date)} · ${fmtTime(v.time)} ${tzAbbr(v.tz)}` : fmtDowDay(v.date)
}

export function toMs(v: DateVal, userTz: string) {
  const [y, m, d] = split(v.date)
  if (v.time) {
    const [h, mi] = v.time.split(':').map(Number)
    return civilTime(Date.UTC(y,m-1,d,h,mi),v.tz||userTz)
  }
  // A date without a time counts as the end of that day in the user's timezone.
  return civilTime(Date.UTC(y,m-1,d,23,59),userTz)
}

export function msToLocal(ms: number, tz: string) {
  const local = new Date(ms + offsetOf(tz,ms) * 60_000)
  const date = local.toISOString().slice(0, 10)
  const time = `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`
  return { date, time }
}

export function fmtMs(ms: number, tz: string) {
  const { date, time } = msToLocal(ms, tz)
  return `${fmtDowDay(date)} · ${fmtTime(time)} ${tzAbbr(tz)}`
}

export function localToMs(date: string, time: string, tz: string) {
  return toMs({ date, time, tz }, tz)
}

export function relative(date: string) {
  const n = daysFromToday(date)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

export const parseMonth = (s: string) => MONTHS.findIndex((m) => m.toLowerCase() === s.slice(0, 3).toLowerCase())

/** "19 Nov · 5 pm IST" or "20 Nov" */
export function fmtShortVal(v: DateVal) {
  return v.time ? `${fmtDay(v.date)} · ${fmtTime(v.time)} ${tzAbbr(v.tz)}` : fmtDay(v.date)
}
export function fmtMsShort(ms: number, tz: string) {
  const { date, time } = msToLocal(ms, tz)
  return `${fmtDay(date)} · ${fmtTime(time)} ${tzAbbr(tz)}`
}
