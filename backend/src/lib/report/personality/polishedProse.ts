import type { PersonalityOutputParagraph } from './types.js'

const edits: Readonly<Record<string, string>> = {
  'reviewed:f5b0c4e95b4ba213': '周囲の変化が小さいうちに気づくことがあります。気になった出来事を一つ覚えておくと、あとで何が引っかかったかを振り返りやすくなります。',
  'reviewed:c1fbd3ed351c3ad9': '以前と気持ちが変わったら、何がきっかけだったかを短く伝えると、相手も今の希望を理解しやすくなります。',
  'reviewed:b7246b6a79061b49': '新しい場でも会話を始めやすい人です。私生活や本音は、安心して話せると感じた相手に少しずつ伝えます。',
  'reviewed:47adfcc841c022a4': '誘われると、相手の都合を尊重して応じることがあります。自分から気持ちを伝える場面では、どんな関係を築きたいかを確かめてから動く傾向があります。',
  'reviewed:b64746dcd54cde90': '仕事や趣味にそれぞれ時間を使える関係だと、一緒に過ごす時間ものびのびと楽しみやすい読みです。',
  'reviewed:2be4aa74fb971044': '大切な相手が困っているときは、一緒に考えたり手を貸したりします。助け合える経験を通じて、親しさが深まりやすい読みです。',
  'reviewed:d4aa61b590f371f5': '相手の予定や考えが見えないと、気がかりが続くことがあります。どんな連絡や会うペースならお互いに心地よいかを聞くと、話し合いを始めやすくなります。',
  'reviewed:a3fde1af4f1c6d76': '家族と外出や行事を楽しむ時間も、それぞれの仕事や活動を進める時間も大切にします。どの日を一緒に過ごすか相談できる暮らしが合いやすい読みです。',
  'reviewed:7e5969fea0ce84ef': '実家とも、会う頻度や手伝える範囲を自分で決められると、無理なく関わりやすい読みです。',
  'reviewed:7b0176332ca2447b': '親しい相手には、自分が大切にされていることを言葉や行動で確かめたくなる面があります。家の用事で負担を感じたときは、何を頼みたいかを伝えると話しやすくなります。',
  'reviewed:896f90480b5b3407': '親しい人の依頼は引き受けがちです。途中で判断が必要になったときも、自分で抱え込みやすいところがあります。',
  'reviewed:f29f9ff59d54b7ea': '人とのやり取りが少ない細かな作業が続くと、窮屈さを感じやすい読みです。着手は早くても同じ作業が長引くと意欲が変わりやすいので、工程ごとに区切りがあると進めやすくなります。',
  'reviewed:5a397c438e081645': '紹介や活動先でのつながりが、仕事の機会になりやすい読みです。普段の暮らしを守りながら、食事や趣味など楽しみにしていることにはお金を使う面があります。',
  'reviewed:b32a28ff1e4567b9': '引き受ける仕事が増えたら、報酬と準備にかかる費用を一件ずつ比べると、手元に残る金額を把握しやすくなります。',
  'reviewed:3ef24a511d4fbc7b': '相手のために予定外の作業まで引き受けたときは、見積もりに含めた範囲と、追加でかかる費用を確かめてみてください。',
}

export function polishSourceParagraph(paragraph: PersonalityOutputParagraph): PersonalityOutputParagraph {
  const text = edits[paragraph.id]
  if (!text) return paragraph
  return {
    ...paragraph,
    id: `wording:${paragraph.id}`,
    text,
    reviewId: undefined,
    reviewStatus: 'composition_revised',
    derivedFrom: [...new Set([paragraph.id, ...(paragraph.derivedFrom ?? [])])],
    derivationNote: '出典の根拠を引き継ぎ、日常の行動が伝わる表現へ調整。',
  }
}
