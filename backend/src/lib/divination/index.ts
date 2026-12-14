import { resolveCapital } from '../japanBirthplace.js'
import { westernNatal } from '../westernSky.js'
import { westernTransitsForYear } from '../westernTransits.js'
import { Router } from 'express'
import { calcAstrology } from '../astrology.js'
import { Solar } from 'lunar-javascript'
import { confirmedSolarTermPillars, solarTermCursor, solarYearPeriod } from './calendar.js'
import { BRANCHES, CONTROLS, GENERATES, HIDDEN_STEMS, STEMS, STEM_ELEMENTS, annualContextNotes, baziStrength, branchRelations, branchesCombine, calcTenGod, dayVoidBranches, spouseGodsFor } from './bazi.js'
import { baziRelationshipEvidence, baziRelationshipMonths, hasFormalizationEvidence, hasRelationshipProgressPattern, relationshipBasisLines, RELATIONSHIP_REVIEW_EVENT, RELATIONSHIP_REVIEW_THEME, type RelationshipEvidence } from './relationshipEvidence.js'
import { monthlyMarriageBasis } from './monthlyMarriage.js'
import { marriageTimingContext } from './marriageTiming.js'
import { calcZiwei } from '../ziwei.js'
import { ziweiBirthChartReader, type ZiweiYearComparison } from '../ziwei.js'
import { birthClockAlternatives, compareBirthClocks, type BirthClockAlternatives } from '../birthClocks.js'
import { clockComparisonBasis, listedRelationshipMilestone, marriageCandidateForClocks, ziweiRelationshipBasis, type MarriageCandidate } from './conventionTiming.js'
import { requireReadingAuth } from '../../middleware/auth.js'
import { calcAge } from '../age.js'
import { japanDateParts } from '../japanDate.js'
import { getSukuyo } from './sukuyo.js'
export { getSukuyo, SUKUYO_ORDER } from './sukuyo.js'
export { calcTenGod } from './bazi.js'

export const calcRouter = Router()

// ===== 定数 =====
const YIN_YANG = ["陽","陰","陽","陰","陽","陰","陽","陰","陽","陰"]
export const NAYIN = [
  "海中金","海中金","炉中火","炉中火","大林木","大林木","路傍土","路傍土","剣鋒金","剣鋒金","山頭火","山頭火",
  "澗下水","澗下水","城頭土","城頭土","白鑞金","白鑞金","楊柳木","楊柳木","井泉水","井泉水","屋上土","屋上土",
  "霹靂火","霹靂火","松柏木","松柏木","長流水","長流水","沙中金","沙中金","山下火","山下火","平地木","平地木",
  "壁上土","壁上土","金箔金","金箔金","覆燈火","覆燈火","天河水","天河水","大駅土","大駅土","釵釧金","釵釧金",
  "桑柘木","桑柘木","大渓水","大渓水","沙中土","沙中土","天上火","天上火","石榴木","石榴木","大海水","大海水",
] as const
export const KYUSEI_NAMES = ['', '一白水星', '二黒土星', '三碧木星', '四緑木星', '五黄土星', '六白金星', '七赤金星', '八白土星', '九紫火星']

// ===== 四柱推命計算 =====
function pillarFromKanshi(kanshi: string) {
  const stemIdx = STEMS.indexOf(kanshi[0])
  const branchIdx = BRANCHES.indexOf(kanshi[1])
  if (stemIdx < 0 || branchIdx < 0) throw new Error(`不正な干支です: ${kanshi}`)
  return makePillar(stemIdx, branchIdx)
}

function makePillar(stemIdx: number, branchIdx: number) {
  const si = ((stemIdx % 10) + 10) % 10
  const bi = ((branchIdx % 12) + 12) % 12
  return {
    stemIdx: si,
    branchIdx: bi,
    stem: STEMS[si],
    branch: BRANCHES[bi],
    element: STEM_ELEMENTS[si],
    yinYang: YIN_YANG[si],
    kanshi: STEMS[si] + BRANCHES[bi],
  }
}

