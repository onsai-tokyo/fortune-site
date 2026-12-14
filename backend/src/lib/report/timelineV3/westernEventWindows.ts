import { dateInJapan } from '../../divination/calendar.js'
import { westernTransitBasis, type WesternTransit } from '../../westernTransits.js'
import type { ReportCardEvidence } from '../../reportCards.js'
import { lifeEventMonth } from './eventDates.js'
import type { LifeEvent } from './eventKinds.js'
import { timelineWesternTransits } from './westernThemes.js'
import { yearSignals, type TimelineContext } from './signals.js'

const JST = 9 * 3_600_000
function offsetMonth(instant: number, offset: number) {
  const local = new Date(instant + JST)
  const first = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + offset, 1))
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return first.getTime() + (Math.min(local.getUTCDate(), lastDay) - 1) * 24 * 3_600_000 - JST
}

function eventAspect(kind: LifeEvent['kind'], transit: WesternTransit) {
  if (transit.kind !== 'aspect') return false
  if (kind === 'move') return transit.target === 'IC' && transit.angle === 0
  if (kind === 'start') return transit.target === 'DSC' && transit.angle === 0 && transit.planet === '木星'
  if (kind === 'job') {
    return (transit.target === 'MC' && (
      transit.planet === '木星' && transit.angle === 0 || transit.planet === '冥王星' && [0, 90, 120].includes(transit.angle)
    )) || transit.planet === '土星' && transit.target === '土星' && transit.angle === 0
  }
  return false
}

/** Match the event type against a calendar window. Related retrograde passes share a passage. */
export function eventWindows(ctx: TimelineContext, ev: LifeEvent) {
  const interval = lifeEventMonth(ev) ?? { start: Date.UTC(ev.year, 0, 1, -9), end: Date.UTC(ev.year + 1, 0, 1, -9) }
  const overlaps = (start: number, end: number) => start < interval.end && interval.start < end
  const covers = (start: number, end: number) => start <= interval.start && interval.end <= end
  let full = false
  const evidence: ReportCardEvidence[] = []
  const distinct = new Set<string>()
  if (ctx.natal.birthClocks && ['move', 'start', 'job'].includes(ev.kind)) {
    for (const year of [ev.year - 1, ev.year, ev.year + 1]) {
      for (const transit of timelineWesternTransits(ctx, year).filter(x => eventAspect(ev.kind, x))) {
        const key = westernTransitBasis(transit)
        if (!transit.exact.length || distinct.has(key)) continue
        distinct.add(key)
        const intervals = transit.exact.map(pass => {
          const time = Date.parse(pass.at)
          return [offsetMonth(time, -2), offsetMonth(time, 2) + 24 * 3_600_000] as const
        })
        if (!intervals.some(([start, end]) => overlaps(start, end))) continue
        full ||= !ev.month || intervals.some(([start, end]) => covers(start, end))
        evidence.push({ family: 'western-transit', system: '西洋占星術', westernTransit: transit, detail: key + '。通過日の前後2か月で照合。' })
      }
    }
  }
  if (ev.kind === 'study' && !ctx.decadesApprox) {
    for (const year of [ev.year - 1, ev.year, ev.year + 1]) {
      if (year < 1952 || year > 2100) continue
      for (const change of yearSignals(ctx, year).chapterStarts.filter(item => item.kind === 'daiun')) {
        const start = offsetMonth(change.start, -6), end = offsetMonth(change.start, 6) + 24 * 3_600_000
        if (!overlaps(start, end)) continue
        full ||= !ev.month || covers(start, end)
        evidence.push({ family: 'timeline-v3-event', system: '四柱推命', detail: `${change.label}開始（${dateInJapan(change.start)}）の前後半年で、学びや所属の切り替えを照合。` })
      }
    }
  }
  return { full, evidence }
}
