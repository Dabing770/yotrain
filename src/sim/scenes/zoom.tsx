import { sup } from '../format'
import { Stage } from '../player/Svg'

/** A picture in its own circle: from -1 to 1 both ways. `r`: its radius on the screen, in pixels. */
type Thing = { id: string; name: string; /** power of ten of its width in metres */ e: number; art: (r: number) => JSX.Element }

const dots = (list: [number, number, number, string][]) => list.map(([x, y, r, fill], i) => <circle key={i} cx={x} cy={y} r={r} fill={fill} />)
const thin = { vectorEffect: 'non-scaling-stroke' } as const

/** What there is between the nucleus of an atom and the Milky Way, from small to large. */
export const THINGS: Thing[] = [
  {
    id: 'ydin',
    name: 'atomin ydin',
    e: -15,
    art: () => <>{dots([[0, -0.6, 0.4, '#e2574c'], [0.55, -0.25, 0.4, '#7d8b95'], [0.5, 0.4, 0.4, '#e2574c'], [-0.1, 0.6, 0.4, '#7d8b95'], [-0.58, 0.2, 0.4, '#e2574c'], [-0.5, -0.4, 0.4, '#7d8b95'], [0, 0, 0.42, '#e2574c']])}</>,
  },
  {
    id: 'atomi',
    name: 'atomi',
    e: -10,
    art: () => (
      <>
        <circle r={1} fill="#5aa2e8" opacity={0.22} />
        <circle r={0.72} fill="#5aa2e8" opacity={0.25} />
        <circle r={0.42} fill="#5aa2e8" opacity={0.35} />
      </>
    ),
  },
  {
    id: 'virus',
    name: 'virus',
    e: -7,
    art: () => (
      <>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6
          return (
            <g key={i}>
              <path d={`M0 0L${0.88 * Math.cos(a)} ${0.88 * Math.sin(a)}`} stroke="#b4540f" strokeWidth={0.07} />
              <circle cx={0.9 * Math.cos(a)} cy={0.9 * Math.sin(a)} r={0.1} fill="#b4540f" />
            </g>
          )
        })}
        <circle r={0.7} fill="#e98a3f" />
        <circle r={0.42} fill="#f6b27a" />
      </>
    ),
  },
  {
    id: 'solu',
    name: 'solu',
    e: -5,
    art: () => (
      <>
        <path d="M-.98 .05C-1-.6-.5-1 .1-.98S1-.45.97.1.5 1-.05.96-.96.6-.98.05z" fill="#8fd0a5" stroke="#2f8a55" strokeWidth={0.06} />
        <circle cx={0.18} cy={-0.1} r={0.36} fill="#3f8f63" />
        {dots([[-0.5, -0.3, 0.09, '#2f8a55'], [-0.45, 0.4, 0.12, '#2f8a55'], [0.35, 0.6, 0.1, '#2f8a55'], [-0.1, -0.7, 0.08, '#2f8a55']])}
      </>
    ),
  },
  {
    id: 'hiekka',
    name: 'hiekanjyvä',
    e: -3,
    art: () => (
      <>
        <path d="M-.95-.1L-.55-.8 .2-.98 .85-.5 .98 .25 .45 .9 -.4 .95 -.88 .5z" fill="#d9b56b" />
        <path d="M-.55-.8L-.1-.1 .85-.5M-.1-.1L-.4 .95M-.1-.1L.98 .25" stroke="#a9813a" strokeWidth={0.04} fill="none" />
      </>
    ),
  },
  {
    id: 'ihminen',
    name: 'ihminen',
    e: 0,
    art: () => (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-.1 .05L-.16 .95M.1 .05L.16 .95" stroke="#3a4c63" strokeWidth={0.17} />
        <path d="M0-.5V0" stroke="#0e7490" strokeWidth={0.36} />
        <path d="M-.2-.55L-.36 .02M.2-.55L.36 .02" stroke="#0e7490" strokeWidth={0.12} />
        <circle cy={-0.83} r={0.16} fill="#f2c9a1" />
        <path d="M-.16-.86a.16 .16 0 0 1 .32 0z" fill="#6b4a2b" />
      </g>
    ),
  },
  {
    id: 'vuori',
    name: 'suuri vuori',
    e: 4,
    art: () => (
      <>
        <path d="M-1 .55L-.3-.62 -.02-.2 .22-.45 1 .55z" fill="#7d8b95" />
        <path d="M-.3-.62L-.62-.08 -.42-.16 -.28 0 -.14-.14 .02-.02 -.02-.2z M.22-.45L.02-.18 .16-.24 .3-.1 .48-.12z" fill="#fff" />
        <path d="M-1 .55H1V.68H-1z" fill="#5f9a63" />
      </>
    ),
  },
  {
    id: 'maa',
    name: 'Maa',
    e: 7,
    art: () => (
      <>
        <circle r={1} fill="#2f7fd1" />
        <path d="M-.7-.55Q-.3-.95 .05-.75T-.05-.3-.35 .05-.7-.1z M.2-.2Q.6-.55 .85-.3T.8 .35 .45 .7 .25 .2z M-.45 .35Q-.15 .25-.1 .55T-.3 .9-.5 .6z" fill="#4fae62" />
        <circle r={0.98} fill="none" stroke="#1a4f8a" strokeWidth={0.05} />
      </>
    ),
  },
  {
    id: 'aurinko',
    name: 'Aurinko',
    e: 9,
    art: () => (
      <>
        <circle r={1} fill="#f7a823" />
        <circle r={0.84} fill="#ffc94d" />
        {dots([[-0.3, -0.2, 0.06, '#d98412'], [0.25, 0.3, 0.05, '#d98412'], [0.4, -0.35, 0.04, '#d98412']])}
      </>
    ),
  },
  {
    id: 'rata',
    name: 'Maan rata',
    e: 11.5,
    art: (r) => (
      <>
        <circle r={0.99} fill="none" stroke="var(--c-v)" strokeWidth={1.6} {...thin} />
        <circle r={Math.max(0.01, 3 / r)} fill="#f7a823" />
        <circle cx={0.7} cy={-0.7} r={3.5 / r} fill="#2f7fd1" />
      </>
    ),
  },
  {
    id: 'linnunrata',
    name: 'Linnunrata',
    e: 21,
    art: () => (
      <g fill="none" strokeLinecap="round">
        <circle r={1} fill="#6d6bd6" opacity={0.14} />
        {[0, 90, 180, 270].map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M.12 0C.3-.35 .8-.35 .92 .2" stroke="#8d8be8" strokeWidth={0.13} />
        ))}
        <circle r={0.22} fill="#ffe2a0" />
      </g>
    ),
  },
]

