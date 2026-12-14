import { BRANCHES, PILLAR_LABEL, branchRelations, mainHiddenStem, stemsCombine, tenGod, type NatalPillars } from './bazi.js'

export const RELATIONSHIP_REVIEW_EVENT = '気づいていなかったすれ違いや、前提の違いが見えやすい'
export const RELATIONSHIP_REVIEW_THEME = '気づいていなかったすれ違いや、前提の違いを確かめること'
import { solarMonth, type evidencePeriod } from './calendar.js'
import type { ReportCardEvidence } from '../reportCards.js'

export type RelationshipPurpose = 'encounter' | 'progress' | 'review'
export type RelationshipRule = 'spouse_stem' | 'spouse_branch' | 'day_union' | 'day_review'
  | 'natal_spouse_union' | 'peach_blossom' | 'heavenly_joy' | 'partner_period'
export type RelationshipEvidence = {
  rule: RelationshipRule
  purpose: RelationshipPurpose
  system: '四柱推命' | 'インド占星術'
  origin: { id: string; label: string }
  natal: string[]
  period: ReturnType<typeof evidencePeriod>
  label: string
  condition: string
}
const PURPOSES: Record<RelationshipPurpose, string> = { encounter: '出会い', progress: '進展', review: '見直し' }
const CONDITION: Record<RelationshipRule, string> = {
  spouse_stem: '採用した配偶者星の通変星が天干に出る',
  spouse_branch: '採用した配偶者星の通変星が地支の本気に出る',
  day_union: '流運の地支が生まれた日の日支と六合を作る',
  day_review: '流運の地支が生まれた日の日支に作用する',
  natal_spouse_union: '流運の天干が命式に現れた配偶者星の天干と干合する',
  peach_blossom: '日支の組に対応する桃花が巡る',
  heavenly_joy: '出生年支に対応する天喜が巡る',
  partner_period: '出生時刻と配偶者を表す天体の採用条件が確定している',
}
const PEACH_BLOSSOM: Record<string, string> = {
  申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 亥: '子', 卯: '子', 未: '子', 巳: '午', 酉: '午', 丑: '午',
}
export function baziRelationshipEvidence(natal: NatalPillars, spouseGods: readonly string[], pillar: string, period: RelationshipEvidence['period']) {
  const day = natal.day!
  const column = period.calendar === 'solar-month' ? '月' : '年'
  const evidence: RelationshipEvidence[] = []
  const add = (rule: RelationshipRule, purpose: RelationshipPurpose, part: '干' | '支', label: string, natalRefs = [`日柱${day}`]) => {
    const origin = column + part + pillar[part === '干' ? 0 : 1]
    evidence.push({ rule, purpose, system: '四柱推命', origin: { id: `bazi:${period.start}:${origin}`, label: origin },
      natal: natalRefs, period, label, condition: CONDITION[rule] })
  }
  const stemGod = tenGod(day[0], pillar[0])
  const main = mainHiddenStem(pillar[1]), hiddenGod = tenGod(day[0], main)
  if (spouseGods.includes(stemGod)) add('spouse_stem', 'progress', '干', `天干に配偶者星の${stemGod}`)
  if (spouseGods.includes(hiddenGod)) add('spouse_branch', 'progress', '支', `地支に配偶者星の${hiddenGod}`)
  const relations = branchRelations(day[1], pillar[1])
  if (relations.includes('六合')) add('day_union', 'progress', '支', '日支と六合（縁がまとまりやすい）', [`日支${day[1]}`])
  const reviews: Record<string, string> = {
    冲: '日支と冲（関係が動きやすい）', 破: '日支と破（すれ違いに気づきやすい）',
    害: '日支と害', 刑: '日支と刑', 自刑: '日支と自刑',
  }
  for (const rel of relations) if (reviews[rel]) add('day_review', 'review', '支', reviews[rel], [`日支${day[1]}`])
  for (const col of ['year', 'month', 'hour'] as const) {
    const p = natal[col]
    if (!p || !stemsCombine(p[0], pillar[0])) continue
    const god = tenGod(day[0], p[0])
    if (spouseGods.includes(god)) add('natal_spouse_union', 'progress', '干', `${column}干${pillar[0]}が${PILLAR_LABEL[col]}の${god}${p[0]}と干合`,
      [`日柱${day}`, `${PILLAR_LABEL[col]}${p}`])
  }
  if (PEACH_BLOSSOM[day[1]] === pillar[1]) add('peach_blossom', 'encounter', '支', '桃花（交流や注目が増えやすい）', [`日支${day[1]}`])
  if (column === '年' && natal.year && BRANCHES[(21 - BRANCHES.indexOf(natal.year[1])) % 12] === pillar[1]) {
    add('heavenly_joy', 'encounter', '支', `年支${pillar[1]}が天喜`, [`出生年支${natal.year[1]}`])
  }
  return evidence
}

export function baziRelationshipMonths(natal: NatalPillars, spouseGods: readonly string[], year: number) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = (index + 1) % 12 + 1
    const { pillar, period } = solarMonth(year + Number(month === 1), month)
    return { month, pillar, period, evidence: baziRelationshipEvidence(natal, spouseGods, pillar, period) }
  })
}

/** Two readings of the same annual branch can describe progress, but count as one source. */
export function hasRelationshipProgressPattern(evidence: readonly RelationshipEvidence[]) {
  const rules = new Set(evidence.map(item => item.rule))
  const stem = rules.has('spouse_stem'), branch = rules.has('spouse_branch')
  return (stem && branch) || ((stem || branch) && rules.has('day_union'))
}

export function hasFormalizationEvidence(evidence: readonly RelationshipEvidence[]) {
  const stem = evidence.find(item => item.rule === 'spouse_stem')
  return Boolean(stem && evidence.some(item => item.origin.id !== stem.origin.id
    && (item.rule === 'spouse_branch' || item.rule === 'day_union')))
}

export function relationshipGroups(evidence: readonly RelationshipEvidence[]) {
  const groups = new Map<string, RelationshipEvidence[]>()
  for (const item of evidence) {
    const group = groups.get(item.origin.id) ?? []
    group.push(item)
    groups.set(item.origin.id, group)
  }
  return [...groups.values()]
}

function basisLabel(item: RelationshipEvidence) {
  if (item.rule !== 'spouse_branch') return item.label
  const hidden = mainHiddenStem(item.origin.label.at(-1)!)
  return item.label.replace('地支に', `蔵干${hidden}に`)
}

function basisLine(group: RelationshipEvidence[], includePeriod = true) {
  const first = group[0]
  const readings = group.map(item => `${PURPOSES[item.purpose]}「${basisLabel(item)}」`).join('、')
  const refs = [...new Set(group.flatMap(item => item.natal))]
  return `${first.system}　${first.origin.label}から${readings}（${refs.join('・')}${includePeriod ? `／${first.period.label}` : ''}）`
}

export function relationshipBasisLines(evidence: readonly RelationshipEvidence[], includePeriod = true) {
  return relationshipGroups(evidence).map(group => basisLine(group, includePeriod))
}

export function relationshipCardEvidence(evidence: readonly RelationshipEvidence[], who?: string): ReportCardEvidence[] {
  return relationshipGroups(evidence).map(group => ({
    family: 'relationship-rules', system: group[0].system, relationship: group,
    detail: who ? `${who}　${basisLine(group)}` : basisLine(group),
  }))
}
