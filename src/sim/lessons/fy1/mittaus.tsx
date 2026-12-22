import { figures, fi, near, tex } from '../../format'
import { error, half, mean, shown } from '../../physics/noise'
import { angleAt, fallen, fallTime, period } from '../../physics/swing'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Readings, Slider, Toggle } from '../../player/Controls'
import { Grab, Stage } from '../../player/Svg'
import { calm, useRun } from '../../player/useRun'
import { Results, Swing, Table } from '../../scenes/measure'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** The unit follows with a space that does not break. */
const S = (x: number, digits: number) => `${fi(x, digits)} s`

// ------------------------------------------------------------------ 1 · reading a ruler
type Ruler = { L: number; off: number; len: string; unc: string }
const [LEFT, RIGHT] = [-10, 58]
const aligned = (s: Ruler) => near(s.off, 0, 0.26)

function RulerScene({ s, set, solved }: SceneProps<Ruler>) {
  return (
    <>
      <Stage height={290} label={`Naula ja viivain. Viivaimen nolla on ${aligned(s) ? 'naulan vasemmassa päässä' : `${fi(Math.abs(s.off), 1)} millimetriä naulan pään ${s.off > 0 ? 'vasemmalla' : 'oikealla'} puolella`}. Suurennuslasi näyttää naulan kärjen.`}>
        {(w, h) => {
          const px = w / (RIGHT - LEFT)
          const X = (mm: number) => (mm - LEFT) * px
          const [y, top] = [50, 64]
          // the zero of the ruler lies `off` to the left of the head of the nail
          const zero = X(-s.off)
          const R = 78
          const [cx, cy] = [Math.min(w - R - 14, Math.max(R + 14, X(s.L) + 10)), h - R - 10]
          /** in the lens: a stretch of 11 mm around the point of the nail */
          const Z = (R * 2) / 11
          const L = (mm: number) => cx + (mm - s.off - s.L) * Z
          return (
            <>
              <g className="sim-ruler">
                <rect x={zero - 5 * px} y={top} width={66 * px} height={44} rx={4} />
                {Array.from({ length: 57 }, (_, i) => (
                  <path key={i} d={`M${(zero + i * px).toFixed(2)} ${top}v${i % 10 ? (i % 5 ? 9 : 14) : 20}`} />
                ))}
                {[0, 1, 2, 3, 4, 5].map((c) => (
                  <text key={c} className="sim-small strong" x={zero + c * 10 * px} y={top + 36} textAnchor="middle">
                    {c}
                    {c === 5 ? ' cm' : ''}
                  </text>
                ))}
              </g>
              <g className="sim-nail">
                <path d={`M${X(0)} ${y - 9}h${1.6 * px}v6H${X(s.L) - 3.4 * px}L${X(s.L)} ${y}L${X(s.L) - 3.4 * px} ${y + 3}H${X(1.6)}v6h${-1.6 * px}z`} />
              </g>
              <Grab x={0} y={top - 4} w={w} h={54} way="ew" value={s.off} onMove={(p, from, off) => set({ off: Math.max(-8, Math.min(8, Math.round((off - (p.x - from.x) / px) * 2) / 2)) }, true)} onEnd={() => set({})} />
              <clipPath id="ruler-lens">
                <circle cx={cx} cy={cy} r={R} />
              </clipPath>
              <circle cx={cx} cy={cy} r={R} fill="var(--surface)" />
              <g clipPath="url(#ruler-lens)">
                <g className="sim-ruler">
                  <rect x={cx - R - 4} y={cy - 8} width={2 * R + 8} height={R + 12} />
                  {Array.from({ length: 57 }, (_, i) => (
                    <path key={i} d={`M${L(i).toFixed(1)} ${cy - 8}v${i % 10 ? (i % 5 ? 18 : 26) : 34}`} strokeWidth={1.4} />
                  ))}
                  {[0, 1, 2, 3, 4, 5].map((c) => (
                    <text key={c} className="sim-small strong" x={L(c * 10)} y={cy + 44} textAnchor="middle">
                      {c}
                    </text>
                  ))}
                </g>
                <g className="sim-nail">
                  <path d={`M${cx - R - 4} ${cy - 39}H${cx - 3.4 * Z}L${cx} ${cy - 30}L${cx - 3.4 * Z} ${cy - 21}H${cx - R - 4}z`} />
                </g>
                <path d={`M${cx} ${cy - 30}V${cy + 26}`} stroke="var(--c-mu)" strokeWidth={1.6} strokeDasharray="4 3" />
              </g>
              <circle className="sim-lens" cx={cx} cy={cy} r={R} />
            </>
          )
        }}
      </Stage>
      <Slider label="Viivaimen paikka" value={-s.off} min={-8} max={8} step={0.5} show="" disabled={solved} onLive={(x) => set({ off: -x }, true)} onDone={(x) => set({ off: -x })} />
      {solved && <Readings items={[{ label: 'Naulan pituus', value: `(${fi(s.L, 1)} ± 0,5) mm` }]} />}
    </>
  )
}
const ruler = step<Ruler>({
  text: 'Mittaat naulan pituuden viivaimella. Viivaimessa on viiva millimetrin välein. Suurennuslasi näyttää naulan kärjen.',
  start: { L: 32.8, off: 6, len: '', unc: '' },
  tasks: [
    { text: 'Siirrä viivainta niin, että sen nolla on naulan vasemmassa päässä.', done: aligned },
    { text: 'Lue naulan pituus. Arvioi myös, missä kärki on kahden viivan välissä.', key: 'len', unit: 'mm' },
    {
      text: 'Kuinka suuri [[epävarmuus]] tässä mittauksessa on?',
      key: 'unc',
      options: [
        ['5', 'noin 5 mm'],
        ['0.5', 'noin 0,5 mm'],
        ['0.01', 'noin 0,01 mm'],
      ],
    },
  ],
  Scene: RulerScene,
  hint: 'Etsi ensin kärjen vasemmalta puolelta viimeinen kokonainen millimetri. Arvioi sitten, kuinka suuri osa seuraavasta välistä naulalla on.',
  check: (s) => {
    if (!aligned(s)) return { ok: false, say: 'Viivaimen nolla ei ole vielä naulan päässä. Mistä kohdasta pituus silloin alkaa?' }
    return (
      first(
        wrongNumber(s.len, s.L, 0.5, {
          at: 'len',
          unit: 'mm',
          empty: 'Nolla on paikallaan. Lue nyt suurennuslasista, missä kärki on.',
          far: 'Jokainen numero on yksi senttimetri eli 10 millimetriä. Laske millimetrit numerosta kärkeen.',
          usual: [
            [s.L / 10, 'Tämä on senttimetreinä. Kirjoita pituus millimetreinä.', 0.06],
            [s.L + 6, 'Luitko pituuden ennen kuin siirsit viivaimen? Lue se uudelleen.', 0.6],
          ],
        }),
        wrongChoice(s.unc, '0.5', {
          at: 'unc',
          empty: 'Pituus on oikein. Mieti vielä, kuinka tarkasti pystyit lukemaan sen.',
          wrong: { '5': `Voiko naulan pituus olla ${fi(Math.round(s.L) - 5)} mm? Katso kärkeä suurennuslasilla.`, '0.01': 'Viivojen väli on 1 mm. Näetkö silmällä sen sadasosan?' },
        }),
      ) ?? { ok: true, say: `Pituus on (${fi(s.L, 1)} ± 0,5) mm. Hyväksytään kaikki tulokset tältä väliltä.` }
    )
  },
  solve: (s) => ({ ...s, off: 0, len: fi(s.L, 1), unc: '0.5' }),
  vary: (n) => ({ L: [41.7, 27.4, 36.3][(n - 1) % 3] }),
  after: (s) =>
    `Tulos kirjoitetaan epävarmuuden kanssa:\n\n$$l=${tex(s.L, 1)}\\ \\mathrm{mm}\\pm0{,}5\\ \\mathrm{mm}$$\n\nSe tarkoittaa, että pituus on luultavasti välillä ${fi(s.L - 0.5, 1)}–${fi(s.L + 0.5, 1)} mm. Viivaimessa epävarmuus on noin puolet pienimmästä välistä. Digitaalisessa mittarissa se on vähintään yksi askel viimeisessä numerossa.`,
  limits: { L: [10, 50], off: [-8, 8] },
})

