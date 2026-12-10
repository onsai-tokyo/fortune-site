import { Card } from './ui'
import { IconChevron } from './icons'
import catalog from '../data/personalManualCatalog.json'
import type { PersonalManualIdentity } from '../data/personalManualIdentity'

const mansions: Record<string, { name: string; nickname: string; intro: string; scene: string; strengths: string[]; cautions: string[]; chapters: { label: string; text: string }[]; captions: Record<string, string> }> = catalog.mansions
const elements: Record<string, string> = catalog.elements
const dayPhrases: Record<string, string> = catalog.dayPhrases

export default function PersonalManual({ mansion, dayPillar }: PersonalManualIdentity) {
  const manual = mansions[mansion]
  const stem = dayPillar[0]
  const caption = manual?.captions[stem]
  const dayPhrase = dayPhrases[dayPillar]
  if (!manual || !caption || !dayPhrase) return null

  return <div className="grid gap-5 pb-7">
    <Card className="grid gap-4 break-words p-5">
      <div className="grid min-w-0 gap-1">
        <p className="m-0 text-xs font-medium text-fl-moss">{mansion}宿 ・ 日干 {stem}</p>
        <h3 className="m-0 text-xl font-medium leading-relaxed">{elements[stem]}の {manual.name}</h3>
        <p className="m-0 text-sm leading-relaxed text-fl-body">ニックネーム　{manual.nickname}</p>
      </div>
      <p className="m-0 text-[17px] font-medium leading-[1.8]">{caption}</p>
      <dl className="m-0 grid gap-3 border-t border-fl-line pt-4">
        <div>
          <dt className="text-xs font-medium text-fl-moss">ひとことで</dt>
          <dd className="m-0 mt-1 text-sm leading-[1.85] text-fl-body">{manual.intro}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-fl-moss">ふだんの行動</dt>
          <dd className="m-0 mt-1 text-sm leading-[1.85] text-fl-body">{manual.scene}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-fl-moss">日柱の一言</dt>
          <dd className="m-0 mt-1 text-sm leading-[1.85] text-fl-body">{dayPhrase}</dd>
        </div>
      </dl>
    </Card>

    <div className="grid min-w-0 gap-3">
      {[{ title: 'とくい', items: manual.strengths }, { title: 'ちゅうい', items: manual.cautions }].map(({ title, items }) => (
        <Card key={title} className="min-w-0 break-words p-5">
          <h3 className="m-0 text-base font-medium">{title}</h3>
          <ul className="m-0 mt-2 list-disc space-y-2 pl-5 text-sm leading-[1.85] text-fl-body">
            {items.map(item => <li key={item}>{item}</li>)}
          </ul>
        </Card>
      ))}
    </div>

    <div className="min-w-0">
      <h3 className="m-0 mb-2 text-base font-medium">性格の8章</h3>
      <Card className="divide-y divide-fl-line">
        {manual.chapters.map(({ label, text }) => (
          <details key={label} className="group min-w-0">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span aria-hidden="true" className="mt-1 line-clamp-1 text-[13px] leading-relaxed text-fl-body group-open:hidden">{text}</span>
              </span>
              <IconChevron size={16} className="shrink-0 text-fl-moss group-open:rotate-90" />
            </summary>
            <p className="m-0 break-words px-4 pb-4 text-sm leading-[1.85] text-fl-body">{text}</p>
          </details>
        ))}
      </Card>
    </div>
  </div>
}
