import { Link } from 'react-router-dom'
import { Card } from './ui'
import { IconChevron } from './icons'
import catalog from '../data/personalManualCatalog.json'
import type { PersonalManualReading } from '../data/personalManual'
import type { PersonalManualIdentity } from '../data/personalManualIdentity'

const mansions: Record<string, { name: string; nickname: string }> = catalog.mansions
const elements: Record<string, string> = catalog.elements

export default function PersonalManual({ reading, identity }: { reading: PersonalManualReading; identity?: PersonalManualIdentity }) {
  const stem = identity?.dayPillar[0]
  const type = identity && mansions[identity.mansion]
  const element = stem && elements[stem]

  return <div className="grid gap-5 pb-7">
    {(type || reading.overview.length > 0) && <Card className="grid gap-4 break-words p-5">
      {type && identity && <div className="grid min-w-0 gap-1">
        <p className="m-0 text-xs font-medium text-fl-moss">{identity.mansion}宿 ・ 日干 {stem}</p>
        <h3 className="m-0 text-xl font-medium leading-relaxed">{element ? `${element}の ${type.name}` : type.name}</h3>
        <p className="m-0 text-sm leading-relaxed text-fl-body">ニックネーム　{type.nickname}</p>
      </div>}
      {reading.overview.length > 0 && <dl className={`m-0 grid gap-3 ${type ? 'border-t border-fl-line pt-4' : ''}`}>
        {reading.overview.map(({ id, href, label, title }) => (
          <div key={id}>
            <dt className="text-xs font-medium text-fl-moss">{label}</dt>
            <dd className="m-0 mt-1 text-sm leading-[1.85] text-fl-body">
              <Link to={href} className="underline-offset-4 hover:underline">{title}</Link>
            </dd>
          </div>
        ))}
      </dl>}
    </Card>}

    <div className="min-w-0">
      <h3 className="m-0 mb-2 text-base font-medium">性格の{reading.chapters.length}章</h3>
      <Card className="divide-y divide-fl-line">
        {reading.chapters.map(({ id, href, label, title, excerpt }) => (
          <details key={id} className="group min-w-0">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{label}</span>
                {title !== label && <span aria-hidden="true" className="mt-1 line-clamp-1 text-[13px] leading-relaxed text-fl-body group-open:hidden">{title}</span>}
              </span>
              <IconChevron size={16} className="shrink-0 text-fl-muted group-open:rotate-90" />
            </summary>
            <p className="m-0 whitespace-pre-line break-words px-4 text-sm leading-[1.85] text-fl-body">{excerpt}</p>
            <Link to={href} aria-label={`${label}の詳しい鑑定を読む`} className="mx-4 mb-1.5 inline-flex min-h-[44px] items-center text-sm font-medium text-fl-moss underline underline-offset-4">詳しい鑑定を読む</Link>
          </details>
        ))}
      </Card>
    </div>
  </div>
}