// ------------------------------------------------------------------ 2 · the same measurement again
type Again = { seed: number; n: number; mean: string; half: string; why: string }
const DROP = 2
const FIVE = 5
const drops = (s: { seed: number; n: number }) => Array.from({ length: s.n }, (_, i) => shown(fallTime(DROP) + 0.028 * error(s.seed, i), 2))
const all5 = (s: { seed: number }) => drops({ seed: s.seed, n: FIVE })

/** A stopwatch: a face, a hand that turns once a second and the digits. */
const Watch = ({ x, y, r, t, digits, stopped }: { x: number; y: number; r: number; t: number; digits: number; stopped: boolean }) => (
  <g className="sim-watch">
    <path className="knob" d={`M${x - 7} ${y - r - 11}h14v11h-14z`} />
    <circle className="case" cx={x} cy={y} r={r} />
    {Array.from({ length: 10 }, (_, i) => (
      <path key={i} d={`M${x} ${y - r + 5}v${i % 5 ? 5 : 8}`} transform={`rotate(${i * 36} ${x} ${y})`} />
    ))}
    <path className="hand" d={`M${x} ${y}V${y - r + 13}`} transform={`rotate(${((t % 1) * 360).toFixed(1)} ${x} ${y})`} />
    <text className={stopped ? 'stopped' : ''} x={x} y={y + r + 26} textAnchor="middle">
      {fi(t, digits)} s
    </text>
  </g>
)

