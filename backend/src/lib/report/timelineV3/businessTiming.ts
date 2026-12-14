import { branchRelations, mainHiddenStem, REVIEW_RELATIONS, tenGod, type NatalPillars } from '../../divination/bazi.js'
import { dateInJapan, evidencePeriod, solarYearPeriod } from '../../divination/calendar.js'
import { westernTransitBasis, transitsExactInYear, type WesternTransit } from '../../westernTransits.js'
import { localTransitYear } from './westernThemes.js'
import type { YearSignals } from './signals.js'

type WorkPhase = 'trial' | 'publish' | 'review'
const ACTION = {
  trial: '試作を進める目安です。使う人の要望を聞き、届ける内容を一つに絞って価格を考えます。有料で試す場合は、使う時間と費用、いつ試作を終えるかを先に決めておきます。',
  publish: '試して手応えのあったサービスを公表する目安です。何を提供し、どこまで引き受けるかを決めてから外に出します。',
  review: '続け方を再検討する目安です。引き受ける範囲と分担を見直し、専業を考える場合は、継続して入る売上と生活費を照らし合わせます。',
} as const
const OFFICE = new Set(['正官', '偏官'])

/** A separate reading for acting on a work idea. It does not rank career candidates. */
export function businessTiming(natal: NatalPillars, annual: YearSignals, western: readonly WesternTransit[] = []) {
  if (!natal.day || !natal.month) return
  const annualPeriod = solarYearPeriod(annual.year)
  const from = Date.parse(annualPeriod.start), until = Date.parse(annualPeriod.endExclusive)
  const change = annual.chapterStarts.find(item => item.kind === 'daiun' && item.start >= from && item.start < until)
  const annualStem = `年干${annual.pillar[0]}の${annual.tenGod}`
  const hidden = mainHiddenStem(annual.pillar[1]), branchGod = tenGod(natal.day[0], hidden)
  const monthRelations = branchRelations(natal.month[1], annual.pillar[1])
  const review = REVIEW_RELATIONS.filter(relation => monthRelations.includes(relation))
  const candidate = (phase: WorkPhase, basis: string[], start = from) => ({
    phase, action: ACTION[phase], basis, period: start === from ? annualPeriod : evidencePeriod('daiun-change', start, until),
  })
  const exact = transitsExactInYear(western, annual.year)
  const growth = exact.find(x => x.kind === 'house' && x.planet === '木星' && x.cusp === 5
    && x.exact.some(pass => pass.to === 5 && localTransitYear(pass.at) === annual.year))
  const publicEpisode = exact.find(x => x.kind === 'aspect' && x.planet === '木星' && x.target === 'MC'
    && (x.angle === 0 || x.angle === 120 && growth))
  if (publicEpisode?.kind === 'aspect' && (growth || OFFICE.has(annual.tenGod) || publicEpisode.exact.length > 1)) {
    const start = Date.parse(publicEpisode.exact[0].at), last = Date.parse(publicEpisode.exact.at(-1)!.at)
    return {
      phase: 'publish' as const,
      action: publicEpisode.angle === 120 ? '育ててきた作品や教える活動を公表する目安です。協力する人がいる場合は、役割と費用の分担を先に確かめます。' : ACTION.publish,
      basis: [westernTransitBasis(publicEpisode),
        ...(publicEpisode.angle === 120 && growth ? [westernTransitBasis(growth)] : []),
        ...(change ? [`${dateInJapan(change.start)}に大運${change.pillar}へ切り替わる`] : [])],
      period: { calendar: 'western-transit' as const, start: publicEpisode.exact[0].at,
        endExclusive: new Date(last + 1).toISOString(), label: start === last ? dateInJapan(start) : `${dateInJapan(start)}〜${dateInJapan(last)}` },
    }
  }
  if (OFFICE.has(annual.tenGod) && change) {
    return candidate('publish', [annualStem, `大運${change.pillar}への切り替わり`], change.start)
  }
  if (['正印', '偏印'].includes(annual.tenGod) && review.length) {
    return candidate('review', [annualStem, `年支${annual.pillar[1]}と月支${natal.month[1]}の${review.join('・')}`])
  }
  if (['正財', '偏財'].includes(annual.tenGod) && OFFICE.has(branchGod)) {
    return candidate('trial', [annualStem, `年支${annual.pillar[1]}の蔵干${hidden}が${branchGod}`])
  }
}