export function calcShichu(year: number, month: number, day: number, hour?: number, minute = 0) {
  const localHour = hour ?? 12
  const localSolar = Solar.fromYmdHms(year, month, day, localHour, minute, 0)
  const localLunar = localSolar.getLunar()
  const localEightChar = localLunar.getEightChar()
  const solarTermSolar = solarTermCursor(year, month, day, localHour, minute)
  const solarTermLunar = solarTermSolar.getLunar()
  // Runtime API has exact solar-term helpers that are missing from the bundled type declaration.
  const prevJie = (solarTermLunar as any).getPrevJie(false).getSolar()
  const jieDays = Math.max(0, Math.floor((solarTermSolar as any).getJulianDay() - prevJie.getJulianDay()))

  const yearPillar = pillarFromKanshi(solarTermLunar.getYearInGanZhiExact())
  const monthPillar = pillarFromKanshi(solarTermLunar.getMonthInGanZhiExact())
  const dayPillar = pillarFromKanshi(localEightChar.getDay())
  const hourPillar = hour === undefined ? null : pillarFromKanshi(localEightChar.getTime())

  return { year: yearPillar, month: monthPillar, day: dayPillar, hour: hourPillar, jieDays }
}

// ===== 四柱推命・算命学 詳細計算 =====

// 算命学の陽占では、地支から採る蔵干（二十八元）を節入り後の日数で切り替える。
// 日数は節入り瞬間を0日目として扱う。配列は [終了日, 天干index]（最後はInfinity）。
const TWENTY_EIGHT_ELEMENTS: Array<Array<[number, number]>> = [
  [[Infinity, 9]],                         // 子: 癸
  [[9, 9], [12, 7], [Infinity, 5]],       // 丑: 癸→辛→己
  [[7, 4], [14, 2], [Infinity, 0]],       // 寅: 戊→丙→甲
  [[Infinity, 1]],                         // 卯: 乙
  [[9, 1], [12, 9], [Infinity, 4]],       // 辰: 乙→癸→戊
  [[5, 4], [14, 6], [Infinity, 2]],       // 巳: 戊→庚→丙
  [[19, 5], [Infinity, 3]],                // 午: 己→丁
  [[9, 3], [12, 1], [Infinity, 5]],       // 未: 丁→乙→己
  [[10, 4], [13, 8], [Infinity, 6]],      // 申: 戊→壬→庚
  [[Infinity, 7]],                         // 酉: 辛
  [[9, 7], [12, 3], [Infinity, 4]],       // 戌: 辛→丁→戊
  [[12, 0], [Infinity, 8]],                // 亥: 甲→壬
]

function activeHiddenStem(branchIdx: number, jieDays: number): number {
  return TWENTY_EIGHT_ELEMENTS[branchIdx].find(([endDay]) => jieDays <= endDay)?.[1]
    ?? HIDDEN_STEMS[branchIdx][0]
}

function calcPrimaryStar(dayStemIdx: number, targetStemIdx: number): string {
  const dayElement = Math.floor(dayStemIdx / 2)
  const targetElement = Math.floor(targetStemIdx / 2)
  const samePolarity = dayStemIdx % 2 === targetStemIdx % 2
  if (dayElement === targetElement) return samePolarity ? '貫索星' : '石門星'
  if (GENERATES[dayElement] === targetElement) return samePolarity ? '鳳閣星' : '調舒星'
  if (CONTROLS[dayElement] === targetElement) return samePolarity ? '禄存星' : '司禄星'
  if (CONTROLS[targetElement] === dayElement) return samePolarity ? '車騎星' : '牽牛星'
  return samePolarity ? '龍高星' : '玉堂星'
}

const GROWTH_STAGES = ['長生', '沐浴', '冠帯', '建禄', '帝旺', '衰', '病', '死', '墓', '絶', '胎', '養']
const SUBORDINATE_STARS: Record<string, string> = {
  長生: '天貴星', 沐浴: '天恍星', 冠帯: '天南星', 建禄: '天禄星', 帝旺: '天将星', 衰: '天堂星',
  病: '天胡星', 死: '天極星', 墓: '天庫星', 絶: '天馳星', 胎: '天報星', 養: '天印星',
}
const GROWTH_START_BRANCH = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]

function calcSubordinateStar(dayStemIdx: number, branchIdx: number) {
  const direction = dayStemIdx % 2 === 0 ? 1 : -1
  const stageIdx = ((direction * (branchIdx - GROWTH_START_BRANCH[dayStemIdx])) % 12 + 12) % 12
  const stage = GROWTH_STAGES[stageIdx]
  return { star: SUBORDINATE_STARS[stage], stage }
}