function AgainScene({ s, set, solved }: SceneProps<Again>) {
  const T = fallTime(DROP)
  const next = shown(T + 0.028 * error(s.seed, s.n), 2)
  const last = s.n ? drops(s)[s.n - 1] : 0
  const run = useRun({ end: Math.max(T, next) + 0.15, onEnd: () => set({ n: s.n + 1 }) })
  const going = run.playing
  const t = going ? run.t : 0
  const list = drops(s)
  return (
    <>
      <Stage height={236} label={`Pallo putoaa kahden metrin korkeudelta. Sekuntikelloa painetaan kädellä. Kello näyttää ${S(last, 2)}.`}>
        {(w, h) => {
          const [y0, y1] = [28, h - 22]
          const x = w * 0.3
          const Y = (m: number) => y0 + (m / DROP) * (y1 - y0 - 11)
          const y = Y(Math.min(DROP, going ? fallen(t) : s.n ? DROP : 0))
          return (
            <>
              <path d={`M0 ${y1}H${w}V${h}H0z`} fill="var(--sim-road)" opacity={0.35} />
              <path d={`M${x - 46} ${y0}V${y1}M${x - 52} ${y0}h12M${x - 52} ${y1}h12`} stroke="var(--text-2)" strokeWidth={1.5} fill="none" />
              <text className="sim-small strong" x={x - 40} y={(y0 + y1) / 2 + 4} style={{ paintOrder: 'stroke', stroke: 'var(--surface-2)', strokeWidth: 4 }}>
                2,00 m
              </text>
              {y > y0 + 1 && <circle cx={x} cy={y0} r={11} fill="none" stroke="var(--text-2)" strokeDasharray="3 4" />}
              <circle cx={x} cy={y} r={11} fill="var(--c-mu)" />
              <Watch x={w * 0.7} y={92} r={52} t={going ? Math.min(t, next) : last} digits={2} stopped={!going && s.n > 0} />
            </>
          )
        }}
      </Stage>
      <div className="sim-row">
        <button type="button" className="btn small" disabled={going || solved || s.n >= FIVE} onClick={run.restart}>
          Pudota pallo ja mittaa
        </button>
        <span className="muted small">
          {s.n} / {FIVE} mittausta
        </span>
      </div>
      <Results rows={[{ name: 'Tulokset', list }]} min={0.54} max={0.74} sym="t" unit="s" digits={2} means={solved} label="Putoamisajat lukusuoralla." />
      {s.n > 0 && (
        <p className="sim-list-of small">
          {list.map((x, i) => (
            <span key={i}>{S(x, 2)}</span>
          ))}
        </p>
      )}
    </>
  )
}
const again = step<Again>({
  text: 'Pudotat pallon aina samalta korkeudelta. Mittaat putoamisajan sekuntikellolla, jota painat itse.',
  start: { seed: 6, n: 0, mean: '', half: '', why: '' },
  tasks: [
    { text: 'Mittaa putoamisaika viisi kertaa.', done: (s) => s.n >= FIVE },
    {
      text: 'Miksi tulokset ovat erilaisia?',
      key: 'why',
      options: [
        ['fall', 'Pallo putoaa joka kerta eri nopeudella.'],
        ['hand', 'Painat kelloa välillä liian aikaisin, välillä liian myöhään.'],
        ['watch', 'Kello on rikki.'],
      ],
    },
    { text: 'Laske tulosten [[keskiarvo]].', key: 'mean', unit: 's' },
    { text: 'Arvioi epävarmuus: laske suurimman ja pienimmän tuloksen ero ja jaa se kahdella.', key: 'half', unit: 's' },
  ],
  Scene: AgainScene,
  hint: 'Keskiarvo: laske tulokset yhteen ja jaa summa tulosten määrällä. Pisteet lukusuoralla näyttävät suurimman ja pienimmän tuloksen.',
  check: (s) => {
    if (s.n < FIVE) return { ok: false, say: s.n ? `Mittauksia on vasta ${s.n}. Tarvitset viisi.` : 'Pudota pallo ja mittaa aika.' }
    const list = all5(s)
    const [m, h] = [mean(list), half(list)]
    return (
      first(
        wrongChoice(s.why, 'hand', { at: 'why', empty: 'Pallo putoaa aina samalta korkeudelta. Mikä mittauksessa silloin vaihtelee?', wrong: { fall: 'Korkeus ja pallo ovat aina samat. Mikä muu voi vaihdella?', watch: 'Jos kello olisi rikki, se näyttäisi luultavasti aina väärin samalla tavalla.' } }),
        wrongNumber(s.mean, m, 0.0051, {
          at: 'mean',
          unit: 's',
          empty: 'Laske tulosten summa ja jaa se viidellä.',
          far: `Tulokset ovat välillä ${fi(Math.min(...list), 2)}–${S(Math.max(...list), 2)}. Keskiarvon pitää olla niiden välissä.`,
          usual: [[m * FIVE, 'Tämä on tulosten summa. Jaa se vielä tulosten määrällä.', 0.02]],
        }),
        wrongNumber(s.half, h, 0.0021, {
          at: 'half',
          unit: 's',
          empty: 'Keskiarvo on oikein. Etsi vielä suurin ja pienin tulos.',
          far: `Suurin tulos on ${S(Math.max(...list), 2)} ja pienin ${S(Math.min(...list), 2)}. Laske ero ja jaa se kahdella.`,
          usual: [[h * 2, 'Tämä on suurimman ja pienimmän tuloksen ero. Jaa se vielä kahdella.', 0.002]],
        }),
      ) ?? { ok: true, say: `Putoamisaika on (${fi(m, 2)} ± ${fi(h, 2)}) s.` }
    )
  },
  solve: (s) => ({ ...s, n: FIVE, why: 'hand', mean: fi(mean(all5(s)), 3), half: fi(half(all5(s)), 3) }),
  vary: (n) => ({ seed: [12, 10, 3][(n - 1) % 3] }),
  after: (s) => {
    const list = all5(s)
    return `Tulosten summa on ${S(mean(list) * FIVE, 2)}.\n\n$$\\bar t=\\frac{${tex(mean(list) * FIVE, 2)}\\ \\mathrm s}{5}\\approx${tex(mean(list), 2)}\\ \\mathrm s$$\n\nTällainen virhe on [[satunnainen virhe]]: tulos on välillä liian suuri, välillä liian pieni. Kun mittaat monta kertaa, virheet kumoavat osittain toisensa. Siksi keskiarvo on luotettavampi kuin yksi mittaus.\n\nPallon todellinen putoamisaika on ${S(fallTime(DROP), 2)}. Se on epävarmuuden rajoissa.`
  },
  limits: { seed: [1, 99], n: [0, FIVE] },
})

// ------------------------------------------------------------------ 3 · as many digits as the clock gives
type Gates = { n: number; res: '1' | '3'; same: string; v: string }
const [GATE, SPEED] = [0.5, 0.5 / 1.2416]
const passes = Array.from({ length: FIVE }, (_, i) => shown(GATE / SPEED + 0.0045 * error(56, i), 3))

