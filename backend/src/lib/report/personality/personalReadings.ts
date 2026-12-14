import {
  houseRuler, leadingHiddenStemDetail, planetPosition,
  type Pillar, type Planet, type TopicReading, type WesternChart,
} from './topicReadings.js'

const stems = {
  甲: 'まだ輪郭がはっきりしないことにも、自分なりの進む方向を決めると力が出やすい人です。',
  乙: '周りの条件を見ながら、続けられるやり方を少しずつ育てていきやすい人です。',
  丙: '自分が大切にしたいことが伝わり、人がそれを受け取って動くところに手応えを感じやすい人です。',
  丁: '気になった一つのことを丁寧に扱い、身近な誰かに届く形にすると手応えを感じやすい人です。',
  戊: '変化があるときほど、次に使う人にも頼りになる土台を作ることを大切にしやすい人です。',
  己: '人や仕事の小さな変化に気づき、続けられる環境を整えるところに持ち味が出やすい人です。',
  庚: '込み入った状況でも、今決めるべきことを絞り、進むための基準を作りやすい人です。',
  辛: '大切にしたい基準を選び、手を入れた結果が細部に表れることに手応えを感じやすい人です。',
  壬: '別々に見えていた情報や経験をつなぎ、進み方の選択肢を広げやすい人です。',
  癸: 'まだ言葉になっていない小さな変化を受け取り、時間をかけて理解を深めやすい人です。',
} as const

const signElements: Readonly<Record<string, keyof typeof westernStyles>> = {
  牡羊座: 'fire', 獅子座: 'fire', 射手座: 'fire',
  牡牛座: 'earth', 乙女座: 'earth', 山羊座: 'earth',
  双子座: 'air', 天秤座: 'air', 水瓶座: 'air',
  蟹座: 'water', 蠍座: 'water', 魚座: 'water',
}

const westernStyles = {
  fire: {
    thinking: '具体的にどこから動けるかを先に考えやすい人です。返事を急ぐ場面では、今日決められる範囲を伝えると次に進みやすくなります。',
    feeling: '気持ちが動くと、何をしたいかが先に言葉になりやすい読みです。決め事の途中なら、今すぐ話したいことと、少し時間を取って話したいことを分けると伝わりやすくなります。',
    recovery: 'いくつも決め事が続いた日は、自分で選んだ小さな用事を一つ終えると、次に向けて気持ちを切り替えやすい読みです。',
    outer: '初めての場では、先にできることを示すと、相手に動き方が伝わりやすい読みです。共同作業の始まりでは、まず試したい一つを出すと話が進みやすくなります。',
  },
  earth: {
    thinking: '期限やかけられる手間を一つずつ揃えると、考えがまとまりやすい人です。案がいくつも並んだ場面では、どれから試せるかを考えると選びやすくなります。',
    feeling: '気になることがあったときは、何が変わったかを確認できると気持ちを言葉にしやすい読みです。予定がずれた場面では、困ったことを一つに絞って伝えると話が進みやすくなります。',
    recovery: '予定を崩す用事が続いた日は、食事や片付けのように順番を選べる日課へ戻ると、落ち着く時間を取りやすい読みです。',
    outer: '初めての場では、何を確認し、何を引き受けられるかを具体的に示すと持ち味が伝わります。頼まれたことを始める前に、できる範囲を一つ伝えると協力しやすくなります。',
  },
  air: {
    thinking: 'いくつかの案を出して、選び方によって何が変わるかを考えます。相談では、分かっている事実と、これから試せる案を分けて話すと伝わりやすくなります。',
    feeling: '気持ちを整理するときは、何が起きて、どう受け取ったかを言葉にしやすい読みです。意見が違うときは、相手の考えを聞いたうえで、自分が引っかかった点を一つ伝えると話し合いやすくなります。',
    recovery: '人の意見を聞き続けた日は、気になったことを書き出すと頭の中を整理しやすい読みです。結論を急がず話を聞いてくれる人に、短く話してみるのも一つの方法です。',
    outer: '初めての場では、質問を一つ投げかけると相手と接点を見つけやすい読みです。話をつなぐときは、違った意見が出た理由も一度聞くと、場の状況を把握しやすくなります。',
  },
  water: {
    thinking: '言葉に出た希望と、その背景を合わせて考えやすい人です。判断を求められたときは、聞いた事実と自分が感じ取ったことを言い分けると、考えを共有しやすくなります。',
    feeling: '場の雰囲気を受け取ってから、自分がどんな気持ちだったかに気づきやすい読みです。先に返事を求められたときは、ひと息置いてから希望を一つ伝えると無理を減らしやすくなります。',
    recovery: '気を配る場面が続いた日は、ひとりで過ごせる短い時間を取り、今も気になることだけを考えると、自分のペースを取り戻しやすい読みです。',
    outer: '初めての場では、相手の話し方や場の調子を見てから声をかけやすい読みです。話を聞くだけで終わりそうなときは、自分も関心を持った点を一つ返すとやり取りが続きます。',
  },
}