export function calcExpandedDivination(shichu: ReturnType<typeof calcShichu>) {
  const dayStemIdx = shichu.day.stemIdx
  const activeStem = (branchIdx: number) => activeHiddenStem(branchIdx, shichu.jieDays)
  const entries = [
    ['year', '年柱', shichu.year], ['month', '月柱', shichu.month],
    ['day', '日柱', shichu.day], ...(shichu.hour ? [['hour', '時柱', shichu.hour] as const] : []),
  ] as const
  const pillars = entries.map(([key, label, pillar]) => {
    const hiddenStems = HIDDEN_STEMS[pillar.branchIdx].map(stemIdx =>
      ({ stem: STEMS[stemIdx], element: STEM_ELEMENTS[stemIdx], tenGod: calcTenGod(dayStemIdx, stemIdx) }))
    return {
      key, label, kanshi: pillar.kanshi, stem: pillar.stem, branch: pillar.branch,
      stemTenGod: key === 'day' ? '日主' : calcTenGod(dayStemIdx, pillar.stemIdx),
      twelveStage: calcSubordinateStar(dayStemIdx, pillar.branchIdx).stage,
      hiddenStems,
    }
  })
  const { scores, ...strength } = baziStrength({
    year: shichu.year.kanshi, month: shichu.month.kanshi, day: shichu.day.kanshi, hour: shichu.hour?.kanshi ?? null,
  })!

  const bodyChart = {
    north: { label: '北（頭）', star: calcPrimaryStar(dayStemIdx, shichu.year.stemIdx) },
    west: { label: '西（右手）', star: calcPrimaryStar(dayStemIdx, activeStem(shichu.day.branchIdx)) },
    center: { label: '中央（胸）', star: calcPrimaryStar(dayStemIdx, activeStem(shichu.month.branchIdx)) },
    east: { label: '東（左手）', star: calcPrimaryStar(dayStemIdx, activeStem(shichu.year.branchIdx)) },
    south: { label: '南（腹）', star: calcPrimaryStar(dayStemIdx, shichu.month.stemIdx) },
  }
  const subordinateStars = {
    early: { label: '初年期', ...calcSubordinateStar(dayStemIdx, shichu.year.branchIdx) },
    middle: { label: '中年期', ...calcSubordinateStar(dayStemIdx, shichu.month.branchIdx) },
    late: { label: '晩年期', ...calcSubordinateStar(dayStemIdx, shichu.day.branchIdx) },
  }

  return {
    fourPillars: pillars,
    elementBalance: { scores, method: '天干1.0、蔵干は本気0.6・中気0.3・余気0.1で集計' },
    strength: {
      ...strength,
      note: '月令を加味した簡易旺衰です。格局・調候を含む流派固有の喜神／忌神の確定ではありません。',
    },
    sanmeiChart: { bodyChart, subordinateStars },
  }
}

const BRANCH_HARM: Record<string, string> = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' }
const PUNISH_PAIRS = new Set(['子卯', '卯子', '寅巳', '巳寅', '巳申', '申巳', '申寅', '寅申', '丑戌', '戌丑', '戌未', '未戌', '未丑', '丑未'])

export function calcSanmeiRelations(shichu: ReturnType<typeof calcShichu>, chusatsu: string) {
  const pillars = [
    { label: '年支', branch: shichu.year.branch, branchIdx: shichu.year.branchIdx },
    { label: '月支', branch: shichu.month.branch, branchIdx: shichu.month.branchIdx },
    { label: '日支', branch: shichu.day.branch, branchIdx: shichu.day.branchIdx },
    ...(shichu.hour ? [{ label: '時支', branch: shichu.hour.branch, branchIdx: shichu.hour.branchIdx }] : []),
  ]
  const relations: Array<{ pillars: string; branches: string; relation: string; meaning: string }> = []
  for (let i = 0; i < pillars.length; i++) {
    for (let j = i + 1; j < pillars.length; j++) {
      const a = pillars[i], b = pillars[j]
      if (branchesCombine(a.branch, b.branch)) relations.push({ pillars: `${a.label}・${b.label}`, branches: `${a.branch}${b.branch}`, relation: '六合', meaning: '異なる領域が結びつき、協力や縁としてまとまりやすい' })
      if ((a.branchIdx - b.branchIdx + 12) % 12 === 6) relations.push({ pillars: `${a.label}・${b.label}`, branches: `${a.branch}${b.branch}`, relation: '冲', meaning: '二つの領域が刺激し合い、移動・変更・再編を起こしやすい' })
      if (BRANCH_HARM[a.branch] === b.branch) relations.push({ pillars: `${a.label}・${b.label}`, branches: `${a.branch}${b.branch}`, relation: '害', meaning: '表面化しにくい違和感を、対話と確認で調整する課題' })
      if (PUNISH_PAIRS.has(`${a.branch}${b.branch}`) || (a.branch === b.branch && ['辰', '午', '酉', '亥'].includes(a.branch))) relations.push({ pillars: `${a.label}・${b.label}`, branches: `${a.branch}${b.branch}`, relation: '刑', meaning: 'こだわりや緊張を、訓練・専門性・境界線へ変えるテーマ' })
    }
  }
  const voidBranches = chusatsu.slice(0, 2).split('')
  const affectedPillars = pillars.filter(pillar => voidBranches.includes(pillar.branch)).map(pillar => `${pillar.label}${pillar.branch}`)
  return { relations, voidBranches, affectedPillars }
}

