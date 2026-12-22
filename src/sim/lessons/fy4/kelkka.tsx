import { useRef, type PointerEvent } from 'react'
import { clamp, fi, near, tex } from '../../format'
import { drive } from '../../physics/line'
import { along, speedsUp, support, upward, weight, type Pull } from '../../physics/pull'
import { first, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider } from '../../player/Controls'
import { drawnWords, ForceArrows, ForceChips, ForceList, forceTasks, NOTHING, type Drawn } from '../../player/Forces'
import { Arrow, Stage, Sym } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { RoadStrip, TimePlot } from '../../scenes/motion'
import { Angle, HOOK, Sled, SledView } from '../../scenes/pull'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** The sled of the first four steps */
const SLED: Pull = { m: 20, F: 80, deg: 30, R: 30 }
/** Forces to pixels, in every picture of the sled */
const PX = 0.56
const RUN = 2
const VARY = [
  { m: 25, F: 100, deg: 25, R: 40 },
  { m: 15, F: 60, deg: 35, R: 20 },
  { m: 30, F: 120, deg: 20, R: 45 },
]
/** 69.28 -> as a student would write it */
const N1 = (x: number) => fi(x, x < 100 ? 1 : 0)

// ------------------------------------------------------------------ 1 · all the forces
const FORCES = {
  paino: { sym: 'G', name: 'paino', kind: 'G' },
  tuki: { sym: 'N', name: 'tukivoima', kind: 'N' },
  veto: { sym: 'F', name: 'vetovoima', kind: 'pull' },
  kitka: { sym: 'F_μ', name: 'kitka', kind: 'mu' },
  liike: { sym: 'F', name: 'liikevoima', kind: 'wrong' },
} as const
type Force = keyof typeof FORCES
const WAYS = {
  ylos: { deg: 90, mark: '↑', name: 'ylös' },
  alas: { deg: 270, mark: '↓', name: 'alas' },
  taakse: { deg: 180, mark: '←', name: 'taaksepäin' },
  eteen: { deg: 0, mark: '→', name: 'eteenpäin' },
  naru: { deg: 30, mark: '↗', name: 'narun suuntaan' },
}
/** Where each force acts, on the sled */
const SPOT: Record<Force, [number, number]> = { paino: [-14, -34], tuki: [6, 0], veto: HOOK, kitka: [-30, 1], liike: [-40, -46] }
const size = (p: Pull): Record<Force, number> => ({ paino: weight(p.m) * PX, tuki: support(p) * PX, veto: p.F * PX, kitka: p.R * PX, liike: 60 })

function ForceScene({ s, set, solved, verdict }: SceneProps<Drawn>) {
  const list = drawnWords(FORCES, WAYS, s)
  const picture = (
    <SledView deg={SLED.deg} height={300} label={`Kelkka lumella. Naru lähtee kelkan etuosasta vinosti ylös oikealle. ${list ? `Voimat: ${list}.` : 'Voimia ei ole vielä piirretty.'}`}>
      {(at, k) => (
        <ForceArrows
          defs={FORCES}
          ways={WAYS}
          s={s}
          set={set}
          done={solved}
          side={['veto']}
          spot={(f) => at(...SPOT[f as Force])}
          len={(f) => (solved ? k * size(SLED)[f as Force] : f === 'paino' || f === 'tuki' ? 84 : 64)}
        />
      )}
    </SledView>
  )
  if (solved)
    return (
      <>
        {picture}
        <Readings
          items={[
            { label: 'Paino G', value: `${fi(weight(SLED.m))} N` },
            { label: 'Tukivoima N', value: `${fi(support(SLED))} N` },
            { label: 'Vetovoima F', value: `${fi(SLED.F)} N` },
            { label: 'Kitka', value: `${fi(SLED.R)} N` },
          ]}
        />
        <p className="muted small">Nuolet ovat nyt oikeassa mittakaavassa: mitä suurempi voima, sitä pidempi nuoli.</p>
      </>
    )
  return (
    <div className="sim-two wide-side">
      <div>
        <p className="sim-caption">Kelkka liukuu oikealle.</p>
        {picture}
        <ForceChips defs={FORCES} s={s} set={set} />
      </div>
      <div>
        <ForceList
          defs={FORCES}
          ways={WAYS}
          causes={[
            ['maa', 'Maa'],
            ['lumi', 'lumi'],
            ['naru', 'naru'],
            ['kelkka', 'kelkka itse'],
            ['ei', 'ei löydy'],
          ]}
          s={s}
          set={set}
          wrong={verdict?.at}
        />
      </div>
    </div>
  )
}

