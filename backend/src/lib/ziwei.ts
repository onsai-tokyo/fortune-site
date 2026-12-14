import { astro } from 'iztro'
import { Lunar } from 'lunar-javascript'
import { chartHourIndex, compareBirthClocks, type BirthClockComparison, type BirthClockReading } from './birthClocks.js'

export const FATE_LAB_ZIWEI_CONFIG = Object.freeze({
  yearDivide: 'normal' as const,
  horoscopeDivide: 'normal' as const,
  ageDivide: 'normal' as const,
  dayDivide: 'forward' as const,
  algorithm: 'default' as const,
})

export function configureFateLabZiwei(): void {
  astro.config({ ...FATE_LAB_ZIWEI_CONFIG, mutagens: {}, brightness: {} })
}

export function assertFateLabZiweiConfig(): void {
  const actual = astro.getConfig()
  for (const [key, expected] of Object.entries(FATE_LAB_ZIWEI_CONFIG)) {
    if (actual[key as keyof typeof FATE_LAB_ZIWEI_CONFIG] !== expected) {
      throw new Error(`iztro config drift: ${key}=${String(actual[key as keyof typeof FATE_LAB_ZIWEI_CONFIG])}; expected=${expected}`)
    }
  }
  if (Object.keys(actual.mutagens).length || Object.keys(actual.brightness).length) {
    throw new Error('iztro config drift: custom mutagens/brightness are not approved')
  }
}

// iztro 2.5.8の現行既定値を、FATE LABの明示設定として固定する。
configureFateLabZiwei()
assertFateLabZiweiConfig()

const STAR_DETAIL: Record<string, string> = {
  紫微: '統率、尊厳、全体をまとめる力', 天機: '思考、企画、変化への対応力', 太陽: '発信、行動力、社会への貢献', 武曲: '実務、決断、財務感覚',
  天同: '調和、受容、生活を楽しむ力', 廉貞: '情熱、規律、複雑な状況を扱う力', 天府: '安定、管理、資源を蓄える力', 太陰: '感受性、内面、蓄積と配慮',
  貪狼: '社交性、欲求、才芸と展開力', 巨門: '言葉、分析、疑問を深める力', 天相: '調整、公平性、支援と品位', 天梁: '保護、原則、経験から人を導く力',
  七殺: '突破、決断、緊張下での実行力', 破軍: '刷新、破壊と再構築、大きな転換力',
}

export function resolveZiweiStarDetail(value: string): string | undefined {
  const raw = value.trim()
  if (STAR_DETAIL[raw]) return STAR_DETAIL[raw]
  const stripped = raw.replace(/星$/, '')
  return STAR_DETAIL[stripped]
}

export const timeIndex = chartHourIndex
type ZiweiChart = ReturnType<typeof astro.bySolar>
type Gender = 'male' | 'female'

function ziweiChart(clock: BirthClockReading, gender: Gender) {
  return astro.bySolar(clock.date, timeIndex(clock.hour), gender, true, 'ja-JP')
}

const normalizePalace = (value: string) => value.replaceAll('祿', '禄').replace(/宮$/, '')
const palacePosition = (palace: ZiweiChart['palaces'][number] | undefined) =>
  palace ? { name: normalizePalace(palace.name), branch: palace.earthlyBranch } : null
const lunarNewYear = (year: number) => Lunar.fromYmd(year, 1, 1).getSolar().toYmd()

