import type { Chapter } from './types'

const guideChapters = [
  'personality-01', 'personality-02', 'personality-07', 'personality-05',
  'personality-08', 'personality-09', 'personality-11', 'personality-13',
]
const overviewChapters = ['personality-06', 'personality-04']

export function personalManual(chapters: readonly Chapter[]) {
  const entries = chapters.flatMap(chapter => {
    const section = chapter.sections?.find(item => item.body.trim())
    const firstParagraph = section?.body.trim().split(/\n\s*\n/u, 1)[0]
    const title = chapter.title.trim() || firstParagraph || chapter.sub.trim()
    if (!title) return []
    return [{
      id: chapter.id,
      href: `/you/chapters/${chapter.id}`,
      label: section?.heading.trim() || chapter.sub.trim() || title,
      title,
      excerpt: firstParagraph || title,
    }]
  })
  if (!entries.length) return undefined

  const byId = new Map(entries.map(entry => [entry.id, entry]))
  const select = (ids: readonly string[]) => ids.map(id => byId.get(id)).filter(entry => entry !== undefined)
  const guide = select(guideChapters)
  return { overview: select(overviewChapters), chapters: guide.length ? guide : entries.slice(0, guideChapters.length) }
}

export type PersonalManualReading = NonNullable<ReturnType<typeof personalManual>>
