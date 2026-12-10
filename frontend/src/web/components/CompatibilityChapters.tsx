import { IconChevron } from './icons'
import { Card } from './ui'
import type { CompatibilityBasis, CompatibilityChapter } from '../data/compatibilityChapters'

export function CompatibilityChapters({ chapters, basis }: { chapters: CompatibilityChapter[]; basis?: CompatibilityBasis }) {
  return <div className="min-w-0 space-y-5">
    {basis && <details className="group/basis rounded-md border border-fl-line px-3">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-fl-moss focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
        <IconChevron size={14} className="group-open/basis:rotate-90" />
        鑑定の根拠
      </summary>
      <dl className="m-0 space-y-2 pb-3 text-sm leading-relaxed text-fl-body">
        <div>
          <dt className="font-medium">日柱　{basis.dayPillars.self} × {basis.dayPillars.partner}</dt>
          <dd className="m-0">あなたから見た相手は{basis.dayPillars.selfSeesPartner}。相手から見たあなたは{basis.dayPillars.partnerSeesSelf}。</dd>
          {basis.dayPillars.branch !== '目立つ結合・冲なし' && <dd className="m-0">日支の関係は{basis.dayPillars.branch}。</dd>}
        </div>
        <div>
          <dt className="font-medium">宿曜　{[basis.sukuyo.family, basis.sukuyo.distance].filter(Boolean).join('・')}</dt>
          <dd className="m-0">{basis.sukuyo.selfSeesPartner === basis.sukuyo.partnerSeesSelf
            ? `お互いから見た相手は${basis.sukuyo.selfSeesPartner}。`
            : `あなたから見た相手は${basis.sukuyo.selfSeesPartner}。相手から見たあなたは${basis.sukuyo.partnerSeesSelf}。`}</dd>
        </div>
      </dl>
    </details>}
    <nav id="compatibility-contents" aria-label="相性の目次" className="scroll-mt-24">
      <h2 className="m-0 border-b border-fl-line pb-2 text-lg font-medium">目次</h2>
      <ol className="m-0 list-none p-0">
        {chapters.map(chapter => (
          <li key={chapter.id} className="border-b border-fl-line">
            <a href={`#${chapter.id}`} className="flex min-h-[44px] items-center gap-3 rounded-sm text-sm leading-relaxed hover:underline focus-visible:outline-fl-moss">
              <span aria-hidden="true" className="shrink-0 text-xs tabular-nums text-fl-moss">{chapter.number}</span>
              <span className="min-w-0 flex-1 break-words">{chapter.name}</span>
              <IconChevron size={15} className="shrink-0 text-fl-moss" />
            </a>
          </li>
        ))}
      </ol>
    </nav>

    {chapters.map(chapter => <article key={chapter.id} id={chapter.id} className="scroll-mt-24" aria-labelledby={`${chapter.id}-title`}>
      <Card className="min-w-0 break-words p-5">
        <h2 id={`${chapter.id}-title`} className="m-0 text-lg font-medium leading-relaxed">{chapter.name}</h2>
        {chapter.headline !== chapter.name && <p className="mb-0 mt-2 text-[15px] font-medium leading-[1.85]">{chapter.headline}</p>}
        {chapter.locked && <p className="mb-0 mt-3 text-sm text-fl-body">この章はロックされています。</p>}
        {chapter.readingNote && <p className="mb-0 mt-3 text-sm leading-relaxed text-fl-body">{chapter.readingNote}</p>}
        {chapter.sections.length > 0 && <details className="group/chapter mt-3">
          <summary className="block cursor-pointer list-none rounded-sm focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="line-clamp-2 text-sm leading-[1.85] text-fl-body group-open/chapter:hidden">{chapter.shortReading ?? chapter.sections[0].body}</span>
            <span className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-fl-moss underline underline-offset-4">
              <span className="group-open/chapter:hidden">詳しく読む</span>
              <span className="hidden group-open/chapter:inline">閉じる</span>
              <IconChevron size={14} className="group-open/chapter:rotate-90" />
            </span>
          </summary>
          {chapter.shortReading ? <div className="border-t border-fl-line pt-4 [&:has(>details[open])>p]:hidden">
            <p data-compatibility-short className="mb-2 mt-0 whitespace-pre-wrap text-sm leading-[1.9] text-fl-body">{chapter.shortReading}</p>
            <details className="group/full">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-fl-moss underline underline-offset-4 focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
                <span className="group-open/full:hidden">鑑定全文を見る</span>
                <span className="hidden group-open/full:inline">鑑定全文を閉じる</span>
                <IconChevron size={14} className="group-open/full:rotate-90" />
              </summary>
              <ChapterText chapter={chapter} />
            </details>
          </div> : <div className="border-t border-fl-line pt-4"><ChapterText chapter={chapter} /></div>}
        </details>}
      </Card>
    </article>)}

    <a href="#compatibility-contents" className="inline-flex min-h-[44px] items-center text-sm text-fl-moss underline">目次へ戻る</a>
  </div>
}

function ChapterText({ chapter }: { chapter: CompatibilityChapter }) {
  return <div className="space-y-4">
    {chapter.sections.map(({ heading, body }, index) => <div key={index}>
      {heading && heading !== chapter.name && <h3 className="mb-2 mt-0 text-base font-medium">{heading}</h3>}
      <p className="m-0 whitespace-pre-wrap text-sm leading-[1.9] text-fl-body">{body}</p>
    </div>)}
  </div>
}