const forces = step<Drawn>({
  text: 'Lapsi vetää kelkkaa narusta. Naru on vinossa, 30°:n kulmassa maahan nähden. Kelkka liukuu lumella oikealle. Piirrä kelkan [[voimakuvio]].',
  start: NOTHING,
  tasks: forceTasks('kelkkaan', 3),
  Scene: ForceScene,
  hint: 'Kysy: mitkä kappaleet koskettavat kelkkaa? Lumi vaikuttaa kahdella tavalla: se kannattelee kelkkaa ja hidastaa sitä. Lisää vielä voima, joka vaikuttaa ilman kosketusta.',
  check: (s) => {
    const has = (f: Force) => f in s.way
    if (!Object.keys(s.way).length) return { ok: false, say: 'Lisää ensin voimat kuvaan.' }
    if (has('liike')) return { ok: false, at: 'liike', say: 'Mikä kappale aiheuttaa tämän voiman? Naru on jo mukana. Liike itse ei ole voima, joten sitä ei piirretä voimakuvioon.' }
    if (!has('paino')) return { ok: false, say: 'Yksi voima puuttuu. Mikä vetää kelkkaa alaspäin?' }
    if (!has('tuki')) return { ok: false, say: 'Paino vetää kelkkaa alas. Mikä voima estää kelkkaa vajoamasta lumeen?' }
    if (!has('veto')) return { ok: false, say: 'Lapsi vetää narusta. Millä voimalla naru vaikuttaa kelkkaan?' }
    if (!has('kitka')) return { ok: false, say: 'Kelkka liukuu lumella. Mikä voima vastustaa liukumista?' }
    if (s.way.paino !== 'alas') return { ok: false, at: 'paino', say: 'Mihin suuntaan Maa vetää kelkkaa?' }
    if (s.way.tuki !== 'ylos') return { ok: false, at: 'tuki', say: 'Tukivoima on kohtisuorassa lumen pintaa vastaan. Mihin suuntaan lumi työntää kelkkaa?' }
    if (s.way.veto === 'eteen') return { ok: false, at: 'veto', say: 'Naru on vinossa. Naru vetää aina narun suuntaan.' }
    if (s.way.veto !== 'naru') return { ok: false, at: 'veto', say: 'Katso, mihin suuntaan naru lähtee kelkasta. Sinne se myös vetää.' }
    if (s.way.kitka !== 'taakse') return { ok: false, at: 'kitka', say: 'Kelkka liukuu oikealle, ja kitka vastustaa liukumista. Mihin suuntaan kitka osoittaa?' }
    const right: Partial<Record<Force, string>> = { paino: 'maa', tuki: 'lumi', veto: 'naru', kitka: 'lumi' }
    const wrong = (['paino', 'tuki', 'veto', 'kitka'] as const).find((f) => s.by[f] !== right[f])
    if (wrong) {
      const ask = { paino: 'Paino on etävoima. Mikä taivaankappale vetää kelkkaa?', tuki: 'Mikä kappale koskettaa kelkkaa alapuolelta?', veto: 'Lapsi ei kosketa kelkkaa suoraan. Mikä kappale koskettaa kelkkaa ja vetää sitä?', kitka: 'Kitka syntyy kahden pinnan väliin. Mitä vasten kelkka liukuu?' }
      return { ok: false, at: wrong, say: s.by[wrong] ? ask[wrong] : `Kerro vielä, mikä kappale aiheuttaa voiman: ${FORCES[wrong].name}.` }
    }
    return { ok: true, say: 'Kelkkaan vaikuttaa neljä voimaa. Katso tukivoimaa: se on pienempi kuin paino. Miksi? Siihen palataan vaiheessa 4.' }
  },
  solve: () => ({ way: { paino: 'alas', tuki: 'ylos', veto: 'naru', kitka: 'taakse' }, by: { paino: 'maa', tuki: 'lumi', veto: 'naru', kitka: 'lumi' }, now: '' }),
  after:
    'Lumi vaikuttaa kelkkaan kahdella voimalla: [[tukivoima]] on kohtisuorassa pintaa vastaan, ja [[kitka]] on pinnan suuntainen. Maa vetää kelkkaa alas ([[paino]]), ja naru vetää narun suuntaan.\n\nVoimakuvioon piirretään vain ne voimat, jotka vaikuttavat **kelkkaan**. Voima, jolla kelkka vetää narua, ei kuulu siihen.',
})

// ------------------------------------------------------------------ 2 · the parts of the pull
type Parts = { F: number; deg: number; x: number; y: number; fx: string; fy: string }

/** The axes of the picture, N */
const TALL = 70