export interface TimingPeriod {
  startYear: number
  endYear: number
  startAge: number
  endAge: number
  kanshi: string
  tenGod: string
  themes: string[]
}

export interface AnnualTiming {
  year: number
  age: number
  ageRange: string
  kanshi: string
  tenGod: string
  score: number
  relationshipSignals: string[]
  relationshipEvents: string[]
  relationshipEvidence: RelationshipEvidence[]
  relationshipBasis: string[]
  yearContext: string[]
  formalization: boolean
  marriageCandidate: MarriageCandidate
  ziwei?: ZiweiYearComparison
  sanmeiSignals: string[]
  themes: string[]
  monthly: Array<{ month: number; monthLabel: string; kanshi: string; tenGod: string; relationshipSignals: string[]; relationshipEvents: string[]; relationshipEvidence: RelationshipEvidence[]; themes: string[] }>
}

function relationshipEventLabels(evidence: RelationshipEvidence[]): string[] {
  const encounter = evidence.some(item => item.purpose === 'encounter')
  const progress = evidence.some(item => item.purpose === 'progress')
  const review = evidence.some(item => item.purpose === 'review')
  const formal = hasFormalizationEvidence(evidence)
  const negotiation = hasRelationshipProgressPattern(evidence)
  const clash = evidence.some(item => item.label.startsWith('日支と冲'))
  const disruption = evidence.some(item => item.label.startsWith('日支と破'))
  return [
    encounter ? '出会いや接触が増えやすい' : '',
    clash ? '関係や生活環境を組み替えやすい' : '',
    disruption ? RELATIONSHIP_REVIEW_EVENT : '',
    review && !clash && !disruption ? '距離感や暮らしの取り決めを見直しやすい' : '',
    formal ? '関係の定義や将来に向けて、同居・婚約・結婚などの節目を具体的に相談しやすい' : '',
    negotiation && !formal ? '約束をすり合わせ、関係の進め方を相談しやすい' : '',
    progress && !negotiation ? '関係の定義や将来について、互いの希望を確かめやすい' : '',
  ].filter(Boolean)
}

const yearRelation = (day: string, branch: string) => {
  const relations = branchRelations(day, branch)
  return (['破', '冲', '六合'] as const).find(relation => relations.includes(relation))
}

function timingThemes(tenGod: string, branchRelation?: string): string[] {
  const themeByTenGod: Record<string, string> = {
    比肩: '自分の基準を立て直し、主体的に進めること',
    劫財: '仲間との役割を組み替え、活動範囲を広げること',
    食神: '楽しみや得意なことを、無理なく外へ表すこと',
    傷官: '違和感を言葉にし、表現や方法を磨き直すこと',
    偏財: '人との接点を広げ、機会や成果を動かすこと',
    正財: '収入と暮らしの基準を整え、継続できる形にすること',
    偏官: '変化へすばやく対応し、難しい役割へ踏み出すこと',
    正官: '責任や肩書を引き受け、関係や役割を正式にすること',
    偏印: '慣れた見方を離れ、専門性や新しい方法を試すこと',
    正印: '学びや支援を受け取り、次の土台を固めること',
  }
  const themes = [themeByTenGod[tenGod] ?? '自分の基準を確かめ、活動の形を整えること']
  if (branchRelation === '六合') themes.push('縁がまとまること')
  if (branchRelation === '冲') themes.push('移動や配置転換で関係を組み替えること')
  if (branchRelation === '破') themes.push(RELATIONSHIP_REVIEW_THEME)
  return themes
}

