import type { Body } from 'astronomy-engine'
import { geocentricLongitude, longitudeDelta, WESTERN_OUTER, type WesternNatal } from './westernSky.js'

const DAY = 86_400_000
const JST = 9 * 3_600_000
const STEP = 4 * DAY
const ORB = 1.5
const REPEAT_GAP = 365 * DAY
type OuterPlanet = typeof WESTERN_OUTER[number][0]
type AspectAngle = 0 | 60 | 90 | 120 | 180
type Motion = 'direct' | 'retrograde'
type Sample = { time: number; longitude: number }
type Crossing = { time: number; motion: Motion }
type TransitHit = { at: string; motion: Motion }
type ActivityWindow = { start: string | null; end: string | null }
export type WesternTransit =
  | { kind: 'aspect'; planet: OuterPlanet; target: string; angle: AspectAngle; orb: number; exact: TransitHit[]; windows: ActivityWindow[] }
  | { kind: 'house'; planet: OuterPlanet; cusp: number; exact: Array<TransitHit & { from: number; to: number }> }

const angles: Array<{ offset: number; angle: AspectAngle }> = [
  { offset: 0, angle: 0 }, { offset: 60, angle: 60 }, { offset: -60, angle: 60 },
  { offset: 90, angle: 90 }, { offset: -90, angle: 90 }, { offset: 120, angle: 120 },
  { offset: -120, angle: 120 }, { offset: 180, angle: 180 },
]
const aspectName: Record<AspectAngle, string> = { 0: '合', 60: '60度', 90: '90度', 120: '120度', 180: '180度' }
const timestamp = (ms: number) => new Date(Math.round(ms / 1000) * 1000).toISOString()
const calendarStart = (year: number) => Date.UTC(year, 0, 1, -9)
const inYear = (ms: number, year: number) => ms >= calendarStart(year) && ms < calendarStart(year + 1)
const longitude = (body: Body, ms: number) => geocentricLongitude(body, new Date(ms))
const samplesByBody = new Map<Body, Map<number, number>>()
const stationByBody = new Map<Body, Map<number, Sample>>()
const orbitCache = new Map<string, Sample[]>()
const refinements = new WeakMap<WesternNatal, Map<string, Crossing>>()
const contactsByNatal = new WeakMap<WesternNatal, Map<number, WesternTransit[]>>()

function sampleLongitude(body: Body, time: number) {
  const cache = samplesByBody.get(body) ?? new Map<number, number>()
  if (!samplesByBody.has(body)) samplesByBody.set(body, cache)
  let lon = cache.get(time)
  if (lon === undefined) {
    lon = longitude(body, time)
    cache.set(time, lon)
  }
  return lon
}

function station(body: Body, median: Sample, maximum: boolean) {
  const cache = stationByBody.get(body) ?? new Map<number, Sample>()
  if (!stationByBody.has(body)) stationByBody.set(body, cache)
  const existing = cache.get(median.time)
  if (existing) return existing
  let start = median.time - STEP, end = median.time + STEP
  const delta = (ms: number) => longitudeDelta(longitude(body, ms), median.longitude)
  while (end - start > 1000) {
    const first = start + (end - start) / 3, second = end - (end - start) / 3
    if ((delta(first) < delta(second)) === maximum) start = first
    else end = second
  }
  const time = (start + end) / 2
  const result = { time, longitude: longitude(body, time) }
  cache.set(median.time, result)
  return result
}

/** A shared grid plus refined stations allows a pass on either side of a reversal to be retained. */
function orbit(body: Body, year: number) {
  const key = `${body}:${year}`
  const saved = orbitCache.get(key)
  if (saved) return saved
  const start = Math.floor(calendarStart(year - 2) / STEP) * STEP
  const end = calendarStart(year + 3)
  const grid: Sample[] = []
  for (let time = start; time <= end; time += STEP) grid.push({ time, longitude: sampleLongitude(body, time) })
  const samples = grid.flatMap((value, i) => {
    if (i === 0 || i === grid.length - 1) return [value]
    const incoming = longitudeDelta(value.longitude, grid[i - 1].longitude)
    const outgoing = longitudeDelta(grid[i + 1].longitude, value.longitude)
    return incoming * outgoing < 0 ? [value, station(body, value, incoming > 0)] : [value]
  }).sort((a, b) => a.time - b.time)
  orbitCache.set(key, samples)
  return samples
}