/** The pull and its two parts, which can be dragged along the axes. */
function PartsPicture({ s, set, fixed }: { s: Parts; set: (patch: Partial<Parts>, live?: boolean) => void; fixed: boolean }) {
  const [X, Y] = [along(s), upward(s)]
  const svg = useRef<SVGGElement>(null)
  const last = useRef<Partial<Parts>>({})
  const max = 100
  return (
    <Stage height={(w) => Math.min(330, Math.max(250, w * 0.62))} label={`Vetovoima ${fi(s.F)} N kulmassa ${fi(s.deg)} astetta. Vaakasuora osa on nyt noin ${fi(s.x)} N ja pystysuora osa noin ${fi(s.y)} N.`}>
      {(w, h) => {
        const y0 = h - 42
        const k = Math.min((w - 72) / max, (y0 - 26) / (TALL + 2))
        const x0 = Math.max(46, (w - max * k) / 2)
        const [tx, ty] = [x0 + X * k, y0 - Y * k]
        const [px, py] = [x0 + s.x * k, y0 - s.y * k]
        const hit = near(s.x, X, 1.5) && near(s.y, Y, 1.5)
        const drag = (key: 'x' | 'y') => ({
          onPointerDown: (e: PointerEvent<SVGElement>) => {
            if (fixed || e.button) return
            e.currentTarget.setPointerCapture(e.pointerId)
            last.current = {}
          },
          onPointerMove: (e: PointerEvent<SVGElement>) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
            const c = svg.current!.ownerSVGElement!.getScreenCTM()!
            const v = key === 'x' ? ((e.clientX - c.e) / c.a - x0) / k : (y0 - (e.clientY - c.f) / c.d) / k
            last.current = { [key]: Math.round(clamp(v, 0, key === 'x' ? max : TALL)) }
            set(last.current, true)
          },
          onLostPointerCapture: () => set(last.current),
        })
        const lines = Array.from({ length: max / 10 + 1 }, (_, i) => i * 10)
        return (
          <g ref={svg} className="sim-parts">
            {lines.map((v) => (
              <g key={v}>
                <path className="grid" d={`M${x0 + v * k} ${y0}V${y0 - TALL * k}`} />
                {v <= TALL && <path className="grid" d={`M${x0} ${y0 - v * k}H${x0 + max * k}`} />}
                {v % 20 === 0 && (
                  <text className="tick" x={x0 + v * k} y={y0 + 17} textAnchor="middle">
                    {v}
                  </text>
                )}
                {v % 20 === 0 && v > 0 && v <= TALL && (
                  <text className="tick" x={x0 - 8} y={y0 - v * k + 4} textAnchor="end">
                    {v}
                  </text>
                )}
              </g>
            ))}
            <text className="tick" x={x0 + max * k} y={y0 + 34} textAnchor="end">
              newtonia
            </text>
            <path className="axis" d={`M${x0} ${y0 - TALL * k - 6}V${y0}H${x0 + max * k + 8}`} />
            <path className={`corner${hit ? ' hit' : ''}`} d={`M${px} ${y0}V${py}H${x0}`} />
            <circle className={`meet${hit ? ' hit' : ''}`} cx={px} cy={py} r={hit ? 7 : 4} />
            <Arrow x={x0} y={y0} dx={s.x * k} dy={0} kind="pull" thin />
            <Arrow x={x0} y={y0} dx={0} dy={-s.y * k} kind="pull" thin />
            <Arrow x={x0} y={y0} dx={X * k} dy={-Y * k} kind="pull" />
            <Sym x={(x0 + tx) / 2 - 14} y={(y0 + ty) / 2 - 12} s="F" bar className="pull" />
            <Sym x={Math.max(x0 + 30, px - 34)} y={px - x0 < 170 ? y0 + 34 : y0 - 10} s="F_x" className="pull" />
            <Sym x={x0 + 10} y={Math.min(y0 - 24, py + 24)} s="F_y" className="pull" />
            <Angle x={x0} y={y0} deg={s.deg} r={54} />
            {!fixed && (
              <>
                <circle className="sim-knob" cx={px} cy={y0} r={9} />
                <circle className="sim-reach" cx={px} cy={y0} r={24} {...drag('x')} />
                <circle className="sim-knob" cx={x0} cy={py} r={9} />
                <circle className="sim-reach" cx={x0} cy={py} r={24} {...drag('y')} />
              </>
            )}
          </g>
        )
      }}
    </Stage>
  )
}

function PartsScene({ s, set, solved }: SceneProps<Parts>) {
  return (
    <>
      <PartsPicture s={s} set={set} fixed={solved} />
      {!solved && (
        <div className="sim-sliders">
          <Slider label="Vaakasuora osa" sym={<>F<sub>x</sub></>} value={s.x} min={0} max={100} show="" onLive={(x) => set({ x }, true)} onDone={(x) => set({ x })} />
          <Slider label="Pystysuora osa" sym={<>F<sub>y</sub></>} value={s.y} min={0} max={TALL} show="" onLive={(y) => set({ y }, true)} onDone={(y) => set({ y })} />
        </div>
      )}
      <Fixed items={[`vetovoima F = ${fi(s.F)} N`, `kulma α = ${fi(s.deg)}°`]} />
      {solved && (
        <Readings
          items={[
            { label: 'Vaakasuora osa', value: `${fi(along(s), 1)} N` },
            { label: 'Pystysuora osa', value: `${fi(upward(s), 1)} N` },
          ]}
        />
      )}
    </>
  )
}