const tenGodGroup: Readonly<Record<string, keyof typeof pillarStyles>> = {
  比肩: 'peer', 劫財: 'peer', 食神: 'expression', 傷官: 'expression', 偏財: 'resource', 正財: 'resource',
  偏官: 'responsibility', 正官: 'responsibility', 偏印: 'research', 正印: 'research',
}

const pillarStyles = {
  peer: {
    thinking: '他の人の案を聞いたあとも、自分ならどうするかを一度立て直すと考えがまとまりやすい読みです。',
    learning: '同じ課題に取り組む人の手順を見て、自分の案と比べると理解が深まりやすい読みです。',
    feeling: '周囲に合わせることが続くと、自分の希望が後回しになりやすいので、先に自分で決めたいことを一つ伝えると話し合いやすくなります。',
    recovery: '人に合わせる場面が続いたら、自分の順番で進められる予定を短く入れると、何を続けたいかを考えやすくなります。',
    outer: '外では、最初に自分なりの案を出し、どこまで引き受けられるかを示すと意見が伝わりやすい読みです。',
    friends: '心地よく付き合いやすいのは、同じ活動に関わっていても、それぞれの考えや時間を持てる相手との関係です。次に一緒にすることと、各自で続けることが分かると誘いやすくなります。',
    family: '暮らしを共にするときは、一緒に決める用事と自分で決める時間を分けておくと話し合いやすい読みです。休日の予定など、小さなことから各自の希望を出せます。',
    team: 'チームでは、各自の案を持ち寄ったあと、誰がどの判断を引き受けるかを決める役割で動きやすい読みです。',
    setting: '裁量を持てる作業と、途中で結果を共有できる場の両方があると、力を使いやすい読みです。',
    money: '共通の出費と各自が自由に使う分を分けておくと、出した費用と受けられる協力を整理しやすい読みです。',
  },
  expression: {
    thinking: '言葉だけで決めにくいときは、小さな案を見える形にし、どこを直すか考えると判断が進みやすい読みです。',
    learning: '学んだことを説明文や試作品にして、別の人が使えるかを確かめると理解が深まりやすい読みです。',
    feeling: '気になった場面を一つ思い出して、どうしてほしかったかを短く言葉にすると気持ちを伝えやすい読みです。',
    recovery: '外の要求に応えることが続いた日は、自分が面白いと思う作業や表現に短時間だけ戻ると、手ごたえを取り戻しやすい読みです。',
    outer: '外では、気づいたことを言葉や見本にして示すと持ち味が伝わります。改善を提案するなら、気づいた点と変えた場合の例を一つずつ出しやすい人です。',
    friends: '感想や作品を持ち寄り、気になった点を話せる相手との交流が続きやすい読みです。意見を伝えるときは、感想を聞いてほしいか、一緒に直したいかを聞くと話が深まります。',
    family: '暮らしの小さな不便に気づいたときは、何を変えたいかを具体例で話すと家の中で協力を得やすい読みです。試してみることを一つ選ぶと、それぞれの希望を確かめられます。',
    team: 'チームでは、出てきた案を見える形にし、どこなら試せるかを伝える役割で持ち味が出やすい読みです。',
    setting: '下書きや試作の段階で反応を受け取り、出来上がるまで手を入れられる環境に力を使いやすい読みです。',
    money: '制作や学びに費用を使うときは、最初に使ってみたい用途を一つ決めると、続けて使うものが選びやすい読みです。',
  },
  resource: {
    thinking: '選択肢が多いときは、使える時間や手間を並べ、実際に続けられるものを選ぶと判断が進みやすい読みです。',
    learning: '学んだことを次の用事に一度使い、作業にかかる時間と仕上がりを振り返ると定着しやすい読みです。',
    feeling: '心配が増えたときは、負担になっている予定や分担を具体的に挙げると、何を相談したいか伝えやすい読みです。',
    recovery: '引き受けたことが重なったら、時間のかかる用事と短く済む用事を分け、いったん一つ終えるとペースを取り戻しやすい読みです。',
    outer: '外では、相手が今必要としていることを聞き、使える時間や手伝える範囲を出すと持ち味が伝わりやすい読みです。',
    friends: '行きたい場所や、一緒に済ませたい用事のように具体的な接点があると関係を育てやすい読みです。予定を提案するときは、相手が使える時間も聞くと続けやすくなります。',
    family: '暮らしを共にするときは、買い物や家の用事の分担を具体的に決めると安心につながりやすい読みです。予定が変わったときは、引き受けられる範囲から話すと進めやすくなります。',
    team: 'チームでは、必要な人手や時間を先に確認し、引き受けられる仕事を現実の段取りにする役割で動きやすい読みです。',
    setting: '使える人手や時間が共有され、引き受けた範囲の結果が見える環境に力を使いやすい読みです。',
    money: '使った金額と役に立った場面を合わせて振り返ると、次に優先する出費を選びやすい読みです。',
  },
  responsibility: {
    thinking: '案がいくつもあるときは、期限や守る条件を先に置くと、今決めることを絞りやすい読みです。',
    learning: '何ができれば完了かを決め、実際の手順を一度通してから見直すと身につきやすい読みです。',
    feeling: '引き受ける範囲が曖昧だと気がかりを抱えやすいので、決まったことと、まだ相談が要ることを分けて伝えると話しやすくなります。',
    recovery: '締め切りや決め事が続いたときは、自分がいま対応することを一つに絞ると、落ち着いて次の予定を決めやすい読みです。',
    outer: '外では、判断が必要な点と共有だけでよい点を示すと持ち味が伝わる読みです。期限や完成の条件を確認する場面で、周りが動きやすくなります。',
    friends: '小さな約束を守り、都合が変わったら相談できる人とは、安心して次の予定を立てやすい読みです。頼み事では期限と、無理なら断れることを一緒に伝えると関係を続けやすくなります。',
    family: '暮らしの約束は、決める人と実際に手を動かす人を分けて話すと納得しやすい読みです。今週だけ変えることを決めておくと、状況に合わせて調整できます。',
    team: 'チームでは、期限と完成の条件を揃え、誰に判断を頼むかを決める役割で持ち味が出やすい読みです。',
    setting: '役割、期限、相談先が決まり、変更があれば早めに共有される環境に力を使いやすい読みです。',
    money: '毎月必要な費用と、その月に選べる使い道を分けると、支払いの予定を落ち着いて考えやすい読みです。',
  },
  research: {
    thinking: 'わからない点を挙げたあと、資料や経験をたどってから考えをまとめやすい読みです。相談では、どの情報があれば決められるかを先に伝えると進めやすくなります。',
    learning: '手順の理由を調べ、自分の言葉で説明できるようにすると理解が深まりやすい読みです。',
    feeling: 'その場では返せなかった気持ちも、事情を整理してからなら話しやすい読みです。返事を待ってほしいときは、いつ話せそうかまで伝えると関係を整えやすくなります。',
    recovery: '予定や情報が一度に増えたときは、あとで見る資料や用事をまとめ、自分で選んだ一つから確認すると落ち着きやすい読みです。',
    outer: '外では、話の前提を確かめて覚えていることを添えると、持ち味が伝わりやすい読みです。結論を求められた場面では、先に確認したい点を一つ出すと相談しやすくなります。',
    friends: '互いの経験や、考えた経緯からゆっくり聞き合える人とは交流が続きやすい読みです。関心が重なった話題を一つ覚えておくと、次に声をかけるきっかけになります。',
    family: 'その場で決めることが重なるときは、いったん落ち着いて条件を調べ、あとで希望を伝えると話し合いやすい読みです。一人で考えられる時間を先に伝えると、用事も調整しやすくなります。',
    team: 'チームでは、資料の理由を調べ、経験の少ない人にも引き継げるように説明する役割で力を使いやすい読みです。',
    setting: '資料を読んで考える時間があり、その後に質問や確認ができる環境に力を使いやすい読みです。',
    money: '必要になった背景や、この先も使う場面を一つ挙げてから選ぶと、手元から出す費用に納得しやすい読みです。',
  },
}

