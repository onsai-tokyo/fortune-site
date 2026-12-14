import { japanDateParts } from '../japanDate.js'

export type MarriageTimingContext =
  | { status: 'chart' }
  | { status: 'agreed'; years: number[] }
  | { status: 'scheduled'; year: number }
  | { status: 'married'; year?: number }

const DAY = 86_400_000
const civilYear = (day: number) => new Date(day).getUTCFullYear()

function civilDay(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN
  const day = Date.parse(value)
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === value ? day : NaN
}

/** The 365-day window starts the day after mutual agreement, using Japanese calendar dates. */
export function marriageTimingContext(raw: unknown, birthDay: number, now: Date): MarriageTimingContext | null {
  if (raw === undefined) return { status: 'chart' }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const today = japanDateParts(now)
  const { status, date, year } = raw as Record<string, unknown>
  if (status === 'agreed') {
    const agreement = civilDay(date)
    const current = Date.UTC(today.year, today.month - 1, today.day)
    if (!Number.isFinite(agreement) || agreement < birthDay || agreement > current) return null

    const first = Math.max(agreement + DAY, current)
    const last = agreement + 365 * DAY
    return { status, years: first > last ? [] : [...new Set([civilYear(first), civilYear(last)])] }
  }
  if (status === 'married' && year === undefined) return { status }
  if (typeof year !== 'number' || !Number.isInteger(year)) return null
  if (status === 'scheduled' && year >= today.year && year <= 9999) return { status, year }
  if (status === 'married' && year >= civilYear(birthDay) && year <= today.year) return { status, year }
  return null
}