const parts = step<Parts>({
  text: 'Narun vetovoima on vino. Se vetää kelkkaa eteenpäin ja samalla vähän ylöspäin. Vinon voiman voi jakaa kahteen osaan, [[komponentti|komponentteihin]]: vaakasuoraan ja pystysuoraan.',
  start: { F: SLED.F, deg: SLED.deg, x: 40, y: 20, fx: '', fy: '' },
  tasks: [
    { text: 'Vedä osat $F_x$ ja $F_y$ niin pitkiksi, että suorakulmion kulma osuu nuolen $\\bar F$ kärkeen.', done: (s) => near(s.x, along(s), 1.5) && near(s.y, upward(s), 1.5) },
    { text: 'Laske vaakasuora osa $F_x$.', key: 'fx', unit: 'N' },
    { text: 'Laske pystysuora osa $F_y$.', key: 'fy', unit: 'N' },
  ],
  Scene: PartsScene,
  hint: 'Nuoli $\\bar F$ on suorakulmaisen kolmion pisin sivu. Vaakasuora osa on kulman $\\alpha$ vieressä: $F_x=F\\cos\\alpha$. Pystysuora osa on kulmaa vastapäätä: $F_y=F\\sin\\alpha$.',
  check: (s) => {
    const [X, Y] = [along(s), upward(s)]
    const r = (s.deg * Math.PI) / 180
    if (!near(s.x, X, 1.5) || !near(s.y, Y, 1.5)) {
      if (near(s.x, X, 1.5)) return { ok: false, say: 'Vaakasuora osa on oikein. Kuinka korkealle nuolen kärki ulottuu?' }
      if (near(s.y, Y, 1.5)) return { ok: false, say: 'Pystysuora osa on oikein. Kuinka pitkälle oikealle nuolen kärki ulottuu?' }
      return { ok: false, say: 'Suorakulmion kulma ei vielä osu nuolen kärkeen. Vedä palloja akseleita pitkin.' }
    }
    const usual = (own: number, other: number, side: string): [number, string, number?][] => [
      [other, 'Vaihdoit sinin ja kosinin. Kumpi osa on kulman $\\alpha$ **vieressä**, ja kumpi on sitä **vastapäätä**?'],
      [s.F, 'Tämä on koko voima. Osa on aina lyhyempi kuin koko nuoli.'],
      [s.F / 2, 'Voimaa ei jaeta puoliksi. Käytä sinin tai kosinin avulla laskettua osaa.'],
      [s.F * Math.cos(s.deg), 'Laskimesi laskee radiaaneilla. Vaihda asetukseksi asteet (DEG).', 0.6],
      [s.F * Math.sin(s.deg), 'Laskimesi laskee radiaaneilla. Vaihda asetukseksi asteet (DEG).', 0.6],
      [s.F * Math.tan(r), `Käytit tangenttia. Tarvitset ${side} ja koko voiman suhteen.`],
      [-own, 'Suuruus on oikein. Osa osoittaa akselin suuntaan, joten se on positiivinen.'],
    ]
    return (
      first(
        wrongNumber(s.fx, X, 0.6, { at: 'fx', unit: 'N', empty: 'Osat ovat kuvassa oikein. Laske nyt vaakasuoran osan tarkka arvo.', far: 'Vertaa kuvaan: missä kohdassa vaakasuoran nuolen kärki on? Laske $F\\cos\\alpha$.', usual: usual(X, Y, 'vaakasuoran osan') }),
        wrongNumber(s.fy, Y, 0.6, { at: 'fy', unit: 'N', empty: 'Laske vielä pystysuora osa.', far: 'Vertaa kuvaan: missä kohdassa pystysuoran nuolen kärki on? Laske $F\\sin\\alpha$.', usual: usual(Y, X, 'pystysuoran osan') }),
      ) ?? { ok: true, say: 'Laskut täsmäävät kuvaan. Yhdessä osat vetävät kelkkaa täsmälleen samalla tavalla kuin vino voima.' }
    )
  },
  solve: (s) => ({ ...s, x: Math.round(along(s)), y: Math.round(upward(s)), fx: fi(along(s), 1), fy: fi(upward(s), 1) }),
  vary: (n) => [{ F: 100, deg: 25 }, { F: 60, deg: 40 }, { F: 90, deg: 35 }][(n - 1) % 3],
  after: (s) =>
    `$$F_x=F\\cos\\alpha=${tex(s.F)}\\ \\mathrm N\\cdot\\cos${s.deg}^\\circ\\approx${tex(along(s), 1)}\\ \\mathrm N$$\n\n$$F_y=F\\sin\\alpha=${tex(s.F)}\\ \\mathrm N\\cdot\\sin${s.deg}^\\circ\\approx${tex(upward(s), 1)}\\ \\mathrm N$$\n\nOsat ovat apuviivoja, eivät uusia voimia. Laske joko koko voimalla tai sen osilla, mutta älä molemmilla.`,
  limits: { F: [20, 120], deg: [5, 80], x: [0, 100], y: [0, TALL] },
})

// ------------------------------------------------------------------ 3 · forwards: the resultant and the acceleration
type Forward = Pull & { sum: string; a: string }

/** The sled driving off after the task is solved. */
function SledRun({ p }: { p: Pull }) {
  const a = speedsUp(p)
  const m = drive(0, a, RUN)
  const run = useRun({ end: RUN })
  const far = Math.max(4, Math.ceil((a * RUN * RUN) / 2 + 0.6))
  return (
    <>
      <RoadStrip m={m} t={run.t} max={far} step={1} every={0.5} snow who={() => <Sled k={0.62} />} label={`Kelkka lähtee levosta. Aika ${fi(run.t, 1)} s.`} />
      <TimePlot m={m} of="v" t={run.t} y={{ max: Math.max(2, Math.ceil(a * RUN)), sym: 'v', unit: 'm/s' }} height={180} label="Kuvaaja: kelkan nopeus ajan funktiona" />
      <RunBar run={run} />
    </>
  )
}

