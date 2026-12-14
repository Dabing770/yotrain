import type { Lang } from './i18n'

export type TopicId =
  | 'alg' | 'fun' | 'geo' | 'ag' | 'vec' | 'trig' | 'explog'
  | 'der' | 'int' | 'lim' | 'seq' | 'prob' | 'num' | 'algo' | 'fin'

export const TOPICS: { id: TopicId; hue: number; name: Record<Lang, string> }[] = [
  { id: 'alg', hue: 215, name: { zh: '代数与方程', fi: 'Algebra ja yhtälöt', en: 'Algebra & equations' } },
  { id: 'fun', hue: 200, name: { zh: '函数与多项式', fi: 'Funktiot ja polynomit', en: 'Functions & polynomials' } },
  { id: 'der', hue: 265, name: { zh: '导数', fi: 'Derivaatta', en: 'Derivatives' } },
  { id: 'int', hue: 285, name: { zh: '积分', fi: 'Integraali', en: 'Integrals' } },
  { id: 'lim', hue: 305, name: { zh: '极限与连续', fi: 'Raja-arvo ja jatkuvuus', en: 'Limits & continuity' } },
  { id: 'explog', hue: 330, name: { zh: '指数与对数', fi: 'Eksponentti ja logaritmi', en: 'Exponentials & logs' } },
  { id: 'trig', hue: 20, name: { zh: '三角函数', fi: 'Trigonometria', en: 'Trigonometry' } },
  { id: 'geo', hue: 35, name: { zh: '几何', fi: 'Geometria', en: 'Geometry' } },
  { id: 'ag', hue: 50, name: { zh: '解析几何', fi: 'Analyyttinen geometria', en: 'Analytic geometry' } },
  { id: 'vec', hue: 160, name: { zh: '向量', fi: 'Vektorit', en: 'Vectors' } },
  { id: 'seq', hue: 140, name: { zh: '数列与求和', fi: 'Lukujonot ja summat', en: 'Sequences & sums' } },
  { id: 'prob', hue: 180, name: { zh: '概率与统计', fi: 'Todennäköisyys ja tilastot', en: 'Probability & statistics' } },
  { id: 'num', hue: 240, name: { zh: '数论与证明', fi: 'Lukuteoria ja todistaminen', en: 'Number theory & proof' } },
  { id: 'algo', hue: 100, name: { zh: '算法与数值方法', fi: 'Algoritmit ja numeriikka', en: 'Algorithms & numerics' } },
  { id: 'fin', hue: 75, name: { zh: '金融数学', fi: 'Talousmatematiikka', en: 'Financial math' } },
]

export const TOPIC_BY_ID = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, (typeof TOPICS)[number]>

export function topicName(id: string, lang: Lang) {
  return TOPIC_BY_ID[id as TopicId]?.name[lang] ?? id
}
