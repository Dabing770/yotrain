import type { Lang } from './i18n'
import type { Subject } from './subjects'

export type TopicId =
  | 'alg' | 'fun' | 'geo' | 'ag' | 'vec' | 'trig' | 'explog'
  | 'der' | 'int' | 'lim' | 'seq' | 'prob' | 'num' | 'algo' | 'fin'
  | 'fymix' | 'fy1' | 'fy2' | 'fy3' | 'fy4' | 'fy5' | 'fy6' | 'fy7' | 'fy8'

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
  // physics: the national course modules, as tagged in the user's own overview of the exams
  { id: 'fymix', hue: 220, name: { zh: '综合基础题', fi: 'Monivalinnat eri aiheista', en: 'Mixed basics' } },
  // the first two modules have no exam questions of their own, only practice sets
  { id: 'fy1', hue: 330, name: { zh: 'FY1 物理与测量', fi: 'FY1 Fysiikka luonnontieteenä', en: 'FY1 Physics as a science' } },
  { id: 'fy2', hue: 100, name: { zh: 'FY2 物理、环境与社会', fi: 'FY2 Fysiikka, ympäristö ja yhteiskunta', en: 'FY2 Physics, environment & society' } },
  { id: 'fy3', hue: 20, name: { zh: 'FY3 能量与热', fi: 'FY3 Energia ja lämpö', en: 'FY3 Energy & heat' } },
  { id: 'fy4', hue: 215, name: { zh: 'FY4 力与运动', fi: 'FY4 Voima ja liike', en: 'FY4 Force & motion' } },
  { id: 'fy5', hue: 180, name: { zh: 'FY5 周期运动与波', fi: 'FY5 Jaksollinen liike ja aallot', en: 'FY5 Oscillation & waves' } },
  { id: 'fy6', hue: 50, name: { zh: 'FY6 电学', fi: 'FY6 Sähkö', en: 'FY6 Electricity' } },
  { id: 'fy7', hue: 285, name: { zh: 'FY7 电磁与光', fi: 'FY7 Sähkömagnetismi ja valo', en: 'FY7 Electromagnetism & light' } },
  { id: 'fy8', hue: 140, name: { zh: 'FY8 物质、辐射与量子', fi: 'FY8 Aine, säteily ja kvantittuminen', en: 'FY8 Matter, radiation & quanta' } },
]

/** Topic ids tell the subject: "fy4" is physics, "der" maths. */
export const subjectOfTopic = (id: string): Subject => (id.startsWith('fy') ? 'fy' : 'ma')

export const topicsOf = (s: Subject) => TOPICS.filter((t) => subjectOfTopic(t.id) === s)

export const TOPIC_BY_ID = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, (typeof TOPICS)[number]>

export function topicName(id: string, lang: Lang) {
  return TOPIC_BY_ID[id as TopicId]?.name[lang] ?? id
}