function ForwardScene({ s, solved }: SceneProps<Forward>) {
  return (
    <>
      <SledView deg={s.deg} height={252} ground={172} label={`Kelkka lumella. Vaakasuunnassa vaikuttavat vetovoiman vaakasuora osa ${fi(along(s), 1)} N oikealle ja kitka ${fi(s.R)} N vasemmalle.`}>
        {(at, k) => {
          const [hx, hy] = at(...HOOK)
          const [gx, gy] = at(...SPOT.paino)
          const [nx, ny] = at(...SPOT.tuki)
          const [kx, ky] = at(...SPOT.kitka)
          const [X, Y] = [along(s) * PX * 1.6 * k, upward(s) * PX * 1.6 * k]
          return (
            <>
              <Arrow x={gx} y={gy} dx={0} dy={weight(s.m) * PX * 0.7 * k} kind="G" className="faint" />
              <Arrow x={nx} y={ny} dx={0} dy={-support(s) * PX * 0.7 * k} kind="N" className="faint" />
              <Arrow x={hx} y={hy} dx={X} dy={-Y} kind="pull" className="faint" />
              <Arrow x={hx} y={hy} dx={X} dy={0} kind="pull" label="F_x" bar={false} at="other" />
              <Arrow x={kx} y={ky} dx={-s.R * PX * 1.6 * k} dy={0} kind="mu" label="F_μ" bar={false} />
              {solved && <Arrow x={hx - 90} y={34} dx={Math.max(30, speedsUp(s) * 34)} dy={0} kind="a" label="a" />}
            </>
          )
        }}
      </SledView>
      <Fixed items={[`massa ${fi(s.m)} kg`, `vaakasuora osa ${fi(along(s), 1)} N`, `kitka ${fi(s.R)} N`]} />
      {solved && <SledRun p={s} />}
    </>
  )
}

const forward = step<Forward>({
  text: 'Kelkka liikkuu vain vaakasuunnassa. Siksi [[kiihtyvyys|kiihtyvyyteen]] vaikuttavat vain vaakasuorat voimat: vetovoiman osa $F_x$ ja kitka $F_\\mu$.',
  start: { ...SLED, sum: '', a: '' },
  tasks: [
    { text: 'Laske [[kokonaisvoima]] vaakasuunnassa.', key: 'sum', unit: 'N' },
    { text: 'Laske kelkan kiihtyvyys.', key: 'a', unit: 'm/s²' },
  ],
  Scene: ForwardScene,
  hint: 'Valitse oikealle positiiviseksi suunnaksi. Kitka osoittaa vasemmalle, joten vähennä se. Käytä sitten liikeyhtälöä $\\Sigma F_x=ma$.',
  check: (s) => {
    const [X, sum, a] = [along(s), along(s) - s.R, speedsUp(s)]
    return (
      first(
        wrongNumber(s.sum, sum, 0.6, {
          at: 'sum',
          unit: 'N',
          empty: 'Laske ensin vaakasuorat voimat yhteen. Muista suunnat.',
          far: `Oikealle vetää ${fi(X, 1)} N ja vasemmalle ${fi(s.R)} N. Kuinka suuri niiden summa on?`,
          usual: [
            [X + s.R, 'Laskit voimat yhteen, vaikka ne osoittavat eri suuntiin. Mitä kitka tekee: auttaako se vai hidastaako?'],
            [s.F - s.R, 'Käytit koko vetovoimaa. Vain sen vaakasuora osa vetää kelkkaa eteenpäin.'],
            [X, 'Tämä on vain vetävä osa. Mikä voima vetää taaksepäin?'],
            [-sum, 'Suuruus on oikein. Kumpi voima voittaa: vetävä osa vai kitka?'],
          ],
        }),
        wrongNumber(s.a, a, 0.04, {
          at: 'a',
          unit: 'm/s²',
          empty: 'Kokonaisvoima on oikein. Laske siitä kiihtyvyys.',
          far: 'Ratkaise yhtälöstä $\\Sigma F=ma$ kiihtyvyys. Jaa kokonaisvoima massalla.',
          usual: [
            [X / s.m, 'Unohdit kitkan. Käytä kokonaisvoimaa, jonka laskit.'],
            [s.m / sum, 'Jaoit massan voimalla. Kiihtyvyys on kokonaisvoima jaettuna massalla.'],
            [sum / weight(s.m), 'Jaoit painolla. Yhtälössä $\\Sigma F=ma$ on massa, ei paino.', 0.02],
            [sum * s.m, 'Kerroit massalla. Kiihtyvyys on kokonaisvoima jaettuna massalla.', 5],
          ],
        }),
      ) ?? { ok: true, say: `Kelkan nopeus kasvaa joka sekunti noin ${fi(a, 1)} m/s. Aja koe ja tarkista kuvaajasta.` }
    )
  },
  solve: (s) => ({ ...s, sum: fi(along(s) - s.R, 1), a: fi(speedsUp(s), 2) }),
  vary: (n) => VARY[(n - 1) % 3],
  after: (s) =>
    `Kirjoita [[liikeyhtälö]] vaakasuunnassa:\n\n$$F_x-F_\\mu=ma$$\n\n$$a=\\frac{F_x-F_\\mu}{m}=\\frac{${tex(along(s), 1)}\\ \\mathrm N-${tex(s.R)}\\ \\mathrm N}{${tex(s.m)}\\ \\mathrm{kg}}\\approx${tex(speedsUp(s), 1)}\\ \\mathrm{\\tfrac{m}{s^2}}$$\n\nPaino ja tukivoima eivät ole mukana, koska ne ovat kohtisuorassa liikettä vastaan.`,
  limits: { m: [5, 60], F: [20, 150], deg: [0, 60], R: [0, 80] },
})

// ------------------------------------------------------------------ 4 · up and down: the force of the snow
type Upright = Pull & { guess: string; G: string; N: string }

