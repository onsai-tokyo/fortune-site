import { Solar } from 'lunar-javascript'

// The calendar library publishes its solar-term wall times in UTC+08.
export function solarTermCursor(year: number, month: number, day: number, hour: number, minute: number, second = 0) {
  const c = new Date(Date.UTC(year, month - 1, day, hour - 1, minute, second))
  return Solar.fromYmdHms(c.getUTCFullYear(), c.getUTCMonth() + 1, c.getUTCDate(), c.getUTCHours(), c.getUTCMinutes(), c.getUTCSeconds())
}

export function calendarSolarInstant(solar: { toYmdHms(): string }) {
  return Date.parse(solar.toYmdHms().replace(' ', 'T') + '+08:00')
}

const lichunCache = new Map<number, number>()
export function lichunInstant(year: number) {
  if (!lichunCache.has(year)) {
    const lunar = Solar.fromYmdHms(year, 6, 1, 12, 0, 0).getLunar()
    const table = (lunar as unknown as { getJieQiTable(): Record<string, { toYmdHms(): string }> }).getJieQiTable()
    lichunCache.set(year, calendarSolarInstant(table['立春']))
  }
  return lichunCache.get(year)!
}

export function dateInJapan(instant: number) {
  const local = new Date(instant + 9 * 3600_000).toISOString().slice(0, 10)
  const [year, month, day] = local.split('-').map(Number)
  return `${year}年${month}月${day}日`
}

export function evidencePeriod(calendar: 'solar-year' | 'solar-month' | 'vimshottari' | 'daiun-change', start: number, end: number) {
  const endLabel = calendar === 'solar-year' ? 'の立春' : calendar === 'solar-month' ? 'の節入り' : ''
  return {
    calendar, start: new Date(start).toISOString(), endExclusive: new Date(end).toISOString(),
    label: `${dateInJapan(start)}${endLabel}〜${dateInJapan(end)}${calendar === 'daiun-change' ? 'の立春' : endLabel}`,
  }
}

export const solarYearPeriod = (year: number) => evidencePeriod('solar-year', lichunInstant(year), lichunInstant(year + 1))

const solarMonthCache = new Map<number, { pillar: string; period: ReturnType<typeof evidencePeriod> }>()
export function solarMonth(year: number, month: number) {
  const key = year * 12 + month
  const saved = solarMonthCache.get(key)
  if (saved) return saved
  type Jie = { getSolar(): { toYmdHms(): string } }
  const lunar = solarTermCursor(year, month, 15, 12, 0).getLunar() as unknown as {
    getPrevJie(wholeDay: boolean): Jie; getNextJie(wholeDay: boolean): Jie
    getMonthInGanZhiExact(): string
  }
  const result = {
    pillar: lunar.getMonthInGanZhiExact(),
    period: evidencePeriod('solar-month', calendarSolarInstant(lunar.getPrevJie(false).getSolar()),
      calendarSolarInstant(lunar.getNextJie(false).getSolar())),
  }
  solarMonthCache.set(key, result)
  return result
}

export const solarMonthPeriod = (year: number, month: number) => solarMonth(year, month).period

export function confirmedSolarTermPillars(year: number, month: number, day: number, hour?: number) {
  if (hour !== undefined) return { year: true, month: true }
  const first = solarTermCursor(year, month, day, 0, 0).getLunar()
  const last = solarTermCursor(year, month, day, 23, 59, 59).getLunar()
  return {
    year: first.getYearInGanZhiExact() === last.getYearInGanZhiExact(),
    month: first.getMonthInGanZhiExact() === last.getMonthInGanZhiExact(),
  }
}
