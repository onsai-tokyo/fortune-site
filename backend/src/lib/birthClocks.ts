import { Astronomy } from './astronomyEngineAdapter.js'
import { resolveCapital } from './japanBirthplace.js'
import { BRANCHES, STEMS } from './divination/bazi.js'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const JST = 9 * HOUR

export type BirthClockConvention = 'jst' | 'apparent-solar'
export interface BirthClockReading {
  convention: BirthClockConvention
  date: string
  time: string
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function readClock(ms: number, convention: BirthClockConvention): BirthClockReading {
  const value = new Date(ms)
  const iso = value.toISOString()
  return {
    convention, date: iso.slice(0, 10), time: iso.slice(11, 19),
    year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate(),
    hour: value.getUTCHours(), minute: value.getUTCMinutes(), second: value.getUTCSeconds(),
  }
}

// USNO definition: apparent solar time is 12 hours plus the Sun's local apparent hour angle.
// The input remains an instant on the UTC timeline; only the returned clock reading is solar.
export function apparentSolarOffset(instant: Date, longitude: number) {
  const sun = Astronomy.GeoVector(Astronomy.Body.Sun, instant, true)
  const equator = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(instant), sun)
  const ra = Astronomy.EquatorFromVector(equator).ra
  const solarHour = 12 + Astronomy.SiderealTime(instant) + longitude / 15 - ra
  const delta = solarHour * HOUR - (instant.getTime() + JST) % DAY
  return ((delta + DAY / 2) % DAY + DAY) % DAY - DAY / 2
}

export function compareBirthClocks(year: number, month: number, day: number, hour?: number, minute = 0, birthplace?: string) {
  if (hour === undefined) return null
  const local = Date.UTC(year, month - 1, day, hour, minute)
  const instant = new Date(local - JST)
  const standard = readClock(local, 'jst')
  const location = resolveCapital(birthplace)
  if (!location) return { instant: instant.toISOString(), standard, apparent: null, status: 'missing-location' as const }
  const longitude = location.coordinates[1]
  const offset = apparentSolarOffset(instant, longitude)
  const apparent = readClock(local + offset, 'apparent-solar')
  // The entered minute represents an interval. Hold the alternative if it straddles a chart boundary.
  const end = local + 59_999
  const last = readClock(end + apparentSolarOffset(new Date(end - JST), longitude), 'apparent-solar')
  const status = apparent.date === last.date && chartHourIndex(apparent.hour) === chartHourIndex(last.hour)
    ? 'available' as const : 'uncertain-minute' as const
  return { instant: instant.toISOString(), standard, apparent, status, longitude, coordinateSource: location.name,
    offsetSeconds: Math.round(offset / 1000) }
}

export type BirthClockComparison = NonNullable<ReturnType<typeof compareBirthClocks>>
export const chartHourIndex = (hour: number) => Math.floor((hour + 1) / 2)

/** Late 子 uses the following day's stem, as in the civil-time chart. */
export function comparedHourPillar(dayPillar: string, standard: BirthClockReading, clock: BirthClockReading) {
  const shift = (Date.parse(clock.date) - Date.parse(standard.date)) / DAY
  const index = chartHourIndex(clock.hour)
  const stem = STEMS.indexOf(dayPillar[0]) + shift + (index === 12 ? 1 : 0)
  const branch = index % 12
  return STEMS[((stem * 2 + branch) % 10 + 10) % 10] + BRANCHES[branch]
}

export function birthClockAlternatives(clocks: BirthClockComparison | null, dayPillar: string) {
  if (!clocks) return null
  const standardHourPillar = comparedHourPillar(dayPillar, clocks.standard, clocks.standard)
  const apparentHourPillar = clocks.status === 'available' && clocks.apparent
    ? comparedHourPillar(dayPillar, clocks.standard, clocks.apparent) : null
  return {
    ...clocks, standardHourPillar, apparentHourPillar,
    primaryConvention: apparentHourPillar ? 'apparent-solar' as const : 'jst' as const,
    primaryHourPillar: apparentHourPillar ?? standardHourPillar,
  }
}

export type BirthClockAlternatives = NonNullable<ReturnType<typeof birthClockAlternatives>>

/** Find the nearest odd-hour boundary on the apparent solar clock when it is close to the entry. */
export function nearbySolarHourBoundary(clocks?: BirthClockAlternatives | null) {
  if (clocks?.status !== 'available' || !clocks.apparent) return
  const { apparent, longitude } = clocks
  const solar = Date.parse(`${apparent.date}T${apparent.time}Z`)
  const solarMidnight = Date.parse(`${apparent.date}T00:00:00Z`)
  const before = solarMidnight + (chartHourIndex(apparent.hour) * 2 - 1) * HOUR
  const after = before + 2 * HOUR
  const target = solar - before < after - solar ? before : after
  if (Math.abs(target - solar) > 10 * 60_000) return
  const instant = Date.parse(clocks.instant)
  let low = instant - HOUR
  let high = instant + HOUR
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    const local = mid + JST + apparentSolarOffset(new Date(mid), longitude)
    if (local < target) low = mid
    else high = mid
  }
  return {
    standard: readClock(high + JST, 'jst'),
    secondsFromBirth: Math.round((high - instant) / 1000),
    beforeBranch: BRANCHES[chartHourIndex(new Date(target - 1).getUTCHours()) % 12],
    afterBranch: BRANCHES[chartHourIndex(new Date(target).getUTCHours()) % 12],
  }
}