function GatesScene({ s, set, solved }: SceneProps<Gates>) {
  const res = Number(s.res)
  const T = passes[Math.min(s.n, FIVE - 1)]
  const before = 0.5
  const run = useRun({ end: T + 2 * before, onEnd: () => set({ n: Math.min(FIVE, s.n + 1) }) })
  const going = run.playing
  const clock = going ? Math.max(0, Math.min(T, run.t - before)) : s.n ? passes[s.n - 1] : 0
  return (
    <>
      <Stage height={170} label={`Vaunu kulkee kahden valoportin läpi. Porttien väli on puoli metriä. Kello näyttää ${S(clock, res)}.`}>
        {(w, h) => {
          const [g1, g2] = [w * 0.26, w * 0.74]
          const v = (g2 - g1) / T
          const x = going ? g1 + (run.t - before) * v : s.n ? g2 + before * v : g1 - before * v
          const y = h - 34
          const lit = (g: number) => Math.abs(x - g) < 3
          return (
            <>
              <path d={`M0 ${y}H${w}`} stroke="var(--sim-road)" strokeWidth={5} />
              {[g1, g2].map((g) => (
                <g key={g} className="sim-gate">
                  <path d={`M${g - 9} ${y}V52h18V${y}`} />
                  <circle cx={g} cy={46} r={5} fill={lit(g) ? '#ff4d3d' : 'var(--text-2)'} />
                  <path d={`M${g} 58V${y - 3}`} stroke="#ff4d3d" strokeWidth={1.6} strokeDasharray="4 4" opacity={0.8} />
                </g>
              ))}
              <g transform={`translate(${x.toFixed(1)} ${y - 2})`} className="sim-cart">
                <rect className="body" x={-24} y={-22} width={48} height={14} rx={3} />
                <path d="M0-22v-14" stroke="var(--sim-ink)" strokeWidth={4} />
                <circle className="tyre" cx={-14} cy={-5} r={5} />
                <circle className="tyre" cx={14} cy={-5} r={5} />
              </g>
              <path d={`M${g1} ${h - 14}H${g2}M${g1} ${h - 19}v10M${g2} ${h - 19}v10`} stroke="var(--text-2)" strokeWidth={1.4} />
              <text className="sim-small strong" x={(g1 + g2) / 2} y={h - 18} textAnchor="middle">
                0,500 m
              </text>
              <g className="sim-screen">
                <rect x={w / 2 - 58} y={14} width={116} height={40} rx={8} />
                <text x={w / 2} y={42} textAnchor="middle">
                  {fi(clock, res)} s
                </text>
              </g>
            </>
          )
        }}
      </Stage>
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={going || solved || s.n >= FIVE} onClick={run.restart}>
          Aja vaunu porttien läpi
        </button>
        <Toggle label="Kellon tarkkuus" value={s.res} options={[['1', '0,1 s'], ['3', '0,001 s']]} onPick={(r) => set({ res: r })} disabled={going || (!s.same && !solved)} />
      </div>
      {s.n > 0 ? (
        <p className="sim-list-of">
          {passes.slice(0, s.n).map((x, i) => (
            <span key={i}>{S(x, res)}</span>
          ))}
        </p>
      ) : (
        <p className="muted small">Kello käynnistyy ensimmäisessä portissa ja pysähtyy toisessa.</p>
      )}
    </>
  )
}
const gates = step<Gates>({
  text: 'Nyt aikaa ei mittaa käsi vaan kaksi valoporttia. Kello näyttää aluksi vain sekunnin kymmenesosat.',
  start: { n: 0, res: '1', same: '', v: '' },
  tasks: [
    { text: 'Aja vaunu porttien läpi viisi kertaa.', done: (s) => s.n >= FIVE },
    {
      text: 'Kulkiko vaunu joka kerta täsmälleen yhtä nopeasti?',
      key: 'same',
      options: [
        ['yes', 'Kyllä, koska kaikki ajat ovat samat.'],
        ['unknown', 'Sitä ei näe tästä kellosta.'],
      ],
      lock: (s) => s.res === '3',
    },
    { text: 'Vaihda tarkempi kello. Se näyttää samat mittaukset tuhannesosina.', done: (s) => s.res === '3' },
    { text: 'Laske vaunun nopeus, kun aika on 1,2 s. Ilmoita se oikealla tarkkuudella.', key: 'v', unit: 'm/s' },
  ],
  Scene: GatesScene,
  hint: 'Jaa matka ajalla. Laske sitten, kuinka monta merkitsevää numeroa on ajassa 1,2 s. Vastaukseen tulee yhtä monta.',
  check: (s) => {
    if (s.n < FIVE) return { ok: false, say: 'Aja vaunu porttien läpi viisi kertaa ja katso kelloa.' }
    if (!s.same) return { ok: false, at: 'same', say: 'Kello näytti joka kerta 1,2 s. Mitä siitä voi päätellä?' }
    if (s.res !== '3') return { ok: false, say: 'Vaihda nyt tarkempi kello. Pysyvätkö ajat samoina?' }
    const v = GATE / 1.2
    const x = Number(s.v.replace(',', '.').replace(/[^\d.]/g, ''))
    const bad = wrongNumber(s.v, v, 0.0051, {
      at: 'v',
      unit: 'm/s',
      empty: 'Laske nopeus: matka 0,500 m jaettuna ajalla 1,2 s.',
      far: 'Matka on 0,500 m ja aika 1,2 s. Nopeus on matka jaettuna ajalla.',
      usual: [
        [1.2 / GATE, 'Jaoit ajan matkalla. Nopeus on matka jaettuna ajalla.', 0.02],
        [0.4, 'Pyöristit liikaa: jäljellä on vain yksi merkitsevä numero.', 0.001],
        [GATE * 1.2, 'Kerroit matkan ja ajan. Nopeus on matka **jaettuna** ajalla.', 0.005],
      ],
    })
    if (bad) return bad
    if (figures(s.v) > 2) return { ok: false, at: 'v', say: `Lasku on oikein. Ajassa 1,2 s on kaksi merkitsevää numeroa. Kuinka monta niitä on luvussa ${fi(x, Math.min(9, (s.v.split(/[.,]/)[1] ?? '').replace(/\D/g, '').length))}?` }
    return { ok: true, say: `0,500 m : 1,2 s ≈ 0,42 m/s.${s.same === 'unknown' ? ' Ennusteesi piti paikkansa: ajat eivät olleet täsmälleen samat.' : ' Ajat eivät olleet täsmälleen samat, vaikka kello näytti niin.'}` }
  },
  solve: (s) => ({ ...s, n: FIVE, res: '3', same: s.same || 'unknown', v: '0,42' }),
  after:
    '[[mittaustarkkuus|Mittaustarkkuus]] kertoo, kuinka pienen eron väline näyttää. Karkea kello piilotti erot: ajat olivat välillä 1,233–1,248 s.\n\n[[merkitsevät numerot|Merkitsevät numerot]] kertovat, kuinka tarkka luku on. Kerto- ja jakolaskussa vastaukseen otetaan yhtä monta merkitsevää numeroa kuin epätarkimmassa lähtöarvossa:\n\n$$v=\\frac{0{,}500\\ \\mathrm m}{1{,}2\\ \\mathrm s}=0{,}41666\\ldots\\ \\frac{\\mathrm m}{\\mathrm s}\\approx0{,}42\\ \\frac{\\mathrm m}{\\mathrm s}$$\n\nAlussa olevia nollia ei lasketa. Tarkalla kellolla saisit enemmän numeroita: 0,500 m : 1,241 s ≈ 0,403 m/s.',
  limits: { n: [0, FIVE] },
})

