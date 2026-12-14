import type { BirthClockAlternatives, BirthClockConvention } from '../birthClocks.js'
import type { ZiweiYearComparison, ZiweiYearPlacement } from '../ziwei.js'
import { dayVoidBranches, branchRelations } from './bazi.js'
import type { baziRelationshipMonths, RelationshipEvidence } from './relationshipEvidence.js'
import { westernTransitBasis, type WesternTransit } from '../westernTransits.js'
import { monthlyMarriageMatches, monthlyMarriageText, type MonthlyMarriageMatch } from './monthlyMarriage.js'

export type MarriageCandidateState = 'candidate' | 'conditional' | 'none' | 'withheld'
export type MarriageCandidate = {
  state: MarriageCandidateState
  kind?: 'formalization' | 'reassessment'
  condition?: string
  conventions?: BirthClockConvention[]
  period?: { start: string; endExclusive: string }
  westernEpisode?: { start: string; end: string }
  westernBasis?: string[]
  westernYearBasis?: string[]
  monthlyMatches?: MonthlyMarriageMatch[]
}

export const clockLabel = (convention: BirthClockConvention) => convention === 'jst' ? '日本標準時' : '真太陽時'

export function clockComparisonBasis(clocks: BirthClockAlternatives | null | undefined, annualPillar: string) {
  if (!clocks) return []
  if (clocks.status === 'missing-location') {
    return [`時柱は日本標準時の${clocks.standardHourPillar}。真太陽時の比較には出生地が必要です。`]
  }
  if (clocks.status === 'uncertain-minute') {
    return ['記録された出生の1分間で真太陽時の時区分が切り替わるため、補正時刻側の時柱と紫微斗数は保留です。']
  }
  if (!clocks.apparent || !clocks.apparentHourPillar || clocks.standardHourPillar === clocks.apparentHourPillar) return []
  const yearBranch = annualPillar[1]
  const read = (pillar: string) => {
    const branch = pillar[1]
    if (branch === yearBranch) return `年支${yearBranch}が時支${branch}を反復`
    const relations = branchRelations(branch, yearBranch)
    return relations.length ? `時支${branch}と年支${yearBranch}は${relations.join('・')}` : `時支${branch}と年支${yearBranch}の主要な作用は該当なし`
  }
  return [
    `四柱推命　日本標準時 ${clocks.standard.time.slice(0, 5)} の時柱は${clocks.standardHourPillar}。${read(clocks.standardHourPillar)}。`,
    `四柱推命　${clocks.coordinateSource}の代表座標で補正した真太陽時 ${clocks.apparent.time} の時柱は${clocks.apparentHourPillar}。${read(clocks.apparentHourPillar)}。`,
  ]
}

const inNatalSpouse = (placement: ZiweiYearPlacement) =>
  placement.mutagenPlacements.filter(item => item.palace === '夫妻' && item.branch === placement.natalSpousePalace?.branch)

function overlappingPeriod(placement: ZiweiYearPlacement, bazi: RelationshipEvidence) {
  const localMidnight = (date: string) => Date.parse(date + 'T00:00:00+09:00')
  const start = Math.max(localMidnight(placement.period.start), Date.parse(bazi.period.start))
  const end = Math.min(localMidnight(placement.period.endExclusive), Date.parse(bazi.period.endExclusive))
  if (start < end) return { start: new Date(start).toISOString(), endExclusive: new Date(end).toISOString() }
}

type TimingOptions = {
  comparison?: ZiweiYearComparison
  withheld?: boolean
  western?: () => readonly WesternTransit[]
  monthly?: {
    months: () => ReturnType<typeof baziRelationshipMonths>
    western: (year: number) => readonly WesternTransit[]
  }
}

export function listedRelationshipMilestone(value: MarriageCandidate) {
  return value.state === 'candidate' || value.state === 'conditional'
}

/** Formalization and a redefinition of a relationship use different evidence and wording. */
export function marriageCandidateForClocks(
  formalization: boolean, evidence: readonly RelationshipEvidence[], options: TimingOptions = {},
): MarriageCandidate {
  if (options.withheld) return { state: 'withheld' }
  const annual = annualMarriageCandidate(formalization, evidence, options)
  if (annual) return annual
  if (options.monthly) {
    const matches = monthlyMarriageMatches(evidence, options.monthly.months, options.monthly.western)
    if (matches.length) return { state: 'conditional', kind: 'formalization', condition: monthlyMarriageText(matches), monthlyMatches: matches }
  }
  return { state: 'none' }
}