// 大運・流年は lunar-javascript の節入り基準（sect=2）で算出する。
// 配偶者星は伝統的な男女別の見方で候補年を抽出するが、出来事の確定には用いない。
export function calcTimingCycles(year: number, month: number, day: number, hour: number | undefined, minute: number, gender: 'male' | 'female', annualWindow?: { from: number; to: number }, clocks?: BirthClockAlternatives | null) {
  if (annualWindow && (!Number.isInteger(annualWindow.from) || !Number.isInteger(annualWindow.to) || annualWindow.to - annualWindow.from !== 9 || annualWindow.from < year)) throw new RangeError('Invalid annual display window')
  const confirmed = confirmedSolarTermPillars(year, month, day, hour)
  const solarTermBoundaryUncertain = !confirmed.year || !confirmed.month
  const lunar = solarTermCursor(year, month, day, hour ?? 12, minute).getLunar()
  // The package runtime exposes getYun, but the bundled TypeScript declaration omits it.
  const yun = (lunar.getEightChar() as any).getYun(gender === 'male' ? 1 : 0, 2)
  const shichu = calcShichu(year, month, day, hour, minute)
  const dayStemIdx = shichu.day.stemIdx
  const dayBranch = shichu.day.branch
  const spouseGods = spouseGodsFor(gender)
  const natal = { year: confirmed.year ? shichu.year.kanshi : null, month: confirmed.month ? shichu.month.kanshi : null,
    day: shichu.day.kanshi, hour: clocks?.apparentHourPillar ?? shichu.hour?.kanshi ?? null }
  const strength = baziStrength(natal)
  const ziwei = clocks ? ziweiBirthChartReader(clocks, gender) : undefined
  const coordinates = clocks && 'coordinateSource' in clocks ? resolveCapital(clocks.coordinateSource)?.coordinates : undefined
  const western = clocks && coordinates ? westernNatal(new Date(clocks.instant), coordinates) : undefined

  const decades: TimingPeriod[] = yun.getDaYun(8).slice(1).map((period: any) => {
    const pillar = pillarFromKanshi(period.getGanZhi())
    const tenGod = calcTenGod(dayStemIdx, pillar.stemIdx)
    const relation = branchesCombine(dayBranch, pillar.branch) ? '六合' : ((pillar.branchIdx - shichu.day.branchIdx + 12) % 12 === 6 ? '冲' : undefined)
    return {
      startYear: period.getStartYear(), endYear: period.getEndYear(),
      startAge: period.getStartYear() - year, endAge: period.getEndYear() - year,
      kanshi: period.getGanZhi(), tenGod, themes: timingThemes(tenGod, relation),
    }
  })

  // A focus page changes the displayed years, never the rules for each year.
  const annualPeriods = annualWindow ? Math.max(8, Math.ceil((annualWindow.to - year) / 10) + 2) : 8
  const annual: AnnualTiming[] = yun.getDaYun(annualPeriods).flatMap((period: any) => period.getLiuNian())
    .filter((item: any) => item.getYear() >= (annualWindow?.from ?? year + 18) && item.getYear() <= (annualWindow?.to ?? year + 60))
    .map((item: any) => {
      const pillar = pillarFromKanshi(item.getGanZhi())
      const tenGod = calcTenGod(dayStemIdx, pillar.stemIdx)
      const annualYear: number = item.getYear()
      const evidence = baziRelationshipEvidence(natal, spouseGods, pillar.kanshi, solarYearPeriod(annualYear))
      const relationshipSignals = [...new Set(evidence.map(hit => hit.label))]
      const formalization = !solarTermBoundaryUncertain && hasFormalizationEvidence(evidence)
      const placement = ziwei?.year(annualYear)
      const months = baziRelationshipMonths(natal, spouseGods, annualYear)
      const marriageCandidate = marriageCandidateForClocks(formalization, evidence, {
        comparison: placement, withheld: solarTermBoundaryUncertain,
        western: western && (() => westernTransitsForYear(western, annualYear)),
        monthly: western?.houses && clocks?.status === 'available' && annualYear - year >= 18
          ? { months: () => months, western: y => westernTransitsForYear(western, y) } : undefined,
      })
      // Older timeline consumers still receive a rank. The quest selects by the chart pattern.
      const weights: Partial<Record<RelationshipEvidence['rule'], number>> = {
        spouse_stem: 3, spouse_branch: 2, day_union: 2, day_review: 1, peach_blossom: 1,
      }
      const score = [...new Set(evidence.map(hit => hit.rule))].reduce((n, rule) => n + (weights[rule] ?? 0), 0)
      const relation = yearRelation(dayBranch, pillar.branch)
      const yearContext = annualContextNotes(natal.day, pillar.kanshi, strength)
      const sanmeiSignals = [
        ...(dayVoidBranches(natal.day).includes(pillar.branch) ? ['天中殺の年（年全体の補足）'] : []),
        ...(relation ? [`位相法 ${relation}`] : []),
      ]
      const monthly = months.map(({ month: calendarMonth, pillar: kanshi, evidence: monthEvidence }) => {
        const monthPillar = pillarFromKanshi(kanshi)
        const monthTenGod = calcTenGod(dayStemIdx, monthPillar.stemIdx)
        return {
          month: calendarMonth,
          monthLabel: calendarMonth === 1 ? '翌年1月ごろ' : `${calendarMonth}月ごろ`,
          kanshi, tenGod: monthTenGod,
          relationshipSignals: [...new Set(monthEvidence.map(hit => hit.label))],
          relationshipEvents: relationshipEventLabels(monthEvidence),
          relationshipEvidence: monthEvidence,
          themes: timingThemes(monthTenGod, yearRelation(dayBranch, monthPillar.branch)),
        }
      })
      return {
        year: annualYear, age: annualYear - year,
        ageRange: `${annualYear - year - 1}〜${annualYear - year}歳`,
        kanshi: pillar.kanshi, tenGod, score, relationshipSignals, relationshipEvents: relationshipEventLabels(evidence),
        relationshipEvidence: evidence, relationshipBasis: [
          ...relationshipBasisLines(evidence, false),
          ...clockComparisonBasis(clocks, pillar.kanshi),
          ...ziweiRelationshipBasis(clocks, placement, false),
          ...(marriageCandidate.westernYearBasis ?? []),
          ...(marriageCandidate.monthlyMatches?.map(monthlyMarriageBasis) ?? []),
        ], yearContext, formalization, marriageCandidate, ...(placement ? { ziwei: placement } : {}),
        sanmeiSignals, themes: timingThemes(tenGod, relation), monthly,
      }
    })

  return {
    direction: solarTermBoundaryUncertain ? null : yun.isForward() ? '順行' : '逆行',
    startDate: solarTermBoundaryUncertain ? null : yun.getStartSolar().toYmd(),
    decades: solarTermBoundaryUncertain ? [] : decades,
    annual,
    ...(solarTermBoundaryUncertain ? { solarTermBoundaryUncertain } : {}),
    marriageCandidates: annual.filter(item => item.marriageCandidate.kind === 'formalization'),
    relationshipMilestones: annual.filter(item => listedRelationshipMilestone(item.marriageCandidate)),
  }
}

