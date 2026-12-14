export const STEMS = '甲乙丙丁戊己庚辛壬癸'
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
export const STEM_ELEMENTS = '木木火火土土金金水水'
const ELEMENTS = [...'木火土金水']
export const GENERATES = [1, 2, 3, 4, 0]
export const CONTROLS = [2, 3, 4, 0, 1]

// 蔵干は本気・中気・余気の順。二十八元の切り替えとは別の表。
export const HIDDEN_STEMS = [
  [9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 4, 6],
  [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0],
]
export const mainHiddenStem = (branch: string) => STEMS[HIDDEN_STEMS[BRANCHES.indexOf(branch)][0]]
export const stemElement = (stem: string) => STEM_ELEMENTS[STEMS.indexOf(stem)]

export function calcTenGod(dayStemIdx: number, targetStemIdx: number): string {
  const dayElement = Math.floor(dayStemIdx / 2)
  const targetElement = Math.floor(targetStemIdx / 2)
  const samePolarity = dayStemIdx % 2 === targetStemIdx % 2
  if (dayElement === targetElement) return samePolarity ? '比肩' : '劫財'
  if (GENERATES[dayElement] === targetElement) return samePolarity ? '食神' : '傷官'
  if (CONTROLS[dayElement] === targetElement) return samePolarity ? '偏財' : '正財'
  if (CONTROLS[targetElement] === dayElement) return samePolarity ? '偏官' : '正官'
  return samePolarity ? '偏印' : '正印'
}

export const tenGod = (dayStem: string, stem: string) => calcTenGod(STEMS.indexOf(dayStem), STEMS.indexOf(stem))
export const spouseGodsFor = (gender?: string | null) => gender === 'male' ? ['偏財', '正財'] : gender === 'female' ? ['偏官', '正官'] : []

export type NatalPillars = Record<'year' | 'month' | 'day' | 'hour', string | null>
export const PILLAR_LABEL = { year: '年柱', month: '月柱', day: '日柱', hour: '時柱' } as const

export const STRENGTH_METHOD = '天干と蔵干の配分に月支の本気を加える簡易旺衰'
export function baziStrength(natal: NatalPillars) {
  if (!natal.day || !natal.month || !natal.year) return null
  const scores = Object.fromEntries(ELEMENTS.map(element => [element, 0])) as Record<string, number>
  for (const pillar of Object.values(natal)) {
    if (!pillar) continue
    scores[stemElement(pillar[0])] += 1
    HIDDEN_STEMS[BRANCHES.indexOf(pillar[1])].forEach((stemIndex, i) => {
      scores[STEM_ELEMENTS[stemIndex]] += [0.6, 0.3, 0.1][i]
    })
  }
  for (const element of ELEMENTS) scores[element] = Math.round(scores[element] * 10) / 10
  const seasonal = { ...scores }
  seasonal[stemElement(mainHiddenStem(natal.month[1]))] += 1.5
  const day = Math.floor(STEMS.indexOf(natal.day[0]) / 2)
  const resource = (day + 4) % 5
  const ratio = (seasonal[ELEMENTS[day]] + seasonal[ELEMENTS[resource]]) / Object.values(seasonal).reduce((a, b) => a + b, 0)
  const label = ratio >= 0.56 ? '身旺寄り' : ratio <= 0.44 ? '身弱寄り' : '中和寄り'
  const favorableElements = label === '身弱寄り' ? [ELEMENTS[resource], ELEMENTS[day]]
    : label === '身旺寄り' ? [ELEMENTS[GENERATES[day]], ELEMENTS[CONTROLS[day]]]
      : [...ELEMENTS].sort((a, b) => scores[a] - scores[b]).slice(0, 2)
  return { scores, label, supportRatio: Math.round(ratio * 100), favorableElements, method: STRENGTH_METHOD }
}

export function dayVoidBranches(dayPillar: string) {
  const stem = STEMS.indexOf(dayPillar[0])
  const branch = BRANCHES.indexOf(dayPillar[1])
  const first = (branch - stem + 10 + 12) % 12
  return BRANCHES[first] + BRANCHES[(first + 1) % 12]
}

export function annualContextNotes(dayPillar: string, annual: string, strength: ReturnType<typeof baziStrength>) {
  const labels: string[] = []
  if (strength?.favorableElements.includes(stemElement(annual[0]))) {
    labels.push(`年干${annual[0]}の${stemElement(annual[0])}は簡易旺衰での有利五行に当たります（年全体の補足）。`)
  }
  const empty = dayVoidBranches(dayPillar)
  if (empty.includes(annual[1])) labels.push(`日柱${dayPillar}の${empty}空亡に、年支${annual[1]}が当たります（年全体の補足）。`)
  return labels
}

const pair = (pairs: string[], a: string, b: string) => pairs.includes(a + b) || pairs.includes(b + a)
export const stemsCombine = (a: string, b: string) => pair(['甲己', '乙庚', '丙辛', '丁壬', '戊癸'], a, b)
export const branchesClash = (a: string, b: string) => pair(['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'], a, b)
export const branchesCombine = (a: string, b: string) => pair(['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'], a, b)
export const REVIEW_RELATIONS = ['冲', '破', '害', '刑', '自刑'] as const
export type BranchRelation = typeof REVIEW_RELATIONS[number] | '六合' | '三合'

export function branchRelations(a: string, b: string, extraBranches: readonly (string | undefined)[] = []): BranchRelation[] {
  const out: BranchRelation[] = []
  if (branchesClash(a, b)) out.push('冲')
  if (pair(['子酉', '丑辰', '寅亥', '卯午', '巳申', '未戌'], a, b)) out.push('破')
  if (pair(['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'], a, b)) out.push('害')
  if (pair(['寅巳', '巳申', '丑戌', '戌未', '子卯'], a, b)) out.push('刑')
  if (a === b && ['辰', '午', '酉', '亥'].includes(a)) out.push('自刑')
  if (branchesCombine(a, b)) out.push('六合')
  const present = new Set([a, b, ...extraBranches])
  if (a !== b && ['申子辰', '寅午戌', '亥卯未', '巳酉丑'].some(group =>
    group.includes(a) && group.includes(b) && [...group].every(branch => present.has(branch)))) out.push('三合')
  return out
}