/** The three vertical forces, all on one scale. */
const upDown = (p: Pull, at: (x: number, y: number) => [number, number], k: number) => {
  const [hx, hy] = at(...HOOK)
  const [gx, gy] = at(-16, -34)
  const [nx, ny] = at(8, 0)
  return (
    <>
      <Arrow x={gx} y={gy} dx={0} dy={weight(p.m) * PX * k} kind="G" label="G" />
      <Arrow x={nx} y={ny} dx={0} dy={-support(p) * PX * k} kind="N" label="N" />
      {upward(p) > 0.5 && <Arrow x={hx} y={hy} dx={0} dy={-upward(p) * PX * k} kind="pull" label="F_y" bar={false} />}
    </>
  )
}

function UprightScene({ s, solved }: SceneProps<Upright>) {
  return (
    <>
      <SledView deg={s.deg} height={300} ground={196} scale={solved ? `${fi(support(s))} N` : '? N'} label={`Kelkka on vaa’an päällä. Naru vetää sitä vinosti ylöspäin. ${solved ? `Vaaka näyttää ${fi(support(s))} newtonia.` : 'Vaa’an lukema on peitetty.'}`}>
        {(at, k) => {
          if (solved) return upDown(s, at, k)
          const [hx, hy] = at(...HOOK)
          const [gx, gy] = at(-16, -34)
          return (
            <>
              <Arrow x={gx} y={gy} dx={0} dy={weight(s.m) * PX * k} kind="G" label="G" />
              <Arrow x={hx} y={hy} dx={0} dy={-upward(s) * PX * k} kind="pull" label="F_y" bar={false} />
            </>
          )
        }}
      </SledView>
      <Fixed items={[`massa ${fi(s.m)} kg`, `pystysuora osa ${fi(upward(s), 1)} N`, 'g = 9,81 m/s²']} />
      <p className="muted small">{solved ? 'Vaaka mittaa tukivoiman: juuri sen voiman, jolla alusta työntää kelkkaa ylöspäin.' : 'Kelkan alla on vaaka. Se näyttää tukivoiman, mutta lukema on vielä peitetty.'}</p>
    </>
  )
}

const upright = step<Upright>({
  text: 'Kelkka ei nouse ilmaan eikä vajoa lumeen. Pystysuunnassa kiihtyvyys on nolla, joten pystysuorat voimat kumoavat toisensa: ne ovat [[tasapaino|tasapainossa]].',
  start: { ...SLED, guess: '', G: '', N: '' },
  tasks: [
    {
      text: 'Ennusta: millainen tukivoima on, kun naru vetää vinosti ylöspäin?',
      key: 'guess',
      options: [
        ['less', 'pienempi kuin paino'],
        ['same', 'yhtä suuri kuin paino'],
        ['more', 'suurempi kuin paino'],
      ],
    },
    { text: 'Laske kelkan paino.', key: 'G', unit: 'N' },
    { text: 'Laske tukivoima.', key: 'N', unit: 'N' },
  ],
  Scene: UprightScene,
  hint: 'Ylöspäin vaikuttaa kaksi voimaa: tukivoima ja narun pystysuora osa. Alaspäin vaikuttaa vain paino. Kirjoita yhtälö: ylöspäin yhteensä = alaspäin.',
  check: (s) => {
    const [G, Y, N] = [weight(s.m), upward(s), support(s)]
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa, voit korjata sen myöhemmin.' }
    const v = first(
      wrongNumber(s.G, G, 1, { at: 'G', unit: 'N', empty: 'Laske ensin paino: $G=mg$.', far: 'Paino on massa kertaa putoamiskiihtyvyys: $G=mg$.', usual: [[s.m, 'Tämä on massa kilogrammoina. Paino on voima, ja sen yksikkö on newton.', 0.2], [s.m / 9.81, 'Jaoit luvulla 9,81. Paino on massa **kertaa** $g$.', 0.1]] }),
      wrongNumber(s.N, N, 1.2, {
        at: 'N',
        unit: 'N',
        empty: 'Paino on oikein. Laske nyt tukivoima pystysuunnan yhtälöstä.',
        far: 'Ylöspäin: tukivoima ja narun pystysuora osa. Alaspäin: paino. Kuinka suuri tukivoiman pitää olla, jotta summa on nolla?',
        usual: [
          [G, 'Näin olisi, jos naru ei vetäisi ylöspäin. Nyt naru kannattelee osan kelkasta. Paljonko lumelle jää?'],
          [G + Y, 'Naru vetää ylöspäin. Painaako kelkka silloin lunta enemmän vai vähemmän?'],
          [G - s.F, 'Vähensit koko vetovoiman. Vain sen pystysuora osa nostaa kelkkaa.'],
          [Y, 'Tämä on narun osa. Kuinka paljon jää lumen kannettavaksi?'],
        ],
      }),
    )
    if (v) return v
    if (s.guess !== 'less') return { ok: false, at: 'guess', say: `Luvut ovat oikein: paino on ${fi(G)} N ja tukivoima ${fi(N)} N. Korjaa vielä ennusteesi.` }
    return { ok: true, say: `Vaaka näyttää ${fi(N)} N. Naru kannattelee loput ${fi(Y)} N.` }
  },
  solve: (s) => ({ ...s, guess: 'less', G: fi(weight(s.m)), N: fi(support(s)) }),
  vary: (n) => VARY[(n - 1) % 3],
  after: (s) =>
    `Pystysuunnassa voimien summa on nolla:\n\n$$N+F_y-mg=0$$\n\n$$N=mg-F_y=${tex(weight(s.m), 1)}\\ \\mathrm N-${tex(upward(s), 1)}\\ \\mathrm N\\approx${tex(support(s))}\\ \\mathrm N$$\n\nTukivoima ei siis ole aina $mg$. Se on juuri niin suuri kuin tarvitaan.`,
  limits: { m: [5, 60], F: [20, 150], deg: [0, 60], R: [0, 80] },
})