// ===== 納音計算 =====
export function calcNayin(stemIdx: number, branchIdx: number): string {
  const diff = (((branchIdx - stemIdx) / 2) % 6 + 6) % 6
  const k = (5 * diff) % 6
  const pos = stemIdx + 10 * k
  return NAYIN[pos]!
}

// ===== 算命学 宿命星 =====
export function calcSanmei(dayStemIdx: number, dayBranchIdx: number, monthBranchIdx: number, jieDays = 30) {
  const GEN = [1, 2, 3, 4, 0]
  const CTRL = [2, 3, 4, 0, 1]

  const tgt = activeHiddenStem(monthBranchIdx, jieDays)
  const de = Math.floor(dayStemIdx / 2)
  const te = Math.floor(tgt / 2)
  const sameYY = (dayStemIdx % 2) === (tgt % 2)

  let shukumeiStar = "不明"
  if (de === te) shukumeiStar = sameYY ? '貫索星' : '石門星'
  else if (GEN[de] === te) shukumeiStar = sameYY ? '鳳閣星' : '調舒星'
  else if (GEN[te] === de) shukumeiStar = sameYY ? '龍高星' : '玉堂星'
  else if (CTRL[de] === te) shukumeiStar = sameYY ? '禄存星' : '司禄星'
  else shukumeiStar = sameYY ? '車騎星' : '牽牛星'

  const kanshiIndex = Array.from({ length: 60 }, (_, i) => i)
    .find(i => i % 10 === dayStemIdx && i % 12 === dayBranchIdx)
  const chusatsuByJun = ['戌亥天中殺', '申酉天中殺', '午未天中殺', '辰巳天中殺', '寅卯天中殺', '子丑天中殺']
  const chusatsu = kanshiIndex === undefined ? '不明' : chusatsuByJun[Math.floor(kanshiIndex / 10)]

  return { shukumeiStar, chusatsu }
}

// ===== 数秘術（ライフパス） =====
// ピタゴラス式。11・22・33はマスターナンバーとして還元しない。
export function calcLifePathNumber(birthDate: string): number {
  let sum = birthDate.replace(/\D/g, '').split('').reduce((total, digit) => total + Number(digit), 0)
  while (sum > 9 && ![11, 22, 33].includes(sum)) {
    sum = String(sum).split('').reduce((total, digit) => total + Number(digit), 0)
  }
  return sum
}

function reduceNumerology(value: number, keepMaster = true): number {
  let result = value
  while (result > 9 && !(keepMaster && [11, 22, 33].includes(result))) {
    result = String(result).split('').reduce((sum, digit) => sum + Number(digit), 0)
  }
  return result
}

