import { baziRelationshipMonths, relationshipBasisLines, type RelationshipEvidence } from './relationshipEvidence.js'
import type { WesternTransit } from '../westernTransits.js'

type AxisContact = { at: string; planet: '木星' | '土星'; axis: 'DSC' | 'IC' }
export type MonthlyMarriageMatch = { relationship: RelationshipEvidence[]; contacts: AxisContact[] }

const yearInJapan = (instant: number) => new Date(instant + 9 * 3_600_000).getUTCFullYear()
const axisName = { DSC: 'パートナーシップの軸', IC: '住まい・家庭の軸' }

/** Conditional timing only. A generic home transit, a monthly star by itself, or a near pass cannot create a candidate. */
export function monthlyMarriageMatches(
  annual: readonly RelationshipEvidence[],
  months: () => ReturnType<typeof baziRelationshipMonths>,
  western: (year: number) => readonly WesternTransit[],
): MonthlyMarriageMatch[] {
  if (!annual.some(hit => hit.rule === 'day_review' || hit.rule === 'day_union')) return []

  return months().flatMap(({ period, evidence }) => {
    const relationship = evidence.filter(hit => hit.rule === 'spouse_stem' || hit.rule === 'spouse_branch')
    if (!relationship.length) return []
    const start = Date.parse(period.start), end = Date.parse(period.endExclusive)
    const years = new Set([yearInJapan(start), yearInJapan(end - 1)])
    const contacts = new Map<string, AxisContact>()
    for (const year of years) for (const transit of western(year)) {
      if (transit.kind !== 'aspect' || transit.angle !== 0) continue
      const { target: axis, planet } = transit
      if (!(axis === 'DSC' && (planet === '木星' || planet === '土星') || axis === 'IC' && planet === '土星')) continue
      for (const { at } of transit.exact) {
        const instant = Date.parse(at)
        if (instant >= start && instant < end) contacts.set(`${at}|${planet}|${axis}`, { at, planet, axis })
      }
    }
    if (!contacts.size) return []
    return [{ relationship, contacts: [...contacts.values()].sort((a, b) => a.at.localeCompare(b.at)) }]
  })
}

export function monthlyMarriageBasis(match: MonthlyMarriageMatch) {
  const transits = [...new Set(match.contacts.map(({ planet, axis }) => `${planet}が出生図の${axisName[axis]}（${axis}）に重なります。`))]
  return [...relationshipBasisLines(match.relationship, false), `西洋占星術　${transits.join('')}`].join('\n')
}

export function monthlyMarriageText(matches: readonly MonthlyMarriageMatch[], situation?: 'past' | 'married') {
  const contacts = matches.flatMap(match => match.contacts)
  const alignments = [...new Set(contacts.map(({ planet, axis }) => `${planet}が${axisName[axis]}を通る`))]
  const theme = situation === 'married'
    ? '住む場所や家事の分担など、これからの暮らし方を話し合う年です。'
    : situation === 'past'
      ? '当時交際が進んでいれば、同居や婚約、入籍について話し合いやすかった年と読みます。'
      : '交際が進んでいる場合、同居や婚約、入籍について具体的に話し合う候補年です。'
  return `${theme}四柱推命でパートナーを表す星が巡る時期と、西洋占星術で${alignments.join('、')}時期が重なります。`
}