// ------------------------------------------------------------------ 4 · an error the mean does not help with
type Scale = { off: number; seed: number; n: number; fixed: number; on: boolean; zero: boolean; diff: string; more: string }
const WEIGHT = 200
const before = (s: { off: number; seed: number }, n: number) => Array.from({ length: n }, (_, i) => shown(WEIGHT + s.off + 0.7 * error(s.seed, i), 1))
const later = (s: { seed: number }, n: number) => Array.from({ length: n }, (_, i) => shown(WEIGHT + 0.7 * error(s.seed + 40, i), 1))

function ScaleScene({ s, set, solved }: SceneProps<Scale>) {
  const list = before(s, s.n)
  const good = later(s, s.fixed)
  const last = s.zero ? good[good.length - 1] : list[list.length - 1]
  const empty = s.zero ? 0 : s.off
  const show = s.on ? (last ?? shown(WEIGHT + empty, 1)) : empty
  const full = s.zero ? s.fixed >= FIVE : s.n >= FIVE
  return (
    <>
      <Stage height={176} label={`Vaaka. ${s.on ? 'Punnus on vaa’alla.' : 'Vaaka on tyhjä.'} Näytössä on ${fi(show, 1)} grammaa.`}>
        {(w, h) => {
          const cx = w / 2
          const pan = h - 74
          return (
            <>
              <g className="sim-weigh">
                <path className="pan" d={`M${cx - 84} ${pan}h168l-10 9h-148z`} />
                <path className="stem" d={`M${cx - 12} ${pan + 9}h24v9h-24z`} />
                <rect className="base" x={cx - 92} y={pan + 18} width={184} height={44} rx={9} />
                <rect className="screen" x={cx - 54} y={pan + 24} width={108} height={32} rx={5} />
                <text className="digits" x={cx + 46} y={pan + 48} textAnchor="end">
                  {fi(show, 1)} g
                </text>
              </g>
              <g className="sim-weight" transform={`translate(${s.on ? cx : w - 44} ${s.on ? pan : h - 12})`}>
                <path d="M-24 0V-40q0-6 6-6h7v-4q-3-3-3-7 0-8 14-8t14 8q0 4-3 7v4h7q6 0 6 6V0z" />
                <text x={0} y={-16} textAnchor="middle">
                  200 g
                </text>
              </g>
            </>
          )
        }}
      </Stage>
      <div className="sim-row">
        {s.on ? (
          <button type="button" className="btn small" disabled={full || solved} onClick={() => set(s.zero ? { fixed: s.fixed + 1 } : { n: s.n + 1 })}>
            Punnitse punnus
          </button>
        ) : null}
        <button type="button" className="btn small" disabled={solved} onClick={() => set({ on: !s.on })}>
          {s.on ? 'Ota punnus pois' : 'Aseta punnus takaisin'}
        </button>
        <button type="button" className="btn small" disabled={s.on || s.zero || solved} title={s.on ? 'Vaaka nollataan tyhjänä.' : undefined} onClick={() => set({ zero: true })}>
          Nollaa vaaka
        </button>
      </div>
      <Results
        rows={[{ name: 'Ennen nollausta', list }, ...(s.zero ? [{ name: 'Nollauksen jälkeen', list: good, other: true }] : [])]}
        min={197}
        max={208}
        sym="m"
        unit="g"
        digits={1}
        right={WEIGHT}
        means={solved || s.n >= FIVE}
        label="Punnitustulokset lukusuoralla. Punnuksen oikea massa on 200 grammaa."
      />
      {s.n > 0 && (
        <p className="sim-list-of small">
          {(s.zero ? good : list).map((x, i) => (
            <span key={i}>{fi(x, 1)} g</span>
          ))}
        </p>
      )}
    </>
  )
}
const scale = step<Scale>({
  text: 'Punnuksen massa tiedetään tarkasti: se on 200,0 g. Punnitset sen vaa’alla monta kertaa. Auttaako keskiarvo nytkin?',
  start: { off: 5, seed: 101, n: 0, fixed: 0, on: true, zero: false, diff: '', more: '' },
  tasks: [
    { text: 'Punnitse punnus viisi kertaa.', done: (s) => s.n >= FIVE },
    { text: 'Laske keskiarvo. Kuinka paljon se eroaa oikeasta massasta?', key: 'diff', unit: 'g' },
    {
      text: 'Pieneneekö ero, jos punnitset vielä sata kertaa?',
      key: 'more',
      options: [
        ['yes', 'Kyllä, keskiarvo tarkentuu koko ajan.'],
        ['no', 'Ei, vaaka näyttää aina liikaa.'],
      ],
    },
    { text: 'Etsi virheen syy, korjaa se ja punnitse uudelleen ainakin kolme kertaa.', done: (s) => s.zero && s.fixed >= 3 },
  ],
  Scene: ScaleScene,
  hint: 'Ota punnus pois. Mitä vaaka näyttää, kun sen päällä ei ole mitään?',
  check: (s) => {
    if (s.n < FIVE) return { ok: false, say: 'Punnitse punnus viisi kertaa ja vertaa tuloksia oikeaan arvoon.' }
    const list = before(s, FIVE)
    const d = mean(list) - WEIGHT
    const v = first(
      wrongNumber(s.diff, d, 0.11, {
        at: 'diff',
        unit: 'g',
        empty: 'Laske viiden tuloksen keskiarvo ja vähennä siitä 200 g.',
        far: `Tulokset ovat välillä ${fi(Math.min(...list), 1)}–${fi(Math.max(...list), 1)} g. Kuinka kaukana niiden keskiarvo on arvosta 200 g?`,
        usual: [
          [mean(list), 'Tämä on keskiarvo. Kuinka paljon se eroaa arvosta 200 g?', 0.6],
          [half(list), 'Tämä kertoo, kuinka paljon tulokset vaihtelevat. Kysymys on siitä, kuinka kaukana ne ovat oikeasta arvosta.', 0.06],
        ],
      }),
      wrongChoice(s.more, 'no', { at: 'more', empty: 'Ero on oikein. Mitä sille tapahtuu, jos punnitset lisää?', wrong: { yes: 'Katso pisteitä: onko yksikään tulos liian pieni? Voivatko liian suuret tulokset kumota toisensa?' } }),
    )
    if (v) return v
    if (!s.zero) return { ok: false, say: s.on ? 'Mistä virhe tulee? Ota punnus pois ja katso, mitä tyhjä vaaka näyttää.' : `Tyhjä vaaka näyttää ${fi(s.off, 1)} g. Miten korjaat sen?` }
    if (s.fixed < 3) return { ok: false, say: 'Vaaka on nollattu. Punnitse punnus uudelleen ainakin kolme kertaa.' }
    return { ok: true, say: `Tyhjä vaaka näytti ${fi(s.off, 1)} g liikaa. Nollauksen jälkeen tulokset ovat oikean arvon ympärillä.` }
  },
  solve: (s) => ({ ...s, n: FIVE, fixed: FIVE, on: true, zero: true, diff: fi(mean(before(s, FIVE)) - WEIGHT, 1), more: 'no' }),
  vary: (n) => [{ off: 3, seed: 108 }, { off: 6, seed: 105 }, { off: 4, seed: 110 }][(n - 1) % 3],
  after:
    'Tällainen virhe on [[systemaattinen virhe]]: se on joka kerta samaan suuntaan. Keskiarvo ei auta. Sinun pitää löytää syy ja korjata se.\n\nNäin erotat virheet toisistaan:\n\n- **Satunnainen virhe:** tulokset hajoavat oikean arvon molemmille puolille. Apu: monta mittausta ja keskiarvo.\n- **Systemaattinen virhe:** kaikki tulokset ovat siirtyneet samaan suuntaan. Apu: etsi syy ja korjaa se.\n\nMittaaminen voi olla tarkkaa mutta väärää: nämä tulokset olivat lähellä toisiaan ja silti kaukana oikeasta arvosta.',
  limits: { off: [1, 8], seed: [1, 200], n: [0, FIVE], fixed: [0, FIVE] },
})