/** "10⁻¹⁰ m" */
export const metres = (e: number) => `10${sup(Math.round(e))} m`

/** What is in a picture `10^E` metres wide: things that are neither dots nor far too large. */
export const inView = (E: number) => THINGS.filter((x) => x.e - E > -1.9 && x.e - E < 0.45)

/** A round view, 10^E metres across. Whatever is as wide as that fills it. */
export function Zoom({ E, marks, height = 330 }: { E: number; /** the sizes are written beside the names */ marks?: boolean; height?: number }) {
  const list = inView(E)
  const big = THINGS.filter((x) => x.e - E >= 0.45)[0]
  const said = list.length ? `Kuvassa näkyy ${list.map((x) => x.name).join(' ja ')}.` : 'Tässä kohdassa ei näy mitään näistä kohteista.'
  return (
    <Stage height={height} label={`Kuvan leveys on noin kymmenen potenssiin ${Math.round(E)} metriä. ${said}`}>
      {(w, h) => {
        const R = Math.min(w / 2 - 14, h / 2 - 34)
        const [cx, cy] = [w / 2, h / 2 - 16]
        return (
          <>
            <clipPath id="zoom-view">
              <circle cx={cx} cy={cy} r={R + 10} />
            </clipPath>
            <circle cx={cx} cy={cy} r={R + 10} fill="var(--surface)" stroke="var(--line)" strokeWidth={1.5} />
            <g clipPath="url(#zoom-view)">
              {[...list].reverse().map((x) => {
                const r = R * 10 ** (x.e - E)
                return (
                  <g key={x.id} opacity={Math.min(1, 1 - (x.e - E) / 0.6)}>
                    <g transform={`translate(${cx} ${cy}) scale(${r.toFixed(3)})`}>{x.art(r)}</g>
                  </g>
                )
              })}
            </g>
            {list.map((x) => {
              const r = R * 10 ** (x.e - E)
              // in the corner when it fills the picture, else beside it
              const full = r > R * 0.55
              return (
                <text key={x.id} className="sim-small strong" x={full ? 14 : cx + r + 8} y={full ? 24 : cy - Math.min(r, 6) - 6} style={{ paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 4, strokeLinejoin: 'round' }}>
                  {x.name}
                  {marks ? ` ${metres(x.e)}` : ''}
                </text>
              )
            })}
            {!list.length && (
              <text className="sim-small" x={cx} y={cy + 4} textAnchor="middle">
                {big?.id === 'atomi' ? 'atomin sisällä: melkein tyhjää' : big?.id === 'linnunrata' ? 'tähtien välissä: melkein tyhjää' : 'jatka zoomaamista'}
              </text>
            )}
            <path d={`M${cx - R} ${h - 22}v-7M${cx - R} ${h - 25.5}H${cx + R}M${cx + R} ${h - 22}v-7`} stroke="var(--text-2)" strokeWidth={1.6} fill="none" />
            <text className="sim-small strong" x={cx} y={h - 7} textAnchor="middle">
              {metres(E)}
            </text>
          </>
        )
      }}
    </Stage>
  )
}
