import type { Extracted, Item } from './supabase'

const pad = (n: number) => String(n).padStart(2, '0')
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localDateTime = (d: Date) => `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`
const icon = { event: '🎉', task: '📝', reminder: '⏰' }

function parse(s?: string) {
  const m = s && /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s)
  if (!m) return null
  return { d: new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)), allDay: m[4] === undefined }
}

export const itemsToExtracted = (items: Item[]): Extracted[] => items.map(i => {
  const s = i.starts_at ? new Date(i.starts_at) : null
  const e = i.ends_at ? new Date(i.ends_at) : null
  return {
    kind: i.kind, title: i.title, description: i.description ?? undefined, location: i.location ?? undefined,
    all_day: i.all_day,
    starts_at: s ? (i.all_day ? localDate(s) : localDateTime(s)) : undefined,
    ends_at: e ? localDateTime(e) : undefined,
  }
})

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const icsDT = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const icsD = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

export function toIcs(items: Extracted[]) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Satchel//School organiser//EN', 'CALSCALE:GREGORIAN']
  let n = 0
  for (const it of items) {
    const p = parse(it.starts_at)
    if (!p) continue
    const allDay = !!it.all_day || p.allDay
    const endP = parse(it.ends_at)
    const end = allDay ? new Date(p.d.getFullYear(), p.d.getMonth(), p.d.getDate() + 1) : (endP?.d ?? new Date(p.d.getTime() + 3600_000))
    out.push('BEGIN:VEVENT', `UID:${Date.now()}-${n++}@satchel`, `DTSTAMP:${stamp}`,
      allDay ? `DTSTART;VALUE=DATE:${icsD(p.d)}` : `DTSTART:${icsDT(p.d)}`,
      allDay ? `DTEND;VALUE=DATE:${icsD(end)}` : `DTEND:${icsDT(end)}`,
      `SUMMARY:${esc(`${icon[it.kind]} ${it.title}`)}`)
    if (it.location) out.push(`LOCATION:${esc(it.location)}`)
    if (it.description) out.push(`DESCRIPTION:${esc(it.description)}`)
    out.push('END:VEVENT')
  }
  out.push('END:VCALENDAR')
  return { text: out.join('\r\n'), count: n }
}

export function downloadIcs(items: Extracted[]) {
  const { text } = toIcs(items)
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = 'satchel.ics'; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* WhatsApp's share page mangles 4-byte emoji (surrogate pairs) in the URL but keeps BMP symbols,
   so the link version only uses those; the clipboard copy keeps the full emoji. */
const safeIcon = { event: '⭐', task: '✅', reminder: '⏰' }
const stripAstral = (s: string) => s.replace(/[\u{10000}-\u{10FFFF}]/gu, '').replace(/\s{2,}/g, ' ').trim()

export function whatsappText(items: Extracted[], safe = false) {
  const day = (s?: string) => { const p = parse(s); return p ? p.d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + (p.allDay ? '' : ' ' + p.d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) : 'TBC' }
  const sorted = [...items].sort((a, b) => (parse(a.starts_at)?.d.getTime() ?? Infinity) - (parse(b.starts_at)?.d.getTime() ?? Infinity))
  const lines = sorted.map(i => {
    const title = safe ? stripAstral(i.title) : i.title
    const loc = i.location ? ` (${safe ? stripAstral(i.location) : i.location})` : ''
    return `${(safe ? safeIcon : icon)[i.kind]} ${day(i.starts_at)} – ${title}${loc}`
  })
  return `${safe ? '✨' : '🎒'} School stuff, sorted by Satchel:\n\n${lines.join('\n')}`
}

export async function shareToWhatsApp(items: Extracted[]) {
  try { await navigator.clipboard?.writeText(whatsappText(items)) } catch { /* optional */ }
  const q = encodeURIComponent(whatsappText(items, true))
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  if (mobile) window.location.href = `whatsapp://send?text=${q}`
  else window.open(`https://api.whatsapp.com/send?text=${q}`, '_blank', 'noopener')
}

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const wrap = document.createElement('div')
  wrap.className = 'confetti'
  const em = ['🚀', '🪐', '⭐', '🎈', '📚', '🎉', '✏️', '🛸', '🎂', '🌈']
  for (let i = 0; i < 56; i++) {
    const s = document.createElement('span')
    s.textContent = em[i % em.length]
    s.style.left = Math.random() * 100 + '%'
    s.style.fontSize = 18 + Math.random() * 28 + 'px'
    s.style.animationDuration = 2.4 + Math.random() * 2.4 + 's'
    s.style.animationDelay = Math.random() * 0.7 + 's'
    s.style.setProperty('--dx', Math.random() * 240 - 120 + 'px')
    wrap.appendChild(s)
  }
  document.body.appendChild(wrap)
  setTimeout(() => wrap.remove(), 6500)
}