// ------------------------------------------------------------------ 5 · ten swings instead of one
type Ten = { seed: number; k: '1' | '10'; one: number; ten: number; T: string; why: string }
const LONG = 1
const PRESS = 0.075
const swings = (s: { seed: number }, k: number, n: number) => Array.from({ length: n }, (_, i) => shown(k * period(LONG, 8) + PRESS * error(s.seed + k, i), 2))
/** the pictures run so much faster than the clock in them */
const QUICK = 4

function TenScene({ s, set, solved }: SceneProps<Ten>) {
  const k = Number(s.k)
  const count = s.k === '1' ? s.one : s.ten
  const next = swings(s, k, count + 1)[count]
  const T = period(LONG, 8)
  const run = useRun({ end: next / QUICK, onEnd: () => set(s.k === '1' ? { one: s.one + 1 } : { ten: s.ten + 1 }) })
  const going = run.playing
  const t = going ? run.t * QUICK : 0
  const last = count ? swings(s, k, count)[count - 1] : 0
  const ones = swings(s, 1, s.one)
  const tens = swings(s, 10, s.ten).map((x) => x / 10)
  return (
    <>
      <Stage height={250} label={`Heiluri, jonka lanka on yhden metrin pituinen. Mitataan ${k === 1 ? 'yksi heilahdus' : 'kymmenen heilahdusta'}. Kello näyttää ${S(last, 2)}.`}>
        {(w) => (
          <>
            <Swing x={w * 0.32} y={24} l={LONG} deg={angleAt(LONG, 13, t)} m={0.1} px={176} amp={13} />
            <Watch x={w * 0.72} y={96} r={48} t={going ? t : last} digits={2} stopped={!going && count > 0} />
            <text className="sim-small strong" x={w * 0.72} y={200} textAnchor="middle">
              {going ? `heilahdus ${Math.min(k, Math.floor(t / T) + 1)} / ${k}` : k === 1 ? '1 heilahdus' : '10 heilahdusta'}
            </text>
          </>
        )}
      </Stage>
      <div className="sim-row spread">
        <Toggle label="Heilahduksia" value={s.k} options={[['1', '1 heilahdus'], ['10', '10 heilahdusta']]} onPick={(x) => set({ k: x })} disabled={going} />
        <button type="button" className="btn small" disabled={going || solved || count >= FIVE} onClick={run.restart}>
          Mittaa aika
        </button>
      </div>
      <Results
        rows={[
          { name: 'Yksi heilahdus', list: ones },
          { name: 'Kymmenen heilahdusta, aika : 10', list: solved || num10(s) ? tens : [], other: true },
        ]}
        min={1.8}
        max={2.2}
        sym="T"
        unit="s"
        digits={3}
        label="Jaksonajat lukusuoralla."
      />
      {count > 0 && (
        <p className="sim-list-of small">
          {swings(s, k, count).map((x, i) => (
            <span key={i}>{S(x, 2)}</span>
          ))}
        </p>
      )}
      <p className="muted small">Kuva kulkee {QUICK} kertaa nopeammin kuin oikea heiluri.</p>
    </>
  )
}
/** has the student divided by ten? */
const lastTen = (s: Ten) => (s.ten ? swings(s, 10, s.ten)[s.ten - 1] : NaN)
const num10 = (s: Ten) => near(Number(s.T.replace(',', '.').replace(/[^\d.]/g, '')), lastTen(s) / 10, 0.006)

