import type { ReadingSection } from './types'

export type CompatibilityCard = {
  id: string
  title: string
  summary?: string
  scope?: string
  access?: { locked: boolean }
  pages?: { label?: string; text?: string }[]
  sections?: { heading?: string; body?: string }[]
  shortReading?: string
  readingNote?: string
}

export type CompatibilityBasis = {
  dayPillars: { self: string; partner: string; selfSeesPartner: string; partnerSeesSelf: string; branch: string }
  sukuyo: { family: string; distance: string | null; selfSeesPartner: string; partnerSeesSelf: string }
}

export type CompatibilityReport = {
  cards?: CompatibilityCard[]
  compatibilityBasis?: CompatibilityBasis
}

export type CompatibilityChapter = {
  id: string
  number: number
  name: string
  headline: string
  sections: ReadingSection[]
  locked: boolean
  shortReading?: string
  readingNote?: string
}

export function compatibilityChapters(cards: readonly CompatibilityCard[]): CompatibilityChapter[] {
  const chapters = new Map<number, CompatibilityChapter>()
  for (const card of cards) {
    const number = Number(/^compat-v24-([1-7])$/.exec(card.id)?.[1])
    if (!number || (card.scope && card.scope !== 'couple') || chapters.has(number)) continue
    const locked = card.access?.locked === true
    const sections = locked ? [] : (card.sections?.length
      ? card.sections.map(section => ({ heading: section.heading ?? '', body: section.body ?? '' }))
      : (card.pages ?? []).map(page => ({ heading: page.label ?? '', body: page.text ?? '' }))
    ).filter(section => section.body.trim())
    const shortReading = sections.length && typeof card.shortReading === 'string' ? card.shortReading.trim() : ''
    const readingNote = sections.length && typeof card.readingNote === 'string' ? card.readingNote.trim() : ''
    chapters.set(number, {
      id: card.id, number,
      name: card.summary?.trim() || sections[0]?.heading || card.title,
      headline: card.title,
      sections,
      locked,
      ...(shortReading && { shortReading }),
      ...(readingNote && { readingNote }),
    })
  }
  return [...chapters.values()].sort((a, b) => a.number - b.number)
}