/* Sample chat result (Thu 10 Dec 2026 base). Shifted by whole weeks so it always lands in the future. */
const BASE = new Date(2026, 11, 10)
const SAMPLE: Extracted[] = [
  { kind: 'reminder', title: "Parents' evening bookings open on SchoolComms", starts_at: '2026-12-10T19:00:00' },
  { kind: 'task', title: "RSVP to Ella's 8th birthday party", starts_at: '2026-12-11' },
  { kind: 'task', title: 'Hand in Science Museum trip form + £14', starts_at: '2026-12-14' },
  { kind: 'event', title: "Parents' evening", starts_at: '2026-12-15T15:30:00', ends_at: '2026-12-15T18:30:00', location: 'School' },
  { kind: 'task', title: 'Maths homework (times tables) due', starts_at: '2026-12-16' },
  { kind: 'event', title: 'Christmas jumper day (£1 Save the Children)', starts_at: '2026-12-16' },
  { kind: 'task', title: 'Bake for cake sale (in by 8:45am, label allergens)', starts_at: '2026-12-17T08:45:00' },
  { kind: 'event', title: 'Cake sale in the playground', starts_at: '2026-12-17T15:15:00', location: 'School playground' },
  { kind: 'event', title: 'Nativity rehearsal pickup', starts_at: '2026-12-17T16:45:00' },
  { kind: 'event', title: 'Space Day 🚀 (non-uniform, nut-free packed lunch)', starts_at: '2026-12-18' },
  { kind: 'task', title: '£1 PTA donation in a named envelope', starts_at: '2026-12-18' },
  { kind: 'task', title: 'Nativity costume to school', starts_at: '2026-12-18' },
  { kind: 'event', title: 'Last day of term – 1:30pm finish', starts_at: '2026-12-18T13:30:00' },
  { kind: 'event', title: "Ella's 8th birthday party", starts_at: '2026-12-19T14:00:00', ends_at: '2026-12-19T16:00:00', location: 'Jump Zone, Riverside Park' },
  { kind: 'event', title: 'Nativity full dress rehearsal', starts_at: '2026-12-21T09:00:00', location: 'School hall' },
  { kind: 'event', title: 'Nativity show ⭐', starts_at: '2026-12-22T14:00:00', location: 'School hall' },
  { kind: 'reminder', title: 'Sign reading record daily' },
]
export function sampleResult() {
  const t = new Date(); t.setHours(0, 0, 0, 0)
  const weeks = Math.max(0, Math.ceil((t.getTime() - BASE.getTime()) / (7 * 86400_000)))
  const shift = (s?: string) => {
    const p = parse(s); if (!p) return s
    p.d.setDate(p.d.getDate() + weeks * 7)
    return p.allDay ? localDate(p.d) : localDateTime(p.d)
  }
  return {
    summary: "Busy fortnight ahead! Trip form due Monday, jumper day, cake sale, Space Day and a 1:30pm finish, plus Ella's party. Good thing you didn't read all 142 messages.",
    items: SAMPLE.map(i => ({ ...i, starts_at: shift(i.starts_at), ends_at: shift(i.ends_at) })),
  }
}

/* Generic WhatsApp send: `text` is what goes in the link (BMP emoji only), `copy` is the richer clipboard copy. */
export async function openWhatsApp(text: string, copy = text) {
  try { await navigator.clipboard?.writeText(copy) } catch { /* optional */ }
  const q = encodeURIComponent(text)
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) window.location.href = `whatsapp://send?text=${q}`
  else window.open(`https://api.whatsapp.com/send?text=${q}`, '_blank', 'noopener')
}