const ten = step<Ten>({
  text: 'Heiluri heilahtaa edestakaisin. Yhden heilahduksen aika on [[jaksonaika]] $T$. Painat sekuntikelloa kädellä, joten jokaisessa mittauksessa on satunnainen virhe.',
  start: { seed: 3, k: '1', one: 0, ten: 0, T: '', why: '' },
  tasks: [
    { text: 'Mittaa yhden heilahduksen aika ainakin kolme kertaa.', done: (s) => s.one >= 3 },
    { text: 'Mittaa sitten kymmenen heilahduksen aika ainakin kolme kertaa.', done: (s) => s.ten >= 3 },
    { text: 'Laske viimeisestä mittauksesta, kuinka pitkä yksi heilahdus on.', key: 'T', unit: 's' },
    {
      text: 'Miksi kymmenen heilahdusta antaa tarkemman tuloksen?',
      key: 'why',
      options: [
        ['none', 'Painamisen virhe katoaa kokonaan.'],
        ['share', 'Painamisen virhe jakautuu kymmenelle heilahdukselle.'],
        ['slow', 'Heiluri hidastuu, joten sitä on helpompi mitata.'],
      ],
    },
  ],
  Scene: TenScene,
  hint: 'Kello käynnistetään ja pysäytetään vain kerran, vaikka heilahduksia on kymmenen. Jaa koko aika kymmenellä.',
  check: (s) => {
    if (s.one < 3) return { ok: false, say: 'Mittaa ensin yksi heilahdus ainakin kolme kertaa.' }
    if (s.ten < 3) return { ok: false, say: 'Valitse 10 heilahdusta ja mittaa niiden aika ainakin kolme kertaa.' }
    const last = lastTen(s)
    return (
      first(
        wrongNumber(s.T, last / 10, 0.0051, {
          at: 'T',
          unit: 's',
          empty: `Viimeinen aika kymmenelle heilahdukselle on ${S(last, 2)}. Kuinka pitkä on yksi?`,
          far: `Kymmenen heilahdusta kesti ${S(last, 2)}. Jaa aika heilahdusten määrällä.`,
          usual: [[last, 'Tämä on kymmenen heilahduksen aika. Kuinka pitkä on yksi?', 0.1]],
        }),
        wrongChoice(s.why, 'share', { at: 'why', empty: 'Katso pisteitä: kumpi rivi on kapeampi? Mistä se johtuu?', wrong: { none: 'Vertaa kymmenen heilahduksen aikoja: ovatko ne täsmälleen samat?', slow: 'Heilahduksen aika ei muutu mittauksen aikana. Mieti, kuinka monta kertaa painat kelloa.' } }),
      ) ?? { ok: true, say: `${S(last, 2)} : 10 ≈ ${S(last / 10, 2)}. Pisteet ovat nyt paljon lähempänä toisiaan.` }
    )
  },
  solve: (s) => ({ ...s, k: '10', one: Math.max(3, s.one), ten: Math.max(3, s.ten), T: fi(swings(s, 10, Math.max(3, s.ten))[Math.max(3, s.ten) - 1] / 10, 3), why: 'share' }),
  vary: (n) => ({ seed: [15, 24, 33][(n - 1) % 3] }),
  after: 'Painaminen tuo jokaiseen aikaan noin 0,1 sekunnin virheen. Se on sama, oli heilahduksia yksi tai kymmenen. Kun aika jaetaan kymmenellä, myös virhe jaetaan kymmenellä: jäljelle jää noin 0,01 s.\n\nSama keino auttaa aina, kun mittaat jotakin pientä. Yhden paperin paksuutta on vaikea mitata, mutta sadan paperin pinon voi mitata viivaimella.',
  limits: { seed: [1, 99], one: [0, FIVE], ten: [0, FIVE] },
})

// ------------------------------------------------------------------ 6 · an experiment of one's own
type Try = { m: number; l: number; deg: number; t: number }
type Own = { m: number; l: number; deg: number; rows: Try[]; mass: string; long: string }
const measured = (s: { m: number; l: number; deg: number; rows: Try[] }): Try => ({ m: s.m, l: s.l, deg: s.deg, t: shown(10 * period(s.l, s.deg) + PRESS * error(77, s.rows.length), 1) })
/** The largest number of measurements in which only `key` differs. */
export function series(rows: Try[], key: 'm' | 'l'): number {
  const rest = (['m', 'l', 'deg'] as const).filter((k) => k !== key)
  return Math.max(0, ...rows.map((r) => new Set(rows.filter((x) => rest.every((k) => near(x[k], r[k], 1e-6))).map((x) => x[key])).size))
}
const ROWS = 10

