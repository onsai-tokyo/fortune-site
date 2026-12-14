import { clockComparisonBasis, marriageCandidateForClocks, ziweiRelationshipBasis } from '../../divination/conventionTiming.js'
import type { ReportCardEvidence } from '../../reportCards.js'
import { prominentWesternTransits, westernTransitBasis } from '../../westernTransits.js'
import { ziweiBirthChartReader } from '../../ziwei.js'
import { childhoodChapterFocus, timelineWesternTransits, westernYearFocus } from './westernThemes.js'
import type { TimelineContext, YearSignals } from './signals.js'

const charts = new WeakMap<TimelineContext, ReturnType<typeof ziweiBirthChartReader>>()
export function extendedYearEvidence(ctx: TimelineContext, signals: YearSignals, showWestern: boolean) {
  const comparison = ctx.natal.birthClocks
  if (comparison && ctx.gender && !charts.has(ctx)) charts.set(ctx, ziweiBirthChartReader(comparison, ctx.gender))
  const placement = charts.get(ctx)?.year(signals.year)
  const western = () => timelineWesternTransits(ctx, signals.year)
  const marriage = marriageCandidateForClocks(signals.relationship.formalization, signals.relationship.evidence, {
    comparison: placement, western, withheld: !ctx.natal.natal.year || !ctx.natal.natal.month,
  })
  const evidence: ReportCardEvidence[] = [
    ...clockComparisonBasis(comparison, signals.pillar).map(detail => ({
      family: 'birth-clock', system: '四柱推命', detail, birthClocks: comparison,
    })),
    ...ziweiRelationshipBasis(comparison, placement).map(detail => ({
      family: 'ziwei-relationship', system: '紫微斗数', detail, ziweiYear: placement,
    })),
  ]
  const transits = showWestern ? western() : []
  const focus = showWestern ? westernYearFocus(signals.year, transits, signals, marriage)
    ?? (signals.age < 18 ? childhoodChapterFocus(signals) : undefined) : undefined
  for (const transit of new Set([...prominentWesternTransits(transits, signals.year), ...(focus?.transits ?? [])])) {
    evidence.push({ family: 'western-transit', system: '西洋占星術', detail: westernTransitBasis(transit), westernTransit: transit })
  }
  return { evidence, marriage, focus, transits }
}