function crossings(body: Body, samples: Sample[], target: number, cache: Map<string, Crossing>): Crossing[] {
  const out: Crossing[] = []
  for (let i = 1; i < samples.length; i++) {
    const start = samples[i - 1], end = samples[i]
    const left = longitudeDelta(start.longitude, target)
    const right = left + longitudeDelta(end.longitude, start.longitude)
    if (!((left < 0 && right >= 0) || (left > 0 && right <= 0))) continue
    const key = `${body}:${target}:${start.time}:${end.time}`
    const cached = cache.get(key)
    if (cached) {
      out.push(cached)
      continue
    }
    let lo = start.time, hi = end.time
    while (hi - lo > 1000) {
      const mid = (lo + hi) / 2
      if (Math.sign(longitudeDelta(longitude(body, mid), target)) === Math.sign(left)) lo = mid
      else hi = mid
    }
    const hit: Crossing = { time: (lo + hi) / 2, motion: left < 0 ? 'direct' : 'retrograde' }
    cache.set(key, hit)
    out.push(hit)
  }
  return out
}

function groupRepeats<T>(items: T[], from: (x: T) => number, until: (x: T) => number) {
  const groups: T[][] = []
  for (const item of items) {
    const current = groups.at(-1)
    if (current && from(item) - until(current.at(-1)!) <= REPEAT_GAP) current.push(item)
    else groups.push([item])
  }
  return groups
}

function aspectWindows(body: Body, samples: Sample[], target: number, cache: Map<string, Crossing>) {
  const borders = [
    ...crossings(body, samples, target - ORB, cache).map(hit => ({ ...hit, opens: hit.motion === 'direct' })),
    ...crossings(body, samples, target + ORB, cache).map(hit => ({ ...hit, opens: hit.motion === 'retrograde' })),
  ].sort((a, b) => a.time - b.time)
  const windows: Array<{ start: number; end: number }> = []
  let start = Math.abs(longitudeDelta(samples[0].longitude, target)) < ORB ? -Infinity : undefined
  for (const hit of borders) {
    if (hit.opens) start ??= hit.time
    else if (start !== undefined) {
      windows.push({ start, end: hit.time })
      start = undefined
    }
  }
  if (start !== undefined) windows.push({ start, end: Infinity })
  return windows
}

const overlaps = (window: { start: number; end: number }, year: number) =>
  window.start < calendarStart(year + 1) && window.end >= calendarStart(year)
const toHit = (point: Crossing) => ({ at: timestamp(point.time), motion: point.motion })

function canReach(samples: Sample[], target: number, orb: number) {
  for (let i = 1; i < samples.length; i++) {
    const left = longitudeDelta(samples[i - 1].longitude, target)
    const right = left + longitudeDelta(samples[i].longitude, samples[i - 1].longitude)
    if (Math.min(left, right) <= orb && Math.max(left, right) >= -orb) return true
  }
  return false
}