function yearPlacement(chart: ZiweiChart, year: number) {
  // With the adopted normal year boundary, July 1 always falls inside the named lunar year.
  const { yearly } = chart.horoscope(`${year}-07-01`)
  const lifePalace = palacePosition(chart.palaces[yearly.index])
  const annualSpouse = yearly.palaceNames.findIndex(name => normalizePalace(name) === '夫妻')
  const natalSpouse = chart.palaces.findIndex(palace => normalizePalace(palace.name) === '夫妻')
  const mutagenNames = ['化禄', '化権', '化科', '化忌'] as const
  const mutagenPlacements = yearly.mutagen.map((star, index) => {
    const owners = chart.palaces.filter(candidate => [...candidate.majorStars, ...candidate.minorStars, ...candidate.adjectiveStars].some(entry => entry.name === star))
    const owner = owners.length === 1 ? palacePosition(owners[0]) : null
    return { mutagen: mutagenNames[index]!, star, palace: owner?.name ?? '', branch: owner?.branch ?? null }
  })
  const signals: string[] = []
  const palace = lifePalace?.name
  if (palace === '官禄' || palace === '財帛') signals.push('practicality', 'responsibility')
  if (palace === '夫妻') signals.push('harmony', 'stability')
  if (palace === '命') signals.push('initiative', 'transformation')
  if (palace === '遷移') signals.push('transformation', 'exploration')
  if (palace === '田宅') signals.push('stability', 'transformation')
  return {
    year, heavenlyStem: yearly.heavenlyStem, earthlyBranch: yearly.earthlyBranch,
    period: { calendar: 'lunar-year' as const, start: lunarNewYear(year), endExclusive: lunarNewYear(year + 1) },
    lifePalace, annualSpousePalace: palacePosition(chart.palaces[annualSpouse]),
    natalSpousePalace: palacePosition(chart.palaces[natalSpouse]),
    spouseOverlap: annualSpouse >= 0 && annualSpouse === natalSpouse,
    activePalaces: lifePalace ? [String(chart.palaces[yearly.index].name).replaceAll('祿', '禄')] : [],
    mutagenStars: yearly.mutagen, mutagenPlacements, signals,
  }
}

export type ZiweiYearPlacement = ReturnType<typeof yearPlacement>
export type ZiweiYearComparison = { standard: ZiweiYearPlacement; apparent: ZiweiYearPlacement | null }

export function ziweiBirthChartReader(clocks: BirthClockComparison, gender: Gender) {
  assertFateLabZiweiConfig()
  const standard = ziweiChart(clocks.standard, gender)
  const solar = clocks.status === 'available' ? clocks.apparent : null
  const apparent = solar
    ? solar.date === clocks.standard.date && timeIndex(solar.hour) === timeIndex(clocks.standard.hour)
      ? standard : ziweiChart(solar, gender)
    : null
  const years = new Map<number, ZiweiYearComparison>()
  return {
    standard, apparent,
    year(year: number): ZiweiYearComparison {
      const cached = years.get(year)
      if (cached) return cached
      const civil = yearPlacement(standard, year)
      const result = { standard: civil, apparent: apparent === standard ? civil : apparent ? yearPlacement(apparent, year) : null }
      years.set(year, result)
      return result
    },
  }
}

function displayPalaces(chart: ZiweiChart) {
  return chart.palaces.map(palace => ({
    name: palace.name,
    heavenlyStem: palace.heavenlyStem,
    earthlyBranch: palace.earthlyBranch,
    isBodyPalace: palace.isBodyPalace,
    majorStars: palace.majorStars.map(star => ({
      name: star.name,
      brightness: star.brightness || '',
      mutagen: star.mutagen || '',
      detail: resolveZiweiStarDetail(star.name) ?? 'この宮位のテーマを具体化する主星',
    })),
    minorStars: palace.minorStars.map(star => star.name),
    decadal: palace.decadal,
  }))
}

export function calcZiwei(year: number, month: number, day: number, hour: number | undefined, gender: Gender, birthplace?: string, minute = 0) {
  const clocks = compareBirthClocks(year, month, day, hour, minute, birthplace)
  if (!clocks) {
    return { available: false as const, birthplace: birthplace || '未選択', reason: '紫微斗数は出生時刻が必要なため算出できません。' }
  }
  const reader = ziweiBirthChartReader(clocks, gender)
  const chart = reader.standard
  const annual = Array.from({ length: 43 }, (_, offset) => reader.year(year + 18 + offset))
  return {
    available: true as const,
    birthplace: birthplace || '未選択',
    standardTimeNote: '日本標準時（JST）の比較盤',
    primaryConvention: reader.apparent ? 'apparent-solar' as const : 'jst' as const,
    solarDate: chart.solarDate,
    lunarDate: chart.lunarDate,
    time: chart.time,
    timeRange: chart.timeRange,
    fiveElementsClass: chart.fiveElementsClass,
    soul: chart.soul,
    body: chart.body,
    earthlyBranchOfSoulPalace: chart.earthlyBranchOfSoulPalace,
    earthlyBranchOfBodyPalace: chart.earthlyBranchOfBodyPalace,
    clocks, palaces: displayPalaces(chart), annual: annual.map(entry => entry.standard),
    apparentSolar: reader.apparent && clocks.apparent ? {
      clock: clocks.apparent, soul: reader.apparent.earthlyBranchOfSoulPalace, palaces: displayPalaces(reader.apparent),
      annual: annual.flatMap(entry => entry.apparent ?? []),
    } : null,
  }
}