const learningScenes = [
  'やり方を自分で試して、感覚をつかめる場面',
  '費用・手間・身につけたい技能を比べられる場面',
  '説明やメモをやり取りして、わからない点を聞ける場面',
  '暮らしや身近な場所に結び付けて考えられる場面',
  '作品や試作品を作り、反応を見られる場面',
  '繰り返す用事の中で、手順を一つずつ試せる場面',
  '一対一で希望や考えの違いを話せる場面',
  '共同で預かる情報や負担について、必要な範囲を相談できる場面',
  '違う環境の経験や、知らなかった知識を持ち寄れる場面',
  '誰が判断し、どんな成果を目指すかが見える場面',
  '関心が近い仲間と、案や経験を持ち寄れる場面',
  '表に出す前に、集中して準備や調査ができる場面',
]

const thinkingScenes = [
  '自分で一度試してから、続けるか決めるとき',
  'どこに時間や費用をかけるか決めるとき',
  '意図が伝わる説明や手順を考えるとき',
  '住まいや家族の予定を調整するとき',
  '見本を作り、形や見せ方を決めるとき',
  '繰り返す作業の順番を見直すとき',
  '一対一で、どこまで合意できるかを話すとき',
  '共同で使う費用や情報を、どこまで預かるか決めるとき',
  '異なる経験や考え方から、今使える案を探すとき',
  '仕事の目標や判断を任せる範囲を決めるとき',
  '複数の人の案を、一つの取り組みにまとめるとき',
  '集めた情報から、表に出す案を一人で絞るとき',
]