function annualMarriageCandidate(
  formalization: boolean, evidence: readonly RelationshipEvidence[], options: TimingOptions,
): MarriageCandidate | undefined {
  const firm: MarriageCandidate = { state: 'candidate', kind: 'formalization' }
  if (formalization) return firm
  if (!options.comparison) return

  const { standard, apparent } = options.comparison
  const charts = [
    { convention: 'jst' as const, placement: standard },
    ...(apparent ? [{ convention: 'apparent-solar' as const, placement: apparent }] : []),
  ]
  const spouseStem = evidence.find(item => item.rule === 'spouse_stem')
  const formal = spouseStem ? charts.flatMap(({ convention, placement }) => {
    if (!inNatalSpouse(placement).some(item => item.mutagen === '化禄')) return []
    const period = overlappingPeriod(placement, spouseStem)
    return period ? [{ convention, period }] : []
  }) : []
  if (formal.length) {
    const conventions = formal.map(item => item.convention)
    const voidBranch = dayVoidBranches(spouseStem!.natal[0].slice(-2))
      .includes(standard.earthlyBranch)
    const condition = conventions.length === 1 ? `${clockLabel(conventions[0])}の命盤を採り、交際が進んでいる場合に、暮らしや結婚の条件を具体化する候補です。`
      : '交際が進んでいる場合に、暮らしや結婚の条件を具体化する候補です。'
    return { ...firm, state: conventions.length === 1 ? 'conditional' : 'candidate', conventions,
      period: formal[0].period, condition: condition + (voidBranch ? '年支は日旬空亡で、仕事上の役割の変化として表れる読みもあります。' : '') }
  }

  const review = evidence.find(item => item.rule === 'day_review')
  const spouses = charts.filter(item => item.placement.spouseOverlap)
  if (!review || !spouses.length || !options.western) return
  const dsc = options.western().filter(transit => transit.kind === 'aspect' && transit.angle === 0
    && transit.target === 'DSC' && transit.planet !== '木星')
  const windows = spouses.flatMap(({ convention, placement }) => {
    const period = overlappingPeriod(placement, review)
    if (!period) return []
    const hits = dsc.filter(transit => transit.exact.some(hit => hit.at >= period.start && hit.at < period.endExclusive))
    return hits.length ? [{ convention, period, hits }] : []
  })
  if (!windows.length) return
  const hits = [...new Set(windows.flatMap(window => window.hits))]
  // Preserve the same repeat episode when a retrograde contact straddles two calendar years.
  const episode = [...hits].sort((a, b) => b.exact.length - a.exact.length)[0].exact
  const conventions = windows.map(window => window.convention)
  return {
    state: conventions.length === 1 ? 'conditional' : 'candidate',
    kind: 'reassessment', conventions, period: windows[0].period,
    condition: (conventions.length === 1 ? `${clockLabel(conventions[0])}の命盤で夫妻宮が重なる時期です。` : '')
      + '同居や約束を含め、関係と暮らしの条件を決め直す節目です。',
    westernEpisode: { start: episode[0].at, end: episode.at(-1)!.at },
    westernBasis: hits.map(westernTransitBasis),
    westernYearBasis: [...new Set(hits.map(({ planet }) => `西洋占星術　${planet}が出生図のパートナーシップの軸（DSC）に重なります。`))],
  }
}

export function ziweiRelationshipBasis(
  clocks: BirthClockAlternatives | null | undefined, comparison: ZiweiYearComparison | undefined,
  includePeriod = true,
) {
  if (!clocks || !comparison) return []
  const options = [
    { placement: comparison.standard, mode: 'jst' as const, hour: clocks.standardHourPillar },
    ...(comparison.apparent && clocks.apparentHourPillar && comparison.apparent !== comparison.standard
      ? [{ placement: comparison.apparent, mode: 'apparent-solar' as const, hour: clocks.apparentHourPillar }] : []),
  ]
  const relevantMutagens = new Set(options.flatMap(({ placement }) => inNatalSpouse(placement).map(item => item.mutagen)))
  if (!relevantMutagens.size && !options.some(({ placement }) => placement.spouseOverlap)) return []
  return options.map(({ placement, mode, hour }) => {
    const mutagens = placement.mutagenPlacements.filter(item => relevantMutagens.has(item.mutagen) && item.branch)
    const change = mutagens.map(item => `${item.star}${item.mutagen}が本命${item.palace}宮${item.branch}に入る`)
    if (placement.spouseOverlap) change.push(`流年夫妻宮が本命夫妻宮${placement.natalSpousePalace?.branch}と重なる`)
    else if (placement.annualSpousePalace) change.push(`流年夫妻宮は本命の${placement.annualSpousePalace.name}宮${placement.annualSpousePalace.branch}`)
    const life = placement.lifePalace ? `流年命宮は本命の${placement.lifePalace.name}宮${placement.lifePalace.branch}` : ''
    const during = includePeriod ? `（旧暦年 ${placement.period.start}〜${placement.period.endExclusive}の前日）` : ''
    const label = comparison.apparent === comparison.standard ? '日本標準時・真太陽時共通' : clockLabel(mode)
    return `紫微斗数　${label}（${hour}）。${change.join('、')}。${life}${during}`
  })
}
