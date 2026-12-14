import type { ReadingSection } from './types'

// Display-only filtering: keep source evidence intact for calculation and AI context.
export function visibleYearSections(sections: ReadingSection[]) {
  return sections.filter(section => section.heading.trim() !== '根拠と期間')
}

export type YearEvidence = { family?: string; system?: string; detail?: string }

export function personalYearProse(text: string, evidence: readonly YearEvidence[] = []) {
  const prose = text.replace(/(?:年齢の面では、関係の形を考える人が増えやすい年代にあたります|人生の時期としては、恋愛や結婚が身近な話題になりやすい年代です|年齢の流れから見ると、人との縁を形にするかどうかを考える人が多い頃です)。/gu, '')
  return prose.replace(/この年は、人生の大きな流れが切り替わる節目でも(あります|ありました)。/u, (sentence, tense) => {
    const ending = tense === 'あります' ? '切り替わります。' : '切り替わりました。'
    const periods = evidence.filter(item => item.family === 'timeline-v3').flatMap(item => {
      const bazi = item.system === '四柱推命' && item.detail?.match(/^大運(.{2})開始（(\d{4}年\d{1,2}月)）$/u)
      if (bazi) return [`四柱推命では${bazi[2]}に大運が${bazi[1]}へ${ending}`]
      const vedic = item.system === 'インド占星術' && item.detail?.match(/^マハーダシャー\w+開始（(\d{4}年\d{1,2}月)）$/u)
      return vedic ? [`インド占星術では${vedic[1]}に長い周期が${ending}`] : []
    })
    return periods.join('') || sentence
  })
}

export function keepReadingVisible(status: string, years: readonly unknown[], chapters: readonly unknown[]) {
  return status === 'ready' && years.length > 0 && chapters.length > 0
}