const friendshipScenes = [
  '自分から始めた活動に、同じことを試したい人が加わるとき',
  '道具や習得した技術の使い方を互いに教え合うとき',
  '身近な用事や話題で、短い連絡を何度か交わすとき',
  '家や地元を行き来し、普段の過ごし方を知るとき',
  '趣味の作品を見せたり、一緒に楽しむ予定を立てたりするとき',
  '同じ用事を繰り返し引き受け、お互いの動き方が見えるとき',
  '一対一で話し、互いの希望や都合を調整するとき',
  '共同で任されたことに取り組み、どこまで頼れるかが分かるとき',
  '勉強会などで、違う環境で得た経験を教え合うとき',
  '仕事や活動で目標を持ち、どんな役割を任せ合えるかが見えるとき',
  '関心が近い集まりで、共通の課題に取り組むとき',
  '準備や裏方の仕事を一緒に進め、考えた過程を話せるとき',
]

const workScenes = [
  '自分で手順を試し、変更をすぐ反映できる環境',
  '身につけた技能が、どんな仕事や報酬につながるか分かる職場',
  '短い連絡や文書で、手順や判断の理由を確認できる環境',
  '作業場所や生活の予定を自分で整えやすい環境',
  '試作品を作り、途中で反応を受け取れる環境',
  '毎日の手順を把握して、無理なく一つずつ改善できる環境',
  '依頼主や相棒と、一対一で仕上がりや分担を確認できる環境',
  '共同で扱う費用や情報の管理範囲が決まっている環境',
  '学んだ知識や、違う現場で得た経験を仕事に持ち込める環境',
  '目指す成果と、誰が判断を担うかが見える環境',
  '興味や目的を共有する仲間から、途中でも意見をもらえる環境',
  '人に見せる前に、一人で調べたり準備したりする時間がある環境',
]