export function calcNumerologyProfile(year: number, month: number, day: number, targetYear = new Date().getFullYear()) {
  const yearDigitSum = String(targetYear).split('').reduce((sum, digit) => sum + Number(digit), 0)
  return {
    birthDayNumber: reduceNumerology(day),
    attitudeNumber: reduceNumerology(month + day),
    personalYearNumber: reduceNumerology(month + day + yearDigitSum, false),
    personalYear: targetYear,
  }
}

// ===== 九星気学 本命星 =====
export function calcHonmeiStar(year: number, month: number, day: number, hour?: number, minute = 0): number {
  if (!confirmedSolarTermPillars(year, month, day, hour).year) return 0
  const lunar: any = solarTermCursor(year, month, day, hour ?? 12, minute).getLunar()
  return lunar.getYearNineStar(3).getIndex() + 1
}

function nineStarName(star: any): string {
  const color = ({ 绿: '緑', 黑: '黒' } as Record<string, string>)[star.getColor()] ?? star.getColor()
  return `${star.getNumber()}${color}${star.getWuXing()}星`
}

export function calcKyuseiProfile(year: number, month: number, day: number, hour?: number, minute = 0) {
  const confirmed = confirmedSolarTermPillars(year, month, day, hour)
  const lunar: any = Solar.fromYmdHms(year, month, day, hour ?? 12, minute, 0).getLunar()
  const solarTermLunar: any = solarTermCursor(year, month, day, hour ?? 12, minute).getLunar()
  return {
    yearStar: KYUSEI_NAMES[calcHonmeiStar(year, month, day, hour, minute)] || null,
    monthStar: confirmed.month && confirmed.year ? nineStarName(solarTermLunar.getMonthNineStar(3)) : null,
    dayStar: nineStarName(lunar.getDayNineStar()),
    timeStar: hour === undefined ? null : nineStarName(lunar.getTimeNineStar()),
  }
}

/** Project only the natal details that can be determined from the recorded date and time. */
export function birthShichuDetails(year: number, month: number, day: number, hour?: number, minute = 0, birthplace?: string) {
  const civil = calcShichu(year, month, day, hour, minute)
  const birthClocks = birthClockAlternatives(compareBirthClocks(year, month, day, hour, minute, birthplace), civil.day.kanshi)
  const chart = birthClocks?.apparentHourPillar
    ? { ...civil, hour: pillarFromKanshi(birthClocks.apparentHourPillar) } : civil
  const confirmed = confirmedSolarTermPillars(year, month, day, hour)
  const expanded = calcExpandedDivination(chart)
  const sanmei = calcSanmei(chart.day.stemIdx, chart.day.branchIdx, chart.month.branchIdx, chart.jieDays)
  return {
    shichu: { ...chart, year: confirmed.year ? chart.year : null, month: confirmed.month ? chart.month : null },
    shichuYear: confirmed.year ? chart.year.kanshi : '',
    shichuMonth: confirmed.month ? chart.month.kanshi : '',
    shichuDay: chart.day.kanshi,
    shichuHour: chart.hour?.kanshi ?? null,
    birthClocks,
    sanmeiStar: confirmed.month ? sanmei.shukumeiStar : '',
    chusatsu: sanmei.chusatsu,
    ...(confirmed.year && confirmed.month ? {
      ...expanded, sanmeiRelations: calcSanmeiRelations(chart, sanmei.chusatsu),
    } : {
      fourPillars: expanded.fourPillars.filter(p => (p.key !== 'year' || confirmed.year) && (p.key !== 'month' || confirmed.month)),
      elementBalance: undefined, strength: undefined, sanmeiChart: undefined, sanmeiRelations: undefined,
    }),
  }
}

// ===== エンドポイント =====
export function calcShichuResult(
  year: number,
  month: number,
  day: number,
  hour?: number,
  minute = 0,
  gender?: 'male' | 'female',
  annualWindow?: { from: number; to: number },
  birthplace?: string,
) {
  const { shichu, sanmeiRelations, ...details } = birthShichuDetails(year, month, day, hour, minute, birthplace)
  return {
    ...details,
    timing: gender ? calcTimingCycles(year, month, day, hour, minute, gender, annualWindow, details.birthClocks) : null,
  }
}

