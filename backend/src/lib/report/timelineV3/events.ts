/**
 * Timeline v3 — reading of user-entered past events (年表入力の読み解き).
 * - Uses the SAME signals as the timeline. Never changes signals, birth time or rules from events.
 * - Interpretation, not a hit/miss claim. See docs/timeline-v3/EVENTS.md.
 */
import { readFileSync } from 'node:fs'
import type { ReportCardEvidence, ReportSection } from '../../reportCards.js'
import { decideYear, THRESHOLDS, timelineContext, yearSignals, type TimelineContext, type TimelineV3Input } from './signals.js'
import { relationshipCardEvidence } from '../../divination/relationshipEvidence.js'
import { formatMonth } from './vedic.js'
import { baziYearsForEvent, lifeEventMonth } from './eventDates.js'
import { eventWindows } from './westernEventWindows.js'
import { parts } from './compose.js'
import { TIMELINE_V3_VERSION } from './version.js'

import { EVENT_KINDS, type EventKind, type LifeEvent } from './eventKinds.js'
export { EVENT_KINDS }
export type { EventKind, LifeEvent }
export interface EventReading {
  id: string; year: number; month?: number; kind: EventKind
  title: string; sections: ReportSection[]; evidence: ReportCardEvidence[]
  overlap: boolean; match: 'none' | 'partial' | 'full'; nextYears: number[]
  meta: { version: string; partsVersion: string; eventPartsVersion: string; baziYear: number; baziYears: number[]; hits: string[] }
}

let EP: any
export function eventParts(): any {
  EP ??= JSON.parse(readFileSync(new URL('./data/eventParts.json', import.meta.url), 'utf8'))
  return EP
}
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))
const pastize = (s: string) => s.replace(/年です。$/, '年でした。')

export function parseLifeEvent(x: unknown, birthYear: number, nowYear: number): LifeEvent | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const year = Number(o.year), month = o.month === undefined || o.month === null ? undefined : Number(o.month)
  if (!Number.isInteger(year) || year < birthYear || year > nowYear) return null
  if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) return null
  if (typeof o.kind !== 'string' || !(EVENT_KINDS as readonly string[]).includes(o.kind)) return null
  return { year, ...(month ? { month } : {}), kind: o.kind as EventKind }
}

// Use only evidence that fits the kind of relationship event.
const RELATIONSHIP_HITS: Partial<Record<EventKind, readonly string[]>> = {
  encounter: ['TL3-R1', 'TL3-R5'],
  start: ['TL3-R1', 'TL3-R3', 'TL3-R6'],
  reunion: ['TL3-R1', 'TL3-R3', 'TL3-R6'],
  marriage: ['TL3-R3', 'TL3-R6'],
  breakup: ['TL3-R2'],
  divorce: ['TL3-R2'],
}
type EventFamily = 'relationship' | 'career' | 'move' | 'other'

function r1AtEvent(ctx: TimelineContext, ev: LifeEvent) {
  if (!ctx.vedic || !ctx.gender || !RELATIONSHIP_HITS[ev.kind]?.includes('TL3-R1')) return null
  const month = lifeEventMonth(ev)
  if (!month) {
    const period = yearSignals(ctx, ev.year).relationship.r1Periods[0]
    return period ? { period, full: true } : null
  }
  const lord = ctx.gender === 'female' ? 'Jupiter' : 'Venus'
  const periods = ctx.vedic.dashas.filter(d => d.ad === lord && d.start < month.end && month.start < d.end)
  if (!periods.length) return null
  const covered = periods.reduce((days, period) => days + Math.min(period.end, month.end) - Math.max(period.start, month.start), 0)
  return { period: periods[0], full: covered >= month.end - month.start }
}

function nextYears(ctx: TimelineContext, family: EventFamily, kind: EventKind, nowYear: number): number[] {
  const out: number[] = []
  for (let y = nowYear + 1; y <= nowYear + 15 && out.length < 2; y++) {
    if (y > 2100) break
    const d = decideYear(ctx, y)
    const relates = kind === 'marriage' ? d.signals.relationship.formalization
      : d.signals.relationship.hits.some(hit => RELATIONSHIP_HITS[kind]?.includes(hit.id))
    if (family === 'relationship' ? relates : family === 'career' ? d.career : family === 'move' ? d.move : false) out.push(y)
  }
  return out
}