const homePreferences = {
  太陽: '暮らしの予定を自分も決められる余地があると、家で過ごす時間に納得しやすい読みです。決め事が続くときは、先に希望を話せる時間をつくると調整しやすくなります。',
  月: '家の中でその日の気分に合わせて過ごす時間があると、落ち着きを取り戻しやすい読みです。用事を引き受ける前に、ひと息つける時間も予定に入れると、希望を話しやすくなります。',
  水星: '家の用事や予定を短く話せる関係だと、落ち着いて過ごしやすい読みです。予定が変わった日は、決まったことと、あとで相談することを分けて伝えるとすれ違いを減らせます。',
  金星: '身近な場所の使い方や過ごし方に、自分の好みを反映できると落ち着きやすい読みです。共用の場所は、各自が大切にしたいことを一つずつ挙げて考えると折り合いがつきやすくなります。',
  火星: '家のことで気になることがあれば、自分で先に手をつけられる余地があると落ち着きやすい読みです。誰かと暮らす場合は、一人で試せることと、相談して決めることを分けておけます。',
  木星: '家で興味のあることを話したり、新しい過ごし方を試せたりすると、気分を戻しやすい読みです。決め事を替えるときは、増やしたい時間を一つ話すと希望が伝わりやすくなります。',
  土星: '暮らしの中で負担の分け方や時間の使い方が見えていると、落ち着いて過ごしやすい読みです。用事が増えたら、続ける分担と今週だけ変える分担を分けて相談できます。',
}

const steadyThemes = {
  peer: '周りの考えを聞いたあと、自分で選んだやり方を続けられると、納得して動きやすくなります。',
  expression: '自分で手を入れたものが形になり、どこが役立ったかを聞けると、次に進む理由を持ちやすくなります。',
  resource: '考えたことが実際の用事に役立ったと分かると、何を続けるかを選びやすくなります。',
  responsibility: 'どこまで自分が引き受け、何を終えれば一区切りかが見えると、目標を持ちやすくなります。',
  research: '気になったことを調べて、自分でも説明できるところまで理解が進むと、取り組みを続けやすくなります。',
}

const teamPractice: Record<keyof typeof pillarStyles, string> = {
  peer: '一緒に進める課題では、各自が決めてよい範囲を初めに話しておくと、途中で判断が止まりにくくなります。',
  expression: '改良案を出すときは、変更する箇所を一つ見本にし、使う人に試してもらうところまで担当すると進めやすくなります。',
  resource: '協力を頼むときは、手を借りたい工程と、自分で終えられる工程を分けて伝えると段取りを組みやすくなります。',
  responsibility: '進行が止まったときは、待っている判断と、その間に進められる作業を分けて伝えると力を発揮しやすくなります。',
  research: '資料や手順を引き継ぐときは、初めて担当する人が迷いそうな箇所に、判断の理由も添えておくと役に立ちます。',
}

function westernStyle(p?: Planet | WesternChart['ascendant']) {
  const element = p && Object.hasOwn(signElements, p.sign) ? signElements[p.sign] : undefined
  return element ? westernStyles[element] : undefined
}

function themeFromPillar(pillar: Pillar | undefined, source: 'stem' | 'hidden') {
  if (!pillar) return
  const hidden = pillar.hiddenStems[0]
  if (source === 'hidden' && !hidden) return
  const god = source === 'stem' ? pillar.stemTenGod : hidden.tenGod
  if (!Object.hasOwn(tenGodGroup, god)) return
  const group = tenGodGroup[god]
  const style = pillarStyles[group]
  const detail = source === 'stem'
    ? `${pillar.label}${pillar.kanshi}。月干は${god}。`
    : leadingHiddenStemDetail(pillar, hidden)
  return { style, detail, group }
}

const bazi = (id: string, text: string, detail: string): TopicReading => ({ id, text, detail, system: '四柱推命' })
const western = (id: string, text: string, detail: string): TopicReading => ({ id, text, detail, system: '西洋占星術' })