calcRouter.post('/shichu', (req, res) => {
  try {
    const { birthDate, birthTime, birthplace, gender, readingFocus, marriageContext } = req.body as {
      birthDate?: string; birthTime?: string; birthplace?: string; gender?: string; readingFocus?: string; marriageContext?: unknown
    }
    if (!birthDate) {
      res.status(400).json({ error: '生年月日は必須です' })
      return
    }
    if (gender && gender !== 'male' && gender !== 'female') {
      res.status(400).json({ error: '性別の形式が正しくありません' })
      return
    }
    if (readingFocus !== undefined && readingFocus !== 'konki') {
      res.status(400).json({ error: '鑑定の種類を確認してください' })
      return
    }
    if (readingFocus === 'konki' && !gender) {
      res.status(400).json({ error: '婚期の計算には性別を選択してください' })
      return
    }
    const [year, month, day] = birthDate.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    if (!year || !month || !day || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      res.status(400).json({ error: '生年月日の形式が正しくありません' })
      return
    }
    const [birthHour, birthMinute] = birthTime ? birthTime.split(':').map(Number) : [undefined, 0]
    if (birthTime && (!Number.isInteger(birthHour) || !Number.isInteger(birthMinute) || birthHour! < 0 || birthHour! > 23 || birthMinute < 0 || birthMinute > 59)) {
      res.status(400).json({ error: '出生時刻の形式が正しくありません' })
      return
    }
    const now = new Date()
    const referenceYear = japanDateParts(now).year
    if (readingFocus === 'konki' && (year < 1900 || year > referenceYear)) {
      res.status(400).json({ error: '生年月日を確認してください' })
      return
    }
    if (readingFocus === 'konki' && (calcAge(birthDate) ?? -1) < 15) {
      res.status(400).json({ error: '無料の鑑定は15歳以上の方が利用できます' })
      return
    }
    const context = readingFocus === 'konki' ? marriageTimingContext(marriageContext, date.getTime(), now) : undefined
    if (context === null) {
      res.status(400).json({ error: '結婚に合意した日、または入籍の年を確認してください' })
      return
    }
    const marriageTiming = context && { ...context, referenceYear }
    if (marriageTiming) res.setHeader('Cache-Control', 'no-store')
    if (marriageTiming?.status === 'scheduled' || marriageTiming?.status === 'married') {
      res.json({ marriageTiming })
      return
    }
    const window = readingFocus === 'konki' ? { from: referenceYear, to: referenceYear + 9 } : undefined
    const result = calcShichuResult(year, month, day, birthHour, birthMinute, gender as 'male' | 'female' | undefined, window,
      typeof birthplace === 'string' ? birthplace : undefined)
    res.json(marriageTiming ? { ...result, marriageTiming } : result)
  } catch (err) {
    console.error('Shichu calc error:', err)
    res.status(500).json({ error: '四柱推命の計算に失敗しました' })
  }
})

calcRouter.post('/divination', requireReadingAuth, (req, res) => {
  try {
    const { birthDate, birthTime, birthplace, gender } = req.body as { birthDate?: string; birthTime?: string; birthplace?: string; gender?: string }

    if (!birthDate || !gender) {
      res.status(400).json({ error: '生年月日と性別は必須です' })
      return
    }

    const [year, month, day] = birthDate.split('-').map(Number)
    if (!year || !month || !day) {
      res.status(400).json({ error: '生年月日の形式が正しくありません' })
      return
    }

    const [birthHour, birthMinute] = birthTime
      ? birthTime.split(':').map(Number)
      : [undefined, 0]
    const details = birthShichuDetails(year, month, day, birthHour, birthMinute, birthplace)
    const nayin = calcNayin(details.shichu.day.stemIdx, details.shichu.day.branchIdx)
    const sukuyo = getSukuyo(year, month, day)

    const lifePathNumber = calcLifePathNumber(birthDate)
    const numerologyProfile = calcNumerologyProfile(year, month, day)

    const kyuseiProfile = calcKyuseiProfile(year, month, day, birthHour, birthMinute)
    const timing = calcTimingCycles(year, month, day, birthHour, birthMinute, gender === 'male' ? 'male' : 'female', undefined, details.birthClocks)
    const ziwei = calcZiwei(year, month, day, birthHour, gender === 'male' ? 'male' : 'female', birthplace, birthMinute)
    const current = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', year: 'numeric' }).format(new Date()))
    const astrology = calcAstrology(year, month, day, birthHour, birthMinute, birthplace, Array.from({ length: 10 }, (_, i) => current + i))

    res.json({
      ...details,
      nayin,
      sanmei: { shukumeiStar: details.sanmeiStar, chusatsu: details.chusatsu },
      sukuyo,
      lifePathNumber,
      numerologyProfile,
      honmeiName: kyuseiProfile.yearStar ?? '',
      kyuseiProfile,
      timing,
      birthplace: birthplace || null,
      ziwei,
      astrology,
    })
  } catch (err) {
    console.error('Divination calc error:', err)
    res.status(500).json({ error: '占術計算に失敗しました' })
  }
})