function Rig<T extends { m: number; l: number; deg: number; rows: Try[] }>({ s, set, solved }: SceneProps<T>) {
  const now = measured(s)
  const run = useRun({ end: now.t / QUICK / 2, onEnd: () => set({ rows: [...s.rows, now].slice(-ROWS) } as Partial<T>) })
  const going = run.playing
  const t = going ? run.t * QUICK * 2 : 0
  const last = s.rows[s.rows.length - 1]
  const [move, go] = [(key: 'm' | 'l' | 'deg') => ({ onLive: (x: number) => set({ [key]: x } as Partial<T>, true), onDone: (x: number) => set({ [key]: x } as Partial<T>) }), calm()]
  return (
    <>
      <Stage height={262} label={`Heiluri. Painon massa on ${fi(s.m)} grammaa, langan pituus ${fi(s.l, 2)} metriä ja kulma alussa ${fi(s.deg)} astetta.`}>
        {(w) => (
          <>
            <Swing x={w * 0.36} y={22} l={s.l} deg={going ? angleAt(s.l, s.deg, t) : s.deg} m={s.m / 1000} px={172} amp={s.deg} />
            <Watch x={w * 0.78} y={88} r={44} t={going ? t : (last?.t ?? 0)} digits={1} stopped={!going && !!last} />
            <text className="sim-small strong" x={w * 0.78} y={186} textAnchor="middle">
              10 heilahdusta
            </text>
          </>
        )}
      </Stage>
      <div className="sim-sliders">
        <Slider label="Painon massa" sym="m" unit="g" value={s.m} min={50} max={400} step={50} disabled={going || solved} {...move('m')} />
        <Slider label="Langan pituus" sym="l" unit="m" value={s.l} min={0.2} max={1.2} step={0.1} digits={1} disabled={going || solved} {...move('l')} />
        <Slider label="Kulma alussa" unit="°" value={s.deg} min={5} max={60} step={5} disabled={going || solved} {...move('deg')} />
      </div>
      <div className="sim-row">
        <button type="button" className="btn small" disabled={going || solved} onClick={run.restart}>
          Mittaa 10 heilahdusta
        </button>
        {!go && <span className="muted small">Kuva on nopeutettu.</span>}
      </div>
      <Table
        name="Heilurin mittaukset"
        cols={[
          { sym: 'm', unit: 'g', digits: 0 },
          { sym: 'l', unit: 'm', digits: 1 },
          { sym: 'kulma', unit: '°', digits: 0 },
          { sym: '10T', unit: 's', digits: 1 },
          { sym: 'T', unit: 's', digits: 2 },
        ]}
        rows={s.rows.map((r) => [r.m, r.l, r.deg, r.t, r.t / 10])}
        onClear={solved || going ? undefined : () => set({ rows: [] as Try[] } as Partial<T>)}
      />
    </>
  )
}
const own = step<Own>({
  text: 'Suunnittele koe itse. Kysymys on: mikä vaikuttaa heilurin jaksonaikaan? Asia, jota muutat, on [[muuttuja]]. Muut asiat pidetään samoina: ne ovat [[vakio|vakioita]].',
  start: { m: 100, l: 0.6, deg: 10, rows: [], mass: '', long: '' },
  tasks: [
    { text: 'Mittaa jaksonaika ainakin kolmella eri massalla. Muuta vain massaa.', done: (s) => series(s.rows, 'm') >= 3 },
    {
      text: 'Vaikuttaako massa jaksonaikaan?',
      key: 'mass',
      options: [
        ['yes', 'Kyllä, raskas heiluri heilahtaa hitaammin.'],
        ['no', 'Ei, erot ovat vain mittausvirhettä.'],
      ],
    },
    { text: 'Mittaa jaksonaika ainakin kolmella eri pituudella. Muuta vain pituutta.', done: (s) => series(s.rows, 'l') >= 3 },
    {
      text: 'Mitä jaksonajalle tapahtuu, kun lanka on pidempi?',
      key: 'long',
      options: [
        ['more', 'Se kasvaa.'],
        ['same', 'Se pysyy samana.'],
        ['less', 'Se pienenee.'],
      ],
    },
  ],
  Scene: Rig,
  hint: 'Vertaa vain sellaisia rivejä, joissa yksi suure on eri ja kaikki muut samat. Yhden mittauksen epävarmuus on noin 0,1 s.',
  check: (s) => {
    const [a, b] = [series(s.rows, 'm'), series(s.rows, 'l')]
    const mixed = 'Muutit samalla jotakin muutakin. Silloin et tiedä, mikä vaikutti. Pidä muut suureet samoina.'
    if (a < 3) {
      if (!s.rows.length) return { ok: false, say: 'Taulukko on vielä tyhjä. Valitse massa ja mittaa.' }
      return { ok: false, say: new Set(s.rows.map((r) => r.m)).size >= 3 ? mixed : 'Mittaa vielä muilla massoilla. Pidä pituus ja kulma samoina.' }
    }
    const v = wrongChoice(s.mass, 'no', { at: 'mass', empty: 'Vertaa rivejä, joissa vain massa on eri. Kuinka suuria erot ovat?', wrong: { yes: 'Katso eroja: ovatko ne suurempia kuin 0,1 s? Kasvaako aika joka kerta, kun massa kasvaa?' } })
    if (v) return v
    if (b < 3) return { ok: false, say: new Set(s.rows.map((r) => r.l)).size >= 3 ? mixed : 'Massa on selvä. Mittaa nyt ainakin kolme eri pituutta. Pidä massa ja kulma samoina.' }
    return wrongChoice(s.long, 'more', { at: 'long', empty: 'Vertaa rivejä, joissa vain pituus on eri.', wrong: { same: 'Katso rivejä, joissa vain pituus on eri. Ovatko erot suurempia kuin 0,1 s?', less: 'Vertaa lyhyintä ja pisintä lankaa. Kumman aika on suurempi?' } }) ?? { ok: true, say: 'Massa ei vaikuta, pituus vaikuttaa. Muutit vain yhtä asiaa kerrallaan, joten voit luottaa tulokseen.' }
  },
  solve: (s) => {
    const rows: Try[] = []
    for (const [m, l] of [[100, 0.6], [200, 0.6], [400, 0.6], [100, 0.3], [100, 1.2]]) rows.push(measured({ m, l, deg: 10, rows }))
    return { ...s, m: 100, l: 1.2, deg: 10, rows, mass: 'no', long: 'more' }
  },
  after:
    'Kokeen tärkein sääntö: **muuta vain yhtä asiaa kerrallaan**.\n\nOletus ”raskas heiluri heilahtaa hitaammin” oli testattava arvaus eli [[hypoteesi]]. Mittaukset osoittivat, että se on väärä. Pituus sen sijaan vaikuttaa: kun lanka on neljä kertaa pidempi, jaksonaika kaksinkertaistuu.\n\nMyös iso kulma pidentää jaksonaikaa vähän. Siksi heilurikokeessa kulma pidetään pienenä, alle 10°.',
  limits: { m: [50, 400], l: [0.2, 1.2], deg: [5, 60] },
})

// ------------------------------------------------------------------ the end
const lesson: Lesson = {
  terms: TERMS['fy1-mittaus'],
  steps: { viivain: ruler, toisto: again, numerot: gates, vaaka: scale, kymmenen: ten, koe: own },
  free: {
    text: 'Tutki heiluria vapaasti. Kokeile: kuinka pitkä lanka pitää olla, jotta jaksonaika on tasan 2,0 s? Voit kopioida taulukon ja piirtää kuvaajan taulukkolaskimella.',
    start: { m: 100, l: 0.6, deg: 10, rows: [] as Try[] },
    Scene: Rig,
  },
  remember: [
    'Jokaisessa mittauksessa on epävarmuutta. Kirjoita se tulokseen, esimerkiksi $l=32{,}8\\ \\mathrm{mm}\\pm0{,}5\\ \\mathrm{mm}$.',
    'Satunnainen virhe pienenee, kun mittaat monta kertaa ja lasket keskiarvon.',
    'Systemaattinen virhe on aina samaan suuntaan. Etsi sen syy.',
    'Kerto- ja jakolaskussa vastaukseen tulee yhtä monta merkitsevää numeroa kuin epätarkimmassa lähtöarvossa.',
    'Muuta kokeessa vain yhtä asiaa kerrallaan.',
  ],
  limits: 'Mittausvirheet on arvottu etukäteen, joten sama koe antaa aina samat tulokset. Oikea heiluri myös pysähtyy vähitellen, koska ilma jarruttaa sitä.',
}
export default lesson