export function personalReadingsFromChart(day: Pillar, month: Pillar | undefined, chart?: WesternChart) {
  const dayTheme = themeFromPillar(day, 'hidden')
  const monthTheme = themeFromPillar(month, 'hidden')
  const monthStemTheme = themeFromPillar(month, 'stem')
  const outwardTheme = monthStemTheme ?? dayTheme
  const learningTheme = monthTheme ?? dayTheme
  const mercury = chart?.planets.find(planet => planet.name === '水星')
  const moon = chart?.planets.find(planet => planet.name === '月')
  const mindStyle = westernStyle(mercury)
  const feelingStyle = westernStyle(moon)
  const outerStyle = westernStyle(chart?.ascendant)
  const stem = day.kanshi[0] as keyof typeof stems
  const life = Object.hasOwn(stems, stem)
    ? bazi('life-axis-day-month', stems[stem] + (learningTheme ? steadyThemes[learningTheme.group] : ''), `日柱${day.kanshi}、日干は${stem}。${learningTheme?.detail ?? ''}`)
    : undefined
  const thinkingScene = mercury?.house && thinkingScenes[mercury.house - 1]
  const thinking = mercury && mindStyle
    ? western('thinking-mercury', `${thinkingScene ?? '判断するとき'}は、${mindStyle.thinking}`,
      `${planetPosition(mercury)}。`)
    : learningTheme && bazi('thinking-pillars', learningTheme.style.thinking, learningTheme.detail)
  const study = houseRuler(chart, 3)
  const studyScene = study?.planet.house && learningScenes[study.planet.house - 1]
  const learning = study && studyScene
    ? western('study-third-house', `${studyScene}で理解が深まりやすい読みです。学んだことをその場で一度使い、どこで迷ったかを残すと次の復習がしやすくなります。`,
      `学び方を見る第3室の入口は${study.sign}で、その支配星の${planetPosition(study.planet)}。`)
    : learningTheme && bazi('study-pillars', learningTheme.style.learning, learningTheme.detail)
  const feelings = moon && feelingStyle
    ? western('feelings-moon', feelingStyle.feeling, `${planetPosition(moon)}。`)
    : dayTheme && bazi('feelings-day', dayTheme.style.feeling, dayTheme.detail)
  const recovery = moon && feelingStyle
    ? western('recovery-moon', feelingStyle.recovery, `${planetPosition(moon)}。`)
    : dayTheme && bazi('recovery-day', dayTheme.style.recovery, dayTheme.detail)
  const outer = chart?.ascendant && outerStyle
    ? western('public-ascendant', outerStyle.outer, `アセンダントは${chart.ascendant.sign}。`)
    : outwardTheme && bazi(monthStemTheme ? 'public-month' : 'public-day', outwardTheme.style.outer, outwardTheme.detail)
  const friendsChart = houseRuler(chart, 11)
  const friendsScene = friendsChart?.planet.house && friendshipScenes[friendsChart.planet.house - 1]
  const friends = friendsChart && friendsScene
    ? western('friendship-eleventh-house', `${friendsScene}に、また話したい相手が見つかりやすいでしょう。一緒にやって面白かったことを話すと、次に誘うきっかけになります。`,
      `仲間との関わりを見る第11室の入口は${friendsChart.sign}で、その支配星の${planetPosition(friendsChart.planet)}。`)
    : learningTheme && bazi('friendship-pillars', learningTheme.style.friends, learningTheme.detail)
  const home = houseRuler(chart, 4)
  const homePreference = home && Object.hasOwn(homePreferences, home.planet.name)
    ? homePreferences[home.planet.name as keyof typeof homePreferences] : undefined
  const family = home && homePreference
    ? western('household-fourth-house', homePreference, `暮らしの土台を見る第4室の入口は${home.sign}で、その支配星は${home.planet.name}。`)
    : dayTheme && bazi('household-day', dayTheme.style.family, dayTheme.detail)
  const team = outwardTheme && bazi(monthStemTheme ? 'team-month' : 'team-day', outwardTheme.style.team + teamPractice[outwardTheme.group], outwardTheme.detail)
  const dailyWork = houseRuler(chart, 6)
  const workScene = dailyWork?.planet.house && workScenes[dailyWork.planet.house - 1]
  const setting = dailyWork && workScene
    ? western('setting-sixth-house', `${workScene}だと力を発揮しやすいでしょう。働く場所を選ぶときは、普段の仕事を誰とどう進めているかを聞くと、具体的な働き方を想像しやすくなります。`,
      `日常の働き方を見る第6室の入口は${dailyWork.sign}で、その支配星の${planetPosition(dailyWork.planet)}。`)
    : learningTheme && bazi('setting-pillars', learningTheme.style.setting, learningTheme.detail)
  const finances = dayTheme && bazi('money-day', dayTheme.style.money, dayTheme.detail)
  return { life, thinking, learning, feelings, recovery, outer, friends, family, team, setting, finances }
}