export function readLifeEvent(ctx: TimelineContext, ev: LifeEvent, nowYear: number): EventReading {
  const P = parts(), E = eventParts()
  const kind = E.kinds[ev.kind]
  const family: EventFamily = kind.family
  const baziYears = baziYearsForEvent(ev)
  const baziYear = baziYears.at(-1)!
  const s = yearSignals(ctx, baziYear)
  const g = P.tenGods[s.tenGod]
  const i = Math.floor(baziYear / 10) % 3

  // 1. The entered event and the precision available for comparison.
  const eventText = [ev.month ? fill(E.restate.withMonth, { year: ev.year, month: ev.month, label: kind.label }) : fill(E.restate.yearOnly, { year: ev.year, label: kind.label })]
  if (ev.month === 1) eventText.push(fill(E.boundary.january, { prev: baziYear }))
  if (baziYears.length > 1) eventText.push('2月は立春の前後で年運が切り替わります。入力された月に含まれる両方の年運を確認しています。')
  if (!ev.month) eventText.push('入力された年を単位に照合しています。')

  // 2. Compare the recorded interval to evidence that matches the event type.
  const hits = new Set<string>()
  const evidence: ReportCardEvidence[] = []
  const yearText: string[] = []
  let matchedYears = 0
  let matchesSample = false
  for (const y of baziYears) {
    const sig = yearSignals(ctx, y)
    evidence.push({ family: 'timeline-v3-event', system: '四柱推命', detail: `年柱${sig.pillar}・年干の十神＝${sig.tenGod}` })
    const d = decideYear(ctx, y)
    const kindMatches = ev.kind !== 'marriage' || sig.relationship.formalization
    const relevant = family === 'relationship'
      ? sig.relationship.hits.filter(h => kindMatches && h.id !== 'TL3-R1' && RELATIONSHIP_HITS[ev.kind]?.includes(h.id))
      : family === 'career' || family === 'move' ? sig[family].hits : []
    if (family === 'relationship' && relevant.length) {
      matchedYears++
      const purpose = ev.kind === 'encounter' ? 'encounter' : ev.kind === 'breakup' || ev.kind === 'divorce' ? 'review' : 'progress'
      evidence.push(...relationshipCardEvidence(sig.relationship.evidence.filter(item => item.system === '四柱推命' && item.purpose === purpose)))
    }
    if ((family === 'career' || family === 'move') && d[family]) {
      const baziPoints = relevant.filter(h => h.system === '四柱推命').reduce((sum, h) => sum + h.points, 0)
      if (!ev.month || baziPoints >= THRESHOLDS[family]) matchedYears++
      else {
        const transit = yearSignals(ctx, ev.year).transits[family === 'career' ? 'work' : 'home']
        matchesSample ||= Boolean(transit?.samples.some(sample => sample.month === ev.month && sample.shared.length))
      }
    }
    for (const h of relevant) {
      if (!hits.has(h.id)) yearText.push(E.hits[h.id] ?? `${h.detail}。`)
      hits.add(h.id)
      evidence.push({ family: 'timeline-v3-event', system: h.system, detail: `${h.id}：${h.detail}` })
    }
  }
  const r1 = r1AtEvent(ctx, ev)
  if (r1) {
    const { period } = r1
    hits.add('TL3-R1')
    yearText.push(fill(E.hits[ctx.gender === 'female' ? 'TL3-R1_female' : 'TL3-R1_male'], { start: formatMonth(period.start), end: formatMonth(period.end) }))
    evidence.push({ family: 'timeline-v3-event', system: 'インド占星術', detail: `アンタルダシャー${period.ad}（${formatMonth(period.start)}〜${formatMonth(period.end)}）` })
  }
  const windows = eventWindows(ctx, ev)
  if (windows.evidence.length) {
    hits.add('TIMED-EVENT-WINDOW')
    evidence.push(...windows.evidence)
    if (windows.evidence.some(item => item.westernTransit)) yearText.push('この出来事に関わる天体の通過日の前後2か月を照合しました。')
    if (windows.evidence.some(item => !item.westernTransit)) yearText.push('学びや所属の区切りの日の前後半年を照合しました。')
  }
  const overlap = matchedYears === baziYears.length || r1?.full === true || windows.full
  const match = overlap ? 'full' : matchedYears > 0 || r1 || matchesSample || windows.evidence.length > 0 ? 'partial' : 'none'
  const lead = match === 'partial'
    ? matchesSample && matchedYears === 0 && !r1 && !windows.evidence.length
      ? '入力された月の代表日時に、この種類の出来事に関わる配置が重なっています。'
      : '入力された月の一部が、この種類の出来事に関わる占術上の期間に重なっています。'
    : overlap && ev.month
      ? '入力された月は、この種類の出来事に関わる占術上の期間に重なっています。'
      : overlap ? E.overlap[family] : E.noOverlap[family]
  const yearBody = [lead, ...(!overlap && match === 'none' && yearText.length ? [E.partialHits] : []), ...yearText]
  const nearChapter = [baziYear - 1, baziYear, baziYear + 1].some(y => yearSignals(ctx, y).chapterStarts.length > 0)
  if (nearChapter) yearBody.push(E.chapterNear)
  yearBody.push(E.disclaimer)

  // 3. reading
  const reading = baziYears.length > 1 ? '立春の前後で年運の読みが分かれるため、出来事の日付が分かると確認できます。'
    : kind.direction === 'other' ? pastize(g.light[i]) : E.readings[s.tenGod][kind.direction]

  // 4. next
  const nexts = family === 'other' ? [] : nextYears(ctx, family, ev.kind, nowYear)
  const nextText = family === 'other' ? null : nexts.length ? fill(E.next[family], { years: nexts.join('年・') }) : E.next.none

  const H = E.sectionHeadings
  const sections: ReportSection[] = [
    { heading: H.event, body: eventText.join(''), evidence: [], termGloss: [] },
    { heading: H.year, body: yearBody.join(''), evidence, termGloss: [] },
    { heading: H.reading, body: reading, evidence: [], termGloss: [] },
    ...(nextText ? [{ heading: H.next, body: nextText, evidence: [], termGloss: [] }] : []),
  ]
  return {
    id: `life-event-${ev.year}-${ev.month ?? 0}-${ev.kind}`, year: ev.year, ...(ev.month ? { month: ev.month } : {}), kind: ev.kind,
    title: fill(E.titles, { year: ev.year, label: kind.label }), sections, evidence, overlap, match, nextYears: nexts,
    meta: { version: TIMELINE_V3_VERSION, partsVersion: P.version, eventPartsVersion: E.version, baziYear, baziYears, hits: [...hits] },
  }
}

export function readLifeEvents(input: TimelineV3Input, events: unknown[], nowYear: number): EventReading[] {
  const ctx = timelineContext(input, nowYear)
  if (!ctx) return []
  const valid = events.map(e => parseLifeEvent(e, ctx.birthYear, nowYear)).filter((e): e is LifeEvent => !!e)
  valid.sort((a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0))
  return valid.map(e => readLifeEvent(ctx, e, nowYear))
}

/**
 * Anonymised validation record. Only with explicit consent. No free text, no names, no account id.
 * Birth place is reduced to the prefecture.
 */
export function toValidationRecord(input: TimelineV3Input, events: LifeEvent[]) {
  const pref = input.birthplace?.match(/^(北海道|東京都|京都府|大阪府|.{2,3}県)/)?.[1]
  return {
    schema: 'timeline-v3-validation-1',
    birthDate: input.birthDate, birthTime: input.birthTime ?? null, prefecture: pref ?? null,
    gender: input.gender === 'female' || input.gender === 'male' ? input.gender : null,
    events: events.map(e => ({ kind: e.kind, year: e.year, month: e.month ?? null })),
  }
}