// ------------------------------------------------------------------ 5 · the rope level with the ground
type Level = Pull & { N: string; a: string }

/** The end of the rope can be dragged up and down. */
function RopeEnd({ x, y, deg, onTurn }: { x: number; y: number; deg: number; onTurn: (deg: number, live: boolean) => void }) {
  const g = useRef<SVGGElement>(null)
  const last = useRef(deg)
  const a = (deg * Math.PI) / 180
  const [ex, ey] = [x + Math.cos(a) * 128, y - Math.sin(a) * 128]
  return (
    <g ref={g}>
      <circle className="sim-knob" cx={ex} cy={ey} r={9} />
      <circle
        className="sim-reach"
        cx={ex}
        cy={ey}
        r={26}
        onPointerDown={(e) => {
          if (e.button) return
          e.currentTarget.setPointerCapture(e.pointerId)
          last.current = deg
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          const c = g.current!.ownerSVGElement!.getScreenCTM()!
          const to = (Math.atan2(y - (e.clientY - c.f) / c.d, (e.clientX - c.e) / c.a - x) * 180) / Math.PI
          last.current = Math.round(clamp(to, 0, 60))
          onTurn(last.current, true)
        }}
        onLostPointerCapture={() => onTurn(last.current, false)}
      />
    </g>
  )
}

function LevelScene({ s, set, solved }: SceneProps<Level>) {
  return (
    <>
      <SledView deg={s.deg} height={290} ground={186} x={0.36} label={`Kelkka lumella. Narun kulma maahan on ${fi(s.deg)} astetta.`}>
        {(at, k) => {
          const [hx, hy] = at(...HOOK)
          const [kx, ky] = at(...SPOT.kitka)
          return (
            <>
              {upDown(s, at, k)}
              <Arrow x={hx} y={hy} dx={along(s) * PX * k} dy={0} kind="pull" label={s.deg > 3 ? 'F_x' : 'F'} bar={s.deg <= 3} at="other" />
              <Arrow x={kx} y={ky} dx={-s.R * PX * k} dy={0} kind="mu" label="F_μ" />
              <Angle x={hx} y={hy} deg={s.deg} r={78 * k} />
              {!solved && <RopeEnd x={hx} y={hy} deg={s.deg} onTurn={(deg, live) => set({ deg }, live)} />}
            </>
          )
        }}
      </SledView>
      <Slider label="Narun kulma" sym="α" unit="°" value={s.deg} min={0} max={60} disabled={solved} onLive={(deg) => set({ deg }, true)} onDone={(deg) => set({ deg })} />
      <Fixed items={[`massa ${fi(s.m)} kg`, `vetovoima ${fi(s.F)} N`, `kitka ${fi(s.R)} N`]} />
      {solved && <SledRun p={s} />}
    </>
  )
}

const level = step<Level>({
  text: 'Lapsi laskee kätensä alas ja vetää nyt vaakasuoraan, yhtä suurella voimalla kuin ennen. Mitä kelkalle tapahtuu? Oletetaan, että kitka pysyy samana.',
  start: { ...SLED, N: '', a: '' },
  tasks: [
    { text: 'Käännä naru vaakasuoraan. Katso, miten nuolet muuttuvat.', done: (s) => s.deg === 0 },
    { text: 'Laske tukivoima, kun naru on vaakasuorassa.', key: 'N', unit: 'N' },
    { text: 'Laske kiihtyvyys, kun naru on vaakasuorassa.', key: 'a', unit: 'm/s²' },
  ],
  Scene: LevelScene,
  hint: 'Kun kulma on 0°, koko voima vetää eteenpäin. Kuinka suuri pystysuora osa silloin on? Kirjoita taas kaksi yhtälöä: yksi pystysuuntaan ja yksi vaakasuuntaan.',
  check: (s) => {
    const p = { ...s, deg: 0 }
    const [N, a] = [support(p), speedsUp(p)]
    if (s.deg !== 0) return { ok: false, say: `Narun kulma on nyt ${fi(s.deg)}°. Käännä naru aivan vaakasuoraan.` }
    return (
      first(
        wrongNumber(s.N, N, 1.2, {
          at: 'N',
          unit: 'N',
          empty: 'Laske tukivoima pystysuunnan yhtälöstä.',
          far: 'Mitkä voimat ovat nyt pystysuorassa? Kuvassa niitä on kaksi, ja ne ovat yhtä pitkät.',
          usual: [
            [support({ ...s, deg: SLED.deg }), 'Tämä oli tukivoima, kun naru oli vinossa. Kannatteleeko naru kelkkaa vielä?'],
            [N - s.F, 'Vaakasuora voima ei nosta kelkkaa. Mitkä voimat ovat pystysuunnassa?'],
            [s.m, 'Tämä on massa kilogrammoina. Tukivoima on voima, ja sen yksikkö on newton.', 0.2],
          ],
        }),
        wrongNumber(s.a, a, 0.05, {
          at: 'a',
          unit: 'm/s²',
          empty: 'Tukivoima on oikein. Laske vielä kiihtyvyys.',
          far: 'Vaakasuunnassa vaikuttavat koko vetovoima ja kitka. Laske niiden summa ja jaa se massalla.',
          usual: [
            [speedsUp({ ...s, deg: SLED.deg }), 'Tämä oli kiihtyvyys, kun naru oli vinossa. Nyt koko voima vetää eteenpäin.'],
            [s.F / s.m, 'Unohdit kitkan.'],
            [(s.F + s.R) / s.m, 'Kitka osoittaa taaksepäin. Pitääkö se lisätä vai vähentää?'],
          ],
        }),
      ) ?? { ok: true, say: 'Vaakasuora naru vetää kelkkaa tehokkaammin eteenpäin, mutta ei enää kevennä sitä.' }
    )
  },
  solve: (s) => ({ ...s, deg: 0, N: fi(support({ ...s, deg: 0 })), a: fi(speedsUp({ ...s, deg: 0 }), 1) }),
  vary: (n) => [{ m: 25, F: 100, R: 40 }, { m: 15, F: 60, R: 24 }, { m: 30, F: 120, R: 45 }][(n - 1) % 3],
  after: (s) => {
    const [a, b] = [{ ...s, deg: SLED.deg }, { ...s, deg: 0 }]
    return `| Naru | Tukivoima | Kiihtyvyys |\n|---|---|---|\n| ${SLED.deg}° | ${fi(support(a))} N | ${fi(speedsUp(a), 1)} m/s² |\n| 0° | ${fi(support(b))} N | ${fi(speedsUp(b), 1)} m/s² |\n\nTässä kitka pidettiin samana. Oikeasti kitka riippuu tukivoimasta: kun naru vetää vinosti ylöspäin, kitka pienenee. Siitä lisää seuraavassa oppitunnissa.`
  },
  limits: { m: [5, 60], F: [20, 150], deg: [0, 60], R: [0, 80] },
})

