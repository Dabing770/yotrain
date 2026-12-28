import type { Lang } from './i18n'
import type { Subject } from './subjects'

export type TopicId =
  | 'alg' | 'fun' | 'geo' | 'ag' | 'vec' | 'trig' | 'explog'
  | 'der' | 'int' | 'lim' | 'seq' | 'prob' | 'num' | 'algo' | 'fin'
  | `bop${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14}`
  | `calc${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18}`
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
  // the chapters of Book of Proof
  { id: 'bop1', hue: 215, name: { zh: '1 集合', fi: '1 Joukot', en: '1 Sets' } },
  { id: 'bop2', hue: 265, name: { zh: '2 逻辑', fi: '2 Logiikka', en: '2 Logic' } },
  { id: 'bop3', hue: 180, name: { zh: '3 计数', fi: '3 Lukumäärien laskeminen', en: '3 Counting' } },
  { id: 'bop4', hue: 140, name: { zh: '4 直接证明', fi: '4 Suora todistus', en: '4 Direct proof' } },
  { id: 'bop5', hue: 100, name: { zh: '5 逆否证明', fi: '5 Käänteinen todistus', en: '5 Contrapositive proof' } },
  { id: 'bop6', hue: 20, name: { zh: '6 反证法', fi: '6 Epäsuora todistus', en: '6 Proof by contradiction' } },
  { id: 'bop7', hue: 50, name: { zh: '7 非条件命题的证明', fi: '7 Muut kuin ehdolliset väitteet', en: '7 Non-conditional statements' } },
  { id: 'bop8', hue: 200, name: { zh: '8 涉及集合的证明', fi: '8 Joukkoja koskevat todistukset', en: '8 Proofs involving sets' } },
  { id: 'bop9', hue: 330, name: { zh: '9 证伪', fi: '9 Väitteen kumoaminen', en: '9 Disproof' } },
  { id: 'bop10', hue: 285, name: { zh: '10 数学归纳法', fi: '10 Matemaattinen induktio', en: '10 Mathematical induction' } },
  { id: 'bop11', hue: 35, name: { zh: '11 关系', fi: '11 Relaatiot', en: '11 Relations' } },
  { id: 'bop12', hue: 240, name: { zh: '12 函数', fi: '12 Funktiot', en: '12 Functions' } },
  { id: 'bop13', hue: 160, name: { zh: '13 微积分中的证明', fi: '13 Todistukset analyysissa', en: '13 Proofs in calculus' } },
  { id: 'bop14', hue: 305, name: { zh: '14 集合的基数', fi: '14 Joukkojen mahtavuus', en: '14 Cardinality of sets' } },
  // the chapters of Calculus, and its appendixes
  { id: 'calc1', hue: 200, name: { zh: '1 函数与模型', fi: '1 Funktiot ja mallit', en: '1 Functions and models' } },
  { id: 'calc2', hue: 305, name: { zh: '2 极限与导数', fi: '2 Raja-arvot ja derivaatat', en: '2 Limits and derivatives' } },
  { id: 'calc3', hue: 265, name: { zh: '3 求导法则', fi: '3 Derivoimissäännöt', en: '3 Differentiation rules' } },
  { id: 'calc4', hue: 20, name: { zh: '4 导数的应用', fi: '4 Derivaatan sovelluksia', en: '4 Applications of differentiation' } },
  { id: 'calc5', hue: 285, name: { zh: '5 积分', fi: '5 Integraalit', en: '5 Integrals' } },
  { id: 'calc6', hue: 35, name: { zh: '6 积分的应用', fi: '6 Integraalin sovelluksia', en: '6 Applications of integration' } },
  { id: 'calc7', hue: 180, name: { zh: '7 积分技巧', fi: '7 Integrointimenetelmiä', en: '7 Techniques of integration' } },
  { id: 'calc8', hue: 140, name: { zh: '8 积分的进一步应用', fi: '8 Integraalin lisäsovelluksia', en: '8 Further applications of integration' } },
  { id: 'calc9', hue: 330, name: { zh: '9 微分方程', fi: '9 Differentiaaliyhtälöt', en: '9 Differential equations' } },
  { id: 'calc10', hue: 50, name: { zh: '10 参数方程与极坐标', fi: '10 Parametriesitys ja napakoordinaatit', en: '10 Parametric equations and polar coordinates' } },
  { id: 'calc11', hue: 100, name: { zh: '11 无穷数列与级数', fi: '11 Päättymättömät jonot ja sarjat', en: '11 Infinite sequences and series' } },
  { id: 'calc12', hue: 160, name: { zh: '12 向量与空间几何', fi: '12 Vektorit ja avaruusgeometria', en: '12 Vectors and the geometry of space' } },
  { id: 'calc13', hue: 215, name: { zh: '13 向量函数', fi: '13 Vektorifunktiot', en: '13 Vector functions' } },
  { id: 'calc14', hue: 240, name: { zh: '14 偏导数', fi: '14 Osittaisderivaatat', en: '14 Partial derivatives' } },
  { id: 'calc15', hue: 75, name: { zh: '15 重积分', fi: '15 Moninkertaiset integraalit', en: '15 Multiple integrals' } },
  { id: 'calc16', hue: 190, name: { zh: '16 向量微积分', fi: '16 Vektorianalyysi', en: '16 Vector calculus' } },
  { id: 'calc17', hue: 320, name: { zh: '17 二阶微分方程', fi: '17 Toisen kertaluvun differentiaaliyhtälöt', en: '17 Second-order differential equations' } },
  { id: 'calc18', hue: 260, name: { zh: '附录', fi: 'Liitteet', en: 'Appendixes' } },
]

/** Topic ids tell the subject: "fy4" is physics, "bop4" a chapter of Book of Proof, "calc4" one of Calculus, "der" maths. */
export const subjectOfTopic = (id: string): Subject => (id.startsWith('fy') ? 'fy' : id.startsWith('bop') ? 'bop' : id.startsWith('calc') ? 'calc' : 'ma')

export const topicsOf = (s: Subject) => TOPICS.filter((t) => subjectOfTopic(t.id) === s)

export const TOPIC_BY_ID = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, (typeof TOPICS)[number]>

export function topicName(id: string, lang: Lang) {
  return TOPIC_BY_ID[id as TopicId]?.name[lang] ?? id
}
