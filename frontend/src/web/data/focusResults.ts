import type { CoupleFocus } from './readingFocus.js'
import type { Chapter, CoupleYear, YearReading } from './types'

export function focusChapters(chapters: Chapter[], focus: CoupleFocus, relation?: string) {
  const romantic = !relation || ['片思い','お付き合い中','婚約中','夫婦','復縁希望','元恋人'].includes(relation)
  const ids = focus === 'aite' ? ['personality-04', 'personality-07', romantic ? 'personality-09' : 'personality-02']
    : focus === 'kataomoi' ? ['personality-08', 'personality-07', 'personality-09']
      : ['personality-09', 'personality-07', 'personality-04']
  return ids.flatMap(id => chapters.filter(chapter => chapter.id === id))
}

export function focusCoupleYears(years: CoupleYear[], focus: CoupleFocus, referenceYear: number, breakupYear?: number) {
  const from = focus === 'fukuen' && breakupYear !== undefined ? breakupYear : referenceYear
  return [...years.filter(row => row.year >= from).sort((a,b) => a.year-b.year),
    ...years.filter(row => row.year < from).sort((a,b) => b.year-a.year)]
}

type Annual = {
  year: number; kanshi: string; tenGod: string; relationshipSignals: string[]; relationshipEvents: string[]; themes: string[]
  relationshipBasis?: string[]
  marriageCandidate?: {
    state?: 'candidate' | 'conditional' | 'none' | 'withheld'
    kind?: 'formalization' | 'reassessment'
    condition?: string
    westernEpisode?: { start: string; end: string }
  }
}
export type MarriageTiming = {
  annual: Annual[]
  marriageCandidates: Annual[]
  relationshipMilestones?: Annual[]
  solarTermBoundaryUncertain?: boolean
}

export type MarriageSituation =
  | { status: 'agreed'; date: string }
  | { status: 'scheduled'; year: number }
  | { status: 'married'; year?: number }

export type MarriageTimingContext = { referenceYear: number } & (
  | { status: 'chart' }
  | { status: 'agreed'; years: number[] }
  | Exclude<MarriageSituation, { status: 'agreed' }>
)

// Older calculation responses include exact month boundaries in their prose.
const yearOnly = (text: string) => text.split(/(?<=。)|\n/u)
  .filter(line => !/(?:\d{1,2}月|\d{1,2}日|\d{4}-\d{2}-\d{2})/u.test(line)).join('')

const yearInJapan = (at: string) => new Date(Date.parse(at) + 9 * 3_600_000).getUTCFullYear()

export function marriageYears(timing: MarriageTiming, from: number): YearReading[] {
  const years = timing.annual.filter(year => year.year >= from && year.year < from + 10).sort((a,b) => a.year-b.year)
  if (years.length !== 10 || years.some((year,i) => year.year !== from+i)) throw new Error('TEN_YEARS_UNAVAILABLE')
  const candidates = new Set((timing.relationshipMilestones ?? timing.marriageCandidates).map(year => year.year))
  const boundary = timing.solarTermBoundaryUncertain
    ? '出生当日に節入りがあるため、出生時刻が確認できるまで関係の時期を保留しています。' : undefined
  return years.map(year => {
    const events = year.relationshipEvents.map(event => /[。！？]$/u.test(event) ? event : event + '。').join('')
    const candidate = !boundary && candidates.has(year.year)
    const milestone = candidate ? year.marriageCandidate : undefined
    const review = milestone?.kind === 'reassessment'
    const episode = milestone?.westernEpisode
    const start = episode ? yearInJapan(episode.start) : undefined
    const end = episode ? yearInJapan(episode.end) : undefined
    const continuation = start && end && start !== end ? `${start}年から${end}年にまたがる対人期です。` : ''
    const reading = boundary || (yearOnly(milestone?.condition ?? '') || events) + (review ? continuation : '')
    const basis = (year.relationshipBasis ?? []).flatMap(line => line.split('\n').map(yearOnly).filter(Boolean)).join('\n\n')
      || year.relationshipSignals.join('。')
    const reference = milestone?.state === 'conditional' ? '婚期の参考年（条件付き）' : '婚期の参考年'
    return {
      year: year.year, label: year.year === from ? '今年' : '',
      title: review ? '関係と暮らしの条件を決め直す年' : `${year.kanshi}・${year.tenGod}の年`,
      tags: candidate ? [review ? '関係・暮らしの節目' : reference] : [],
      summary: reading || year.themes.join('。'),
      sections: [
        { heading: '関係のテーマ', body: reading || 'この年は、一年のテーマを手がかりに普段の関係を振り返る読みです。' },
        ...(basis ? [{ heading: 'この読みの根拠', body: basis }] : []),
        { heading: '一年のテーマ', body: year.themes.join('。') },
      ],
    }
  })
}