// ------------------------------------------------------------------ the end
function FreeScene({ s, set }: SceneProps<Pull>) {
  const a = speedsUp(s)
  return (
    <>
      <SledView deg={s.deg} height={290} ground={186} x={0.36} label={`Kelkka lumella. Vetovoima ${fi(s.F)} N, narun kulma ${fi(s.deg)} astetta, kitka ${fi(s.R)} N.`}>
        {(at, k) => {
          const [hx, hy] = at(...HOOK)
          const [kx, ky] = at(...SPOT.kitka)
          return (
            <>
              {upDown(s, at, k)}
              <Arrow x={hx} y={hy} dx={along(s) * PX * k} dy={-upward(s) * PX * k} kind="pull" label="F" at="other" />
              <Arrow x={kx} y={ky} dx={-Math.min(s.R, along(s)) * PX * k} dy={0} kind="mu" label="F_μ" />
            </>
          )
        }}
      </SledView>
      <div className="sim-sliders">
        <Slider label="Narun kulma" sym="α" unit="°" value={s.deg} min={0} max={60} onLive={(deg) => set({ deg }, true)} onDone={(deg) => set({ deg })} />
        <Slider label="Vetovoima" sym="F" unit="N" value={s.F} min={0} max={120} step={5} onLive={(F) => set({ F }, true)} onDone={(F) => set({ F })} />
        <Slider label="Massa" sym="m" unit="kg" value={s.m} min={12} max={24} onLive={(m) => set({ m }, true)} onDone={(m) => set({ m })} />
        <Slider label="Suurin kitka" sym={<>F<sub>μ</sub></>} unit="N" value={s.R} min={0} max={60} step={5} onLive={(R) => set({ R }, true)} onDone={(R) => set({ R })} />
      </div>
      <Readings
        items={[
          { label: 'Kiihtyvyys', value: `${fi(a, 1)} m/s²`, tone: 'a' },
          { label: 'Tukivoima', value: `${fi(support(s))} N` },
        ]}
      />
      {a === 0 && <p className="small muted">Vetävä osa ei ole suurempi kuin kitka. Kelkka ei lähde liikkeelle.</p>}
    </>
  )
}

const lesson: Lesson = {
  terms: TERMS['fy4-kelkka'],
  steps: { voimat: forces, jako: parts, vaaka: forward, pysty: upright, vaakasuora: level },
  free: {
    text: 'Muuta narun kulmaa, vetovoimaa ja kitkaa. Kokeile: millä kulmalla kiihtyvyys on suurin? Milloin tukivoima on pienin?',
    start: { ...SLED },
    Scene: FreeScene,
  },
  remember: [
    'Piirrä ensin voimakuvio. Siihen tulevat vain kappaleeseen vaikuttavat voimat.',
    'Jaa vino voima kahteen osaan: $F_x=F\\cos\\alpha$ ja $F_y=F\\sin\\alpha$.',
    'Kirjoita oma yhtälö joka suunnalle. Liikkeen suunnassa $\\Sigma F_x=ma$, kohtisuoraan sitä vastaan $\\Sigma F_y=0$.',
    'Tukivoima ei ole aina $mg$. Kun naru vetää ylöspäin, tukivoima pienenee.',
  ],
  limits: 'Maa on vaakasuora. Kitka on annettu suoraan, ja se pysyy samana, vaikka tukivoima muuttuu. Naru on kevyt eikä veny.',
}
export default lesson
