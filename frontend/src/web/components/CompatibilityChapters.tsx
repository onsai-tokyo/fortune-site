import { IconChevron } from './icons'
import { Card } from './ui'
import type { CompatibilityChapter } from '../data/compatibilityChapters'

export function CompatibilityChapters({ chapters }: { chapters: CompatibilityChapter[] }) {
  return <div className="min-w-0 space-y-5">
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
        {chapter.sections.length > 0 && <details className="group mt-3">
          <summary className="block cursor-pointer list-none rounded-sm focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="line-clamp-2 text-sm leading-[1.85] text-fl-body group-open:hidden">{chapter.sections[0].body}</span>
            <span className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-fl-moss underline underline-offset-4">
              <span className="group-open:hidden">詳しく読む</span>
              <span className="hidden group-open:inline">閉じる</span>
              <IconChevron size={14} className="group-open:rotate-90" />
            </span>
          </summary>
          <div className="space-y-4 border-t border-fl-line pt-4">
            {chapter.sections.map(({ heading, body }, index) => <div key={index}>
              {heading && heading !== chapter.name && <h3 className="mb-2 mt-0 text-base font-medium">{heading}</h3>}
              <p className="m-0 whitespace-pre-wrap text-sm leading-[1.9] text-fl-body">{body}</p>
            </div>)}
          </div>
        </details>}
      </Card>
    </article>)}

    <a href="#compatibility-contents" className="inline-flex min-h-[44px] items-center text-sm text-fl-moss underline">目次へ戻る</a>
  </div>
}