/** All precise contacts relevant to the calendar year, with repeat passes around either boundary. */
export function westernTransitsForYear(natal: WesternNatal, year: number): WesternTransit[] {
  let annual = contactsByNatal.get(natal)
  if (!annual) {
    annual = new Map()
    contactsByNatal.set(natal, annual)
  }
  const existing = annual.get(year)
  if (existing) return existing
  const axes = natal.houses ? [
    { name: 'ASC', longitude: natal.houses.asc }, { name: 'DSC', longitude: natal.houses.dsc },
    { name: 'MC', longitude: natal.houses.mc }, { name: 'IC', longitude: natal.houses.ic },
  ] : []
  const points = [...natal.planets, ...axes]
  const transits: WesternTransit[] = []
  let cache = refinements.get(natal)
  if (!cache) {
    cache = new Map()
    refinements.set(natal, cache)
  }
  for (const [planet, body] of WESTERN_OUTER) {
    const samples = orbit(body, year)
    const nearby = samples.filter(sample => sample.time >= calendarStart(year) - STEP && sample.time <= calendarStart(year + 1) + STEP)
    for (const point of points) for (const { angle, offset } of angles) {
      // Use all four conjunctions. The ASC and MC represent their two axes for the other aspects.
      if (axes.some(axis => axis.name === point.name) &&
        (angle === 180 || (angle !== 0 && ['DSC', 'IC'].includes(point.name)))) continue
      const target = point.longitude + offset
      if (!canReach(nearby, target, ORB)) continue
      const approach = aspectWindows(body, samples, target, cache)
      if (!approach.some(window => overlaps(window, year))) continue
      const exacts = crossings(body, samples, target, cache)
      for (const windows of groupRepeats(approach, x => x.start, x => x.end)) {
        if (!windows.some(window => overlaps(window, year))) continue
        transits.push({
          kind: 'aspect', planet, target: point.name, angle, orb: ORB,
          exact: exacts.filter(hit => windows.some(window => hit.time >= window.start && hit.time <= window.end)).map(toHit),
          windows: windows.map(window => ({
            start: Number.isFinite(window.start) ? timestamp(window.start) : null,
            end: Number.isFinite(window.end) ? timestamp(window.end) : null,
          })),
        })
      }
    }
    for (const cusp of natal.houses?.cusps ?? []) {
      if (!canReach(nearby, cusp.longitude, 0)) continue
      const exacts = crossings(body, samples, cusp.longitude, cache)
      if (!exacts.some(hit => inYear(hit.time, year))) continue
      const preceding = cusp.house === 1 ? 12 : cusp.house - 1
      for (const group of groupRepeats(exacts, x => x.time, x => x.time)) {
        if (!group.some(hit => inYear(hit.time, year))) continue
        transits.push({ kind: 'house', planet, cusp: cusp.house, exact: group.map(hit => ({
          ...toHit(hit), from: hit.motion === 'direct' ? preceding : cusp.house, to: hit.motion === 'direct' ? cusp.house : preceding,
        })) })
      }
    }
  }
  annual.set(year, transits)
  return transits
}

const dateLabel = (at: string) => {
  const date = new Date(Date.parse(at) + JST)
  return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日`
}

export function westernTransitBasis(transit: WesternTransit) {
  const exact = transit.exact.map(hit => `${dateLabel(hit.at)}（${hit.motion === 'direct' ? '順行' : '逆行'}）`).join('、')
  if (transit.kind === 'house') {
    return `西洋占星術　${transit.planet}が第${transit.cusp}室の境界を通過。${transit.exact.map(hit =>
      `${dateLabel(hit.at)} 第${hit.from}室から第${hit.to}室`).join('、')}（プラシーダス）`
  }
  const windows = transit.windows.map(window =>
    `${window.start ? dateLabel(window.start) : '計算期間より前'}〜${window.end ? dateLabel(window.end) : '計算期間より後'}`).join('、')
  return `西洋占星術　${transit.planet}と出生図の${transit.target}が${aspectName[transit.angle]}。${exact ? `正確な通過は${exact}。` : ''}接近から離脱は${windows}`
}

/** Keep exact contacts to the axes, personal planets and work/relationship houses in the yearbook. */
export function transitsExactInYear(transits: readonly WesternTransit[], year: number) {
  return transits.filter(transit => transit.exact.some(hit => inYear(Date.parse(hit.at), year)))
}

export function prominentWesternTransits(transits: WesternTransit[], year: number) {
  return transitsExactInYear(transits, year).filter(transit => transit.kind === 'house'
    ? [4, 5, 7, 10].includes(transit.cusp)
    : ['太陽', '月', '水星', '金星', '火星', 'ASC', 'DSC', 'MC', 'IC'].includes(transit.target)
      || (transit.angle === 0 && transit.target === transit.planet))
}
