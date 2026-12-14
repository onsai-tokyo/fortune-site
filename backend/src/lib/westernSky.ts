import { Astronomy } from './astronomyEngineAdapter.js'
import type { Body } from 'astronomy-engine'

const RAD = Math.PI / 180
const SIGNS = ['牡羊座', '牡牛座', '双子座', '蟹座', '獅子座', '乙女座', '天秤座', '蠍座', '射手座', '山羊座', '水瓶座', '魚座']
export const longitude360 = (degrees: number) => ((degrees % 360) + 360) % 360
export const longitudeDelta = (a: number, b: number) => longitude360(a - b + 180) - 180
export const zodiacPosition = (longitude: number) => ({ sign: SIGNS[Math.floor(longitude360(longitude) / 30)], degree: longitude360(longitude) % 30 })
export const geocentricLongitude = (body: Body, date: Date) => Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon

export const WESTERN_OUTER = [
  ['木星', Astronomy.Body.Jupiter], ['土星', Astronomy.Body.Saturn], ['天王星', Astronomy.Body.Uranus],
  ['海王星', Astronomy.Body.Neptune], ['冥王星', Astronomy.Body.Pluto],
] as const
const PLANETS = [
  ['太陽', Astronomy.Body.Sun], ['月', Astronomy.Body.Moon], ['水星', Astronomy.Body.Mercury],
  ['金星', Astronomy.Body.Venus], ['火星', Astronomy.Body.Mars], ...WESTERN_OUTER,
] as const

export interface WesternHouses {
  system: 'Placidus'
  asc: number
  dsc: number
  mc: number
  ic: number
  cusps: Array<{ house: number; longitude: number; sign: string; degree: number }>
}

/** Divide the eastern and western upper semi-arcs into thirds, then reflect the opposite cusps. */
export function placidusHouses(date: Date, latitude: number, longitude: number): WesternHouses | undefined {
  const time = Astronomy.MakeTime(date)
  const tilted = Astronomy.RotateVector(Astronomy.Rotation_ECT_EQD(time), new Astronomy.Vector(0, 1, 0, time))
  const epsilon = Math.atan2(tilted.z, tilted.y)
  const theta = longitude360(Astronomy.SiderealTime(time) * 15 + longitude)
  const t = theta * RAD, phi = latitude * RAD
  if (Math.abs(phi) + Math.abs(epsilon) >= Math.PI / 2) return
  const asc = longitude360(Math.atan2(-Math.cos(t), Math.sin(epsilon) * Math.tan(phi) + Math.cos(epsilon) * Math.sin(t)) / RAD + 180)
  const mc = longitude360(Math.atan2(Math.sin(t) / Math.cos(epsilon), Math.cos(t)) / RAD)
  const dsc = longitude360(asc + 180), ic = longitude360(mc + 180)
  const search = (start: number, end: number, fraction: number) => {
    let lo = start, hi = start + longitude360(end - start)
    const difference = (lon: number) => {
      const l = lon * RAD
      const ra = Math.atan2(Math.cos(epsilon) * Math.sin(l), Math.cos(l)) / RAD
      const declination = Math.asin(Math.sin(epsilon) * Math.sin(l))
      const semiArc = Math.acos(-Math.tan(phi) * Math.tan(declination)) / RAD
      return longitudeDelta(theta, ra) - fraction * semiArc
    }
    const sign = Math.sign(difference(lo))
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2
      if (Math.sign(difference(mid)) === sign) lo = mid
      else hi = mid
    }
    return longitude360((lo + hi) / 2)
  }
  const c8 = search(dsc, mc, 2 / 3)
  const c9 = search(dsc, mc, 1 / 3)
  const c11 = search(mc, asc, -1 / 3)
  const c12 = search(mc, asc, -2 / 3)
  const opposite = (c: number) => longitude360(c + 180)
  const cusps = [asc, opposite(c8), opposite(c9), ic, opposite(c11), opposite(c12), dsc, c8, c9, mc, c11, c12]
    .map((longitude, index) => ({ house: index + 1, longitude, ...zodiacPosition(longitude) }))
  return { system: 'Placidus', asc, dsc, mc, ic, cusps }
}

function calculateWesternNatal(date: Date, coordinates?: readonly [number, number]) {
  const houses = coordinates ? placidusHouses(date, ...coordinates) : undefined
  const previous = new Date(date.getTime() - 12 * 3_600_000)
  const planets = PLANETS.map(([name, body]) => {
    const longitude = geocentricLongitude(body, date)
    const house = houses?.cusps.find((cusp, i, all) =>
      longitude360(longitude - cusp.longitude) < longitude360(all[(i + 1) % 12].longitude - cusp.longitude))?.house
    return {
      name, longitude, ...zodiacPosition(longitude), retrograde: longitudeDelta(longitude, geocentricLongitude(body, previous)) < 0,
      ...(house === undefined ? {} : { house }),
    }
  })
  return { planets, houses }
}

export type WesternNatal = ReturnType<typeof westernNatal>
const recentCharts = new Map<string, ReturnType<typeof calculateWesternNatal>>()
export function westernNatal(date: Date, coordinates?: readonly [number, number]): ReturnType<typeof calculateWesternNatal> {
  const key = `${date.getTime()}:${coordinates?.join(',') ?? ''}`
  const existing = recentCharts.get(key)
  if (existing) {
    recentCharts.delete(key)
    recentCharts.set(key, existing)
    return existing
  }
  const chart = calculateWesternNatal(date, coordinates)
  recentCharts.set(key, chart)
  if (recentCharts.size > 16) recentCharts.delete(recentCharts.keys().next().value!)
  return chart
}
