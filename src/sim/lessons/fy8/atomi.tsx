import { fi, tex } from '../../format'
import { amplify, box, drop, DYE, glows, hydrogen, inside, LAMPS, meets, pumped, type Orbital } from '../../physics/atom'
import { HC, photon } from '../../physics/photon'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { BoxView, CloudView, GlowView, LaserView, LevelsView, LinesView } from '../../scenes/atom'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** A run that is shown as seconds of the clip */
const clip = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate * k, setRate: (r: number) => run.setRate(r / k) })

// ------------------------------------------------------------------ 1 · where the electron is
type Cloud = { state: string; n: number; R: number; guess: string; R1: number; pea: string; grown: string; seen: boolean; core: number; mm: number }
const MANY = 1000
const ninety = (s: Pick<Cloud, 'state' | 'n' | 'R'>) => inside(s.state as Orbital, s.n, s.R)
/** m: the atom when its nucleus is a ball of `mm` */
const scaled = (s: Cloud, R = s.R1) => ((2 * R * 1e-9) / (s.core * 1e-15)) * (s.mm / 1000)
function CloudScene({ s, set, solved }: SceneProps<Cloud>) {
  const more = (k: number) => set({ n: Math.min(MANY, s.n + k), seen: s.seen || (s.state === 's2' && s.n + k >= MANY) })
  const share = ninety(s)
  const ready = s.n >= MANY
  return (
    <>
      <CloudView state={s.state as Orbital} n={s.n} R={ready ? s.R : undefined} label={`Atomi: ydin keskellä ja ${s.n} mitattua elektronin paikkaa.${ready ? ' Pisteet muodostavat pilven, joka on tihein ytimen lähellä.' : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Elektronin tila"
          value={s.state}
          options={[
            ['s1', 'taso 1'],
            ['s2', 'taso 2'],
          ]}
          disabled={!s.R1 || solved}
          onPick={(state) => set({ state, n: 0 })}
        />
        <span className="sim-row">
          <button type="button" className="btn small" disabled={!s.guess || ready} onClick={() => more(1)}>
            Mittaa kerran
          </button>
          <button type="button" className="btn small" disabled={!s.guess || ready} onClick={() => more(MANY)}>
            Mittaa {MANY} kertaa
          </button>
        </span>
      </div>
      <Slider label="Ympyrän säde" sym="r" unit="nm" value={s.R} min={0.02} max={0.6} step={0.005} digits={3} disabled={!ready || solved} onLive={(R) => set({ R }, true)} onDone={(R) => set({ R, R1: s.state === 's1' && Math.abs(inside('s1', s.n, R) - 0.9) < 0.021 ? R : s.R1 })} />
      <Readings
        items={[
          { label: 'Mittauksia', value: fi(s.n) },
          { label: 'Ympyrän sisällä', value: ready ? `${fi(100 * share, 0)} %` : '–', tone: 'v' },
          { label: 'Tason 1 säde', value: s.R1 ? `${fi(s.R1, 3)} nm` : '–' },
        ]}
      />
      <Fixed items={['vetyatomi: yksi elektroni', `ytimen halkaisija ${fi(s.core, 1)} · 10⁻¹⁵ m`, `herneen halkaisija ${fi(s.mm)} mm`]} />
    </>
  )
}
const cloud = step<Cloud>({
  text: 'Atomin keskellä on ydin. Mistä elektroni löytyy? Mittaus antaa joka kerta yhden pisteen. Sitten atomi palautetaan samaan tilaan ja mitataan uudelleen.',
  start: { state: 's1', n: 0, R: 0.3, guess: '', R1: 0, pea: '', grown: '', seen: false, core: 1.7, mm: 5 },
  tasks: [
    {
      text: 'Ennusta: paikka mitataan tuhat kertaa. Mitä pisteistä tulee?',
      key: 'guess',
      options: [
        ['ring', 'ympyrän muotoinen rata'],
        ['cloud', 'pilvi, joka on tihein ytimen lähellä'],
        ['one', 'aina sama piste'],
      ],
      lock: (s) => s.n > 0,
    },
    { text: 'Mittaa ensin muutaman kerran ja sitten tuhat kertaa.', done: (s) => s.n >= MANY || s.R1 > 0 },
    { text: 'Atomilla ei ole terävää reunaa. Sovitaan näin: reunan sisällä on 90 % pisteistä. Säädä ympyrä.', done: (s) => s.R1 > 0 },
    { text: 'Kuvittele, että ydin on herne. Kuinka suuri atomi silloin olisi? Laske halkaisija.', key: 'pea', unit: 'm' },
    {
      text: 'Vaihda elektroni tasolle 2 ja mittaa taas tuhat kertaa. Miten pilvi muuttui?',
      key: 'grown',
      options: [
        ['big', 'Se kasvoi.'],
        ['small', 'Se pieneni.'],
        ['same', 'Se pysyi samana.'],
      ],
    },
  ],
  Scene: CloudScene,
  hint: 'Atomin halkaisija on kaksi kertaa ympyrän säde. Laske, kuinka monta kertaa atomi on suurempi kuin ydin. Kerro sillä herneen halkaisija.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.R1) return { ok: false, say: s.state !== 's1' ? 'Palaa tasolle 1 ja säädä ympyrä siellä.' : s.n < MANY ? 'Mittaa elektronin paikka tuhat kertaa.' : `Ympyrän sisällä on nyt ${fi(100 * ninety(s), 0)} % pisteistä. Säädä sädettä, kunnes luku on 90 %.` }
    const D = scaled(s)
    return (
      first(
        wrongNumber(s.pea, D, D * 0.05, {
          at: 'pea',
          unit: 'm',
          empty: 'Kuinka monta kertaa atomi on suurempi kuin ydin?',
          far: `Atomin halkaisija on ${fi(2 * s.R1, 2)} · 10⁻⁹ m. Jaa se ytimen halkaisijalla ja kerro herneen halkaisijalla.`,
          usual: [
            [D / 2, 'Käytit sädettä. Kumpi annettiin ytimestä, säde vai halkaisija?', D * 0.03],
            [D * 1000, 'Muunna millimetrit metreiksi.', D * 60],
          ],
        }),
        !s.seen && { ok: false, say: 'Vaihda elektroni tasolle 2 ja mittaa sielläkin tuhat kertaa.' },
        wrongChoice(s.grown, 'big', { at: 'grown', empty: 'Vertaa tasojen 1 ja 2 pilviä.', wrong: { small: 'Montako prosenttia pisteistä on nyt vanhan ympyrän sisällä?', same: 'Montako prosenttia pisteistä on nyt vanhan ympyrän sisällä?' } }),
      ) ?? { ok: true, say: `Atomi on noin ${fi(Math.round((2 * s.R1 * 1e-9) / (s.core * 1e-15) / 1e4) * 1e4)} kertaa suurempi kuin ydin. Ylemmällä tasolla pilvi on suurempi.${s.guess === 'cloud' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, state: 's1', n: MANY, R: 0.12, guess: s.guess || 'cloud', R1: 0.12, pea: fi(Math.round(scaled(s, 0.12) / 10) * 10).replace(/\s/g, ''), grown: 'big', seen: true }),
  vary: (n) => [{ mm: 6 }, { mm: 4 }, { mm: 7 }][(n - 1) % 3],
  after:
    'Elektronilla **ei ole rataa**. Fysiikka kertoo vain, missä elektroni on todennäköisesti. Pisteet ovat tiheässä siellä, missä todennäköisyys on suuri.\n\nAtomin koko on noin $10^{-10}$ m ja ytimen noin $10^{-15}$ m. Atomi on siis lähes tyhjä.\n\nYksi mittaus ei kerro pilven muotoa. Tarvitaan monta mittausta samasta tilasta.',
  limits: { n: [0, MANY], R: [0.02, 0.6], R1: [0, 0.2], core: [1, 3], mm: [2, 12] },
})

// ------------------------------------------------------------------ 2 · where the lines come from
type Lines = { from: number; to: number; found: string[]; guess: string; end: string; a: number; b: number; E: string; lam: string }
const VISIBLE = ['3-2', '4-2', '5-2']
const waveOf = (a: number, b: number) => HC / drop(a, b)
const lineList = (found: string[]) =>
  found.flatMap((f): [number, number][] => {
    const [a, b] = f.split('-').map(Number)
    return a > b ? [[waveOf(a, b), 1]] : []
  })
function LinesScene({ s, set, solved }: SceneProps<Lines>) {
  const run = useRun({ end: 1, rate: 0.55, onEnd: () => set({ found: s.found.includes(`${s.from}-${s.to}`) ? s.found : [...s.found, `${s.from}-${s.to}`] }) })
  const nm = waveOf(s.from, s.to)
  const pick = (patch: Partial<Lines>) => {
    run.seek(0)
    set(patch)
  }
  const unseen = s.found.filter((f) => !VISIBLE.includes(f))
  return (
    <>
      <LevelsView at={s.from} drop={{ from: s.from, to: s.to, nm }} t={run.t} label={`Vedyn energiatasot. Elektroni putoaa tasolta ${s.from} tasolle ${s.to}, ja atomi lähettää fotonin.`} />
      <LinesView lines={lineList(s.found)} label={`Näkyvä spektri. Löydettyjä viivoja on ${s.found.filter((f) => VISIBLE.includes(f)).length}.`} />
      <RunBar run={clip(run, 1 / 0.55)} digits={1} scale={1 / 0.55} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle label="Elektroni on tasolla" value={String(s.from)} options={['2', '3', '4', '5'].map((n) => [n, `n = ${n}`])} disabled={!s.guess || solved} onPick={(k) => pick({ from: Number(k), to: Math.min(s.to, Number(k) - 1) })} />
        <Toggle label="Elektroni putoaa tasolle" value={String(s.to)} options={['1', '2', '3', '4'].filter((n) => Number(n) < s.from).map((n) => [n, `→ ${n}`])} disabled={!s.guess || solved} onPick={(k) => pick({ to: Number(k) })} />
      </div>
      {unseen.length > 0 && (
        <p className="sim-list-of">
          <span className="muted small">Silmä ei näe:</span>
          {unseen.map((f) => (
            <span key={f}>{`${f.replace('-', ' → ')} ${waveOf(Number(f[0]), Number(f[2])) < 390 ? 'UV' : 'infrapuna'}`}</span>
          ))}
        </p>
      )}
      <Fixed items={['vety', `tasot ${s.a} ja ${s.b}: ${fi(hydrogen(s.a), 2)} eV ja ${fi(hydrogen(s.b), 2)} eV`, 'hc = 1240 eV·nm']} />
    </>
  )
}
const lines = step<Lines>({
  text: 'Atomissa elektronin energia voi saada vain tiettyjä arvoja. Ne ovat [[energiataso|energiatasoja]]. Alin on [[perustila]], muut ovat [[viritystila|viritystiloja]]. Kun elektroni putoaa alemmalle tasolle, atomi lähettää yhden fotonin. Tämä on [[emissio]].',
  start: { from: 3, to: 1, found: [], guess: '', end: '', a: 5, b: 2, E: '', lam: '' },
  tasks: [
    {
      text: 'Ennusta: vetykaasu hehkuu lampussa. Valo hajotetaan väreiksi. Mitä näet?',
      key: 'guess',
      options: [
        ['all', 'kaikki värit'],
        ['some', 'muutaman kapean viivan'],
        ['grey', 'tasaisen harmaan'],
      ],
      lock: (s) => s.found.length > 0,
    },
    { text: 'Pudota elektroni eri tavoilla. Etsi kolme siirtymää, joista tulee näkyvää valoa.', done: (s) => VISIBLE.every((v) => s.found.includes(v)) },
    {
      text: 'Mille tasolle elektroni putosi aina, kun valo näkyi?',
      key: 'end',
      options: [
        ['1', 'tasolle 1'],
        ['2', 'tasolle 2'],
        ['3', 'tasolle 3'],
      ],
    },
    { text: 'Katso kaksi tasoa kuvan alta. Laske fotonin energia, kun elektroni putoaa niiden välillä.', key: 'E', unit: 'eV' },
    { text: 'Laske tämän valon aallonpituus.', key: 'lam', unit: 'nm' },
  ],
  Scene: LinesScene,
  hint: 'Fotonin energia on tasojen ero: ylempi miinus alempi. Muista miinusmerkit. Sitten λ = 1240 eV·nm : E.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    const got = VISIBLE.filter((v) => s.found.includes(v)).length
    if (got < 3) return { ok: false, say: `Näkyviä viivoja on ${got}. Kokeile vielä muita lähtötasoja ja maaleja.` }
    const E = drop(s.a, s.b)
    const lam = HC / E
    return (
      first(
        wrongChoice(s.end, '2', { at: 'end', empty: 'Katso, mitkä siirtymät antoivat viivan.', wrong: { 1: 'Tasolle 1 pudotaan pitkästi. Näkikö silmä sen valon?', 3: 'Tasolle 3 on lyhyt matka. Näkikö silmä sen valon?' } }),
        wrongNumber(s.E, E, 0.015, { at: 'E', unit: 'eV', empty: 'Vähennä alemman tason energia ylemmän tason energiasta.', far: `Laske ${fi(hydrogen(s.a), 2)} − (${fi(hydrogen(s.b), 2)}).`, usual: [[-hydrogen(s.a) - hydrogen(s.b), 'Kysytään tasojen eroa. Mitä miinusmerkit tekevät?', 0.02], [-hydrogen(s.b), 'Tämä on yhden tason energia. Kysytään kahden tason eroa.', 0.02]] }),
        wrongNumber(s.lam, lam, lam * 0.01, { at: 'lam', unit: 'nm', empty: 'Laske λ = hc : E.', far: `Laske 1240 eV·nm : ${fi(E, 2)} eV.`, usual: [[HC * E, 'Jaa energialla, älä kerro.', 60], [HC / -hydrogen(s.b), 'Käytä tasojen eroa, älä yhtä tasoa.', 2]] }),
      ) ?? { ok: true, say: `Fotonin energia on ${fi(E, 2)} eV ja aallonpituus ${fi(lam)} nm. ${lam < 390 ? 'Se on ultraviolettia.' : lam > 750 ? 'Se on infrapunaa.' : 'Se näkyy spektrissä yhtenä viivana.'}${s.guess === 'some' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, from: 5, to: 2, guess: s.guess || 'some', found: [...VISIBLE, '2-1'], end: '2', E: fi(drop(s.a, s.b), 2), lam: fi(HC / drop(s.a, s.b)) }),
  vary: (n) => [{ a: 5, b: 3 }, { a: 4, b: 3 }, { a: 5, b: 4 }][(n - 1) % 3],
  after: (s) =>
    `$$hf=E_\\text{ylä}-E_\\text{ala}$$\n\n$$E=${tex(hydrogen(s.a), 2)}-(${tex(hydrogen(s.b), 2)})=${tex(drop(s.a, s.b), 2)}\\ \\mathrm{eV}$$\n\n$$\\lambda=\\frac{hc}{E}=\\frac{1240\\ \\mathrm{eV\\cdot nm}}{${tex(drop(s.a, s.b), 2)}\\ \\mathrm{eV}}\\approx${tex(HC / drop(s.a, s.b))}\\ \\mathrm{nm}$$\n\nMiinusmerkki kertoo, että elektroni on kiinni atomissa. Nollassa se on vapaa.\n\nJokaisella alkuaineella on omat tasonsa ja siksi omat viivansa. Viivat ovat kuin sormenjälki. Kuuma kiinteä aine, kuten lampun lanka, lähettää sen sijaan kaikkia värejä.`,
  limits: { from: [2, 5], to: [1, 4], a: [3, 5], b: [1, 4] },
})

// ------------------------------------------------------------------ 3 · a photon has to fit
type Take = { E: number; Ea: number; Ex: number; sent: string[]; guess: string; four: string; hit4: boolean; Ek: string; dark: string }
const need4 = drop(4, 1)
function TakeScene({ s, set, solved }: SceneProps<Take>) {
  const does = meets(s.E)
  const run = useRun({ end: 1, rate: 0.45, onEnd: () => set({ sent: [...new Set([...s.sent, s.E.toFixed(2)])].slice(-12), hit4: s.hit4 || does === 4 }) })
  const known = !!s.guess
  return (
    <>
      <LevelsView at={1} hit={{ E: s.E, does }} t={run.t} label={`Vetyatomi on perustilassa. Siihen tulee fotoni, jonka energia on ${fi(s.E, 2)} elektronivolttia.${run.t < 1 ? '' : does === 'through' ? ' Fotoni meni läpi.' : does === 'free' ? ' Elektroni irtosi.' : ` Elektroni nousi tasolle ${does}.`}`} />
      <RunBar run={clip(run, 1 / 0.45)} digits={1} scale={1 / 0.45} step={0.02} disabled={!known} />
      <Slider
        label="Fotonin energia"
        sym="E"
        unit="eV"
        value={s.E}
        min={9.5}
        max={15.5}
        step={0.01}
        nudge={0.05}
        digits={2}
        disabled={!known || solved}
        onLive={(E) => {
          run.seek(0)
          set({ E }, true)
        }}
        onDone={(E) => {
          run.seek(0)
          set({ E })
        }}
      />
      <Readings items={[{ label: 'Mitä tapahtui', value: run.t < 1 ? '–' : does === 'through' ? 'fotoni meni läpi' : does === 'free' ? 'elektroni irtosi' : `elektroni nousi tasolle ${does}`, tone: does === 'through' ? undefined : 'v' }]} />
      <Fixed items={['vety on perustilassa', `ensimmäinen fotoni ${fi(s.Ea, 2)} eV`, `viimeinen fotoni ${fi(s.Ex, 1)} eV`]} />
      {solved && (
        <>
          <LinesView name="Vetylamppu" lines={LAMPS.vety} label="Vetylampun spektri: neljä kirkasta viivaa mustalla pohjalla." />
          <LinesView name="Tähden valo on kulkenut vetykaasun läpi" dark lines={LAMPS.vety} label="Tähden spektri: kaikki värit, mutta neljä tummaa viivaa samoissa kohdissa." />
        </>
      )}
    </>
  )
}
const take = step<Take>({
  text: 'Atomi voi myös ottaa fotonin. Silloin elektroni nousee ylemmälle tasolle. Tämä on [[absorptio]]. Yksi fotoni annetaan aina kokonaan tai ei ollenkaan. Kun energiaa on vähintään [[ionisaatioenergia|ionisaatioenergian]] verran, elektroni irtoaa.',
  start: { E: 12.5, Ea: 12.5, Ex: 14.8, sent: [], guess: '', four: '', hit4: false, Ek: '', dark: '' },
  tasks: [
    {
      text: 'Tasolle 3 tarvitaan 12,09 eV. Ennusta: ensimmäisellä fotonilla on energiaa vähän enemmän (luku on kuvan alla). Mitä tapahtuu?',
      key: 'guess',
      options: [
        ['up', 'Elektroni nousee tasolle 3, ja loppu energia jää yli.'],
        ['through', 'Fotoni menee atomin läpi.'],
        ['free', 'Elektroni irtoaa atomista.'],
      ],
      lock: (s) => s.sent.length > 0,
    },
    { text: 'Lähetä ensimmäinen fotoni.', done: (s) => s.sent.includes(s.Ea.toFixed(2)) },
    { text: 'Laske, millä energialla elektroni nousee tasolle 4.', key: 'four', unit: 'eV' },
    { text: 'Kokeile laskemaasi energiaa.', done: (s) => s.hit4 },
    { text: 'Viimeinen fotoni irrottaa elektronin. Kuinka suuri liike-energia elektronille jää?', key: 'Ek', unit: 'eV' },
    {
      text: 'Valkoinen valo kulkee vetykaasun läpi. Missä spektrin tummat viivat ovat?',
      key: 'dark',
      options: [
        ['same', 'samoissa kohdissa kuin vetylampun kirkkaat viivat'],
        ['between', 'vetylampun viivojen välissä'],
        ['none', 'Tummia viivoja ei tule.'],
      ],
    },
  ],
  Scene: TakeScene,
  hint: 'Fotonin energian pitää olla tasan kahden tason ero. Irrottaminen vie 13,60 eV. Loput on elektronin liike-energiaa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.sent.includes(s.Ea.toFixed(2))) return { ok: false, say: `Säädä energiaksi ${fi(s.Ea, 2)} eV ja lähetä fotoni: paina toistoa.` }
    const Ek = s.Ex + hydrogen(1)
    return (
      first(
        wrongNumber(s.four, need4, 0.015, { at: 'four', unit: 'eV', empty: 'Katso tasojen 1 ja 4 energiat kuvasta.', far: 'Laske −0,85 eV − (−13,60 eV).', usual: [[14.45, 'Kysytään tasojen eroa. Mitä miinusmerkit tekevät?', 0.03], [0.85, 'Tämä on tason 4 energia. Lähtö on tasolta 1.', 0.02], [drop(4, 2), 'Atomi on perustilassa. Miltä tasolta elektroni lähtee?', 0.02]] }),
        !s.hit4 && { ok: false, say: 'Säädä fotonin energiaksi laskemasi arvo ja lähetä fotoni.' },
        wrongNumber(s.Ek, Ek, 0.03, { at: 'Ek', unit: 'eV', empty: 'Kuinka paljon energiaa kuluu irrottamiseen?', far: `Laske ${fi(s.Ex, 1)} eV − 13,60 eV.`, usual: [[s.Ex, 'Osa energiasta kuluu irrottamiseen.', 0.05], [s.Ex + 13.6, 'Irrottaminen vie energiaa. Lisäätkö vai vähennätkö?', 0.1]] }),
        wrongChoice(s.dark, 'same', { at: 'dark', empty: 'Mitkä fotonit vety ottaa valosta?', wrong: { between: 'Vety ottaa vain fotonit, jotka sopivat sen tasoihin. Mitkä aallonpituudet ne ovat?', none: 'Mitä tapahtuu niille fotoneille, jotka sopivat vedyn tasoihin?' } }),
      ) ?? { ok: true, say: `Fotonin energian pitää sopia täsmälleen. Tasolle 4 tarvitaan 12,75 eV. Viimeisestä fotonista elektronille jäi ${fi(Ek, 1)} eV.${s.guess === 'through' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, E: need4, guess: s.guess || 'through', sent: [s.Ea.toFixed(2), need4.toFixed(2)], four: fi(need4, 2), hit4: true, Ek: fi(s.Ex + hydrogen(1), 1), dark: 'same' }),
  vary: (n) => [{ E: 12.4, Ea: 12.4, Ex: 14.2 }, { E: 12.3, Ea: 12.3, Ex: 15.1 }, { E: 12.6, Ea: 12.6, Ex: 14.4 }][(n - 1) % 3],
  after: (s) =>
    `$$hf=E_\\text{ylä}-E_\\text{ala}$$\n\n- **Liian pieni tai liian suuri** energia ei kelpaa: fotoni menee läpi.\n- Jos energiaa on yli $13{,}60$ eV, elektroni irtoaa. Vapaalla elektronilla voi olla mikä tahansa liike-energia:\n\n$$E_k=${tex(s.Ex, 1)}\\ \\mathrm{eV}-13{,}60\\ \\mathrm{eV}=${tex(s.Ex + hydrogen(1), 1)}\\ \\mathrm{eV}$$\n\nKun kaasu ottaa valosta omat fotoninsa, spektriin jää tummia viivoja. Näin tiedämme, mitä aineita tähdissä on.\n\nTörmäävä elektroni on erilainen kuin fotoni: se voi antaa atomille **osan** energiastaan.`,
  limits: { E: [9.5, 15.5], Ea: [12.2, 12.65], Ex: [13.8, 15.5] },
})

// ------------------------------------------------------------------ 4 · why a vest glows
type Glow = { nm: number; seen: string[]; guess: string; uv: number; heat: string; way: string }
const LIGHT: { [k: string]: [number, string] } = { uv: [385, 'UV'], blue: [450, 'sininen'], red: [650, 'punainen'] }
function GlowScene({ s, set, solved }: SceneProps<Glow>) {
  const key = s.nm > 600 ? 'red' : s.nm > 420 ? 'blue' : 'uv'
  const on = glows(photon(s.nm))
  const run = useRun({ end: 1, rate: 0.28, onEnd: () => set({ seen: s.seen.includes(key) ? s.seen : [...s.seen, key] }) })
  return (
    <>
      <GlowView nm={s.nm} t={run.t} glows={on} label={`Huomioliivi ja lamppu, jonka aallonpituus on ${fi(s.nm)} nanometriä. ${run.t > 0.6 ? (on ? 'Liivi hohtaa vihreänkeltaisena.' : 'Liivi ei hohda.') : ''}`} />
      <RunBar run={clip(run, 1 / 0.28)} digits={1} scale={1 / 0.28} step={0.02} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Lampun valo"
          value={key}
          options={[
            ['uv', 'UV'],
            ['blue', 'sininen'],
            ['red', 'punainen'],
          ]}
          disabled={!s.guess || solved}
          onPick={(k) => {
            run.seek(0)
            set({ nm: k === 'uv' ? s.uv : LIGHT[k][0] })
          }}
        />
      </div>
      <Readings items={(['uv', 'blue', 'red'] as const).map((k) => ({ label: `${LIGHT[k][1]} valo`, value: s.seen.includes(k) ? (k === 'red' ? 'ei hohda' : 'hohtaa') : '–' }))} />
      <Fixed items={['liivin oma hohto: 555 nm', `UV-lamppu: ${fi(s.uv)} nm`, 'sininen 450 nm', 'punainen 650 nm', 'hc = 1240 eV·nm']} />
    </>
  )
}
const glow = step<Glow>({
  text: 'Huomioliivi näyttää päivällä kirkkaammalta kuin valkoinen paita. Liivin väriaineessa on paljon tasoja lähellä toisiaan. Väriaine ottaa fotonin ja lähettää uuden. Tämä on [[fluoresenssi]]. Liivin oma hohto on aina samaa vihreänkeltaista.',
  start: { nm: 385, seen: [], guess: '', uv: 385, heat: '', way: '' },
  tasks: [
    {
      text: 'Ennusta: mikä valo saa liivin hohtamaan vihreänkeltaisena?',
      key: 'guess',
      options: [
        ['any', 'mikä tahansa valo'],
        ['two', 'UV ja sininen'],
        ['red', 'vain punainen'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Kokeile kaikkia kolmea valoa.', done: (s) => s.seen.length >= 3 },
    { text: 'UV-fotonin energiasta osa muuttuu lämmöksi. Kuinka paljon?', key: 'heat', unit: 'eV' },
    {
      text: 'Millainen fluoresenssissa lähtevä valo on verrattuna tulevaan valoon?',
      key: 'way',
      options: [
        ['long', 'Sen aallonpituus on pidempi.'],
        ['short', 'Sen aallonpituus on lyhyempi.'],
        ['same', 'Sen aallonpituus on sama.'],
      ],
    },
  ],
  Scene: GlowScene,
  hint: 'Laske molempien fotonien energiat kaavalla E = 1240 eV·nm : λ. Mihin erotus jää?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 3) return { ok: false, say: 'Kokeile UV-valoa, sinistä ja punaista. Aja koe joka kerta loppuun.' }
    const heat = photon(s.uv) - DYE.out
    return (
      first(
        wrongNumber(s.heat, heat, 0.03, { at: 'heat', unit: 'eV', empty: 'Laske tulevan ja lähtevän fotonin energia. Vähennä.', far: `Tulevan fotonin energia on 1240 : ${fi(s.uv)} eV ja lähtevän 1240 : 555 eV.`, usual: [[HC / (555 - s.uv), 'Laske ensin molemmat energiat ja vähennä vasta sitten.', 0.2], [DYE.out, 'Tämä on lähtevän fotonin energia.', 0.03], [photon(s.uv), 'Tämä on tulevan fotonin energia.', 0.03]] }),
        wrongChoice(s.way, 'long', { at: 'way', empty: 'Kummalla fotonilla on vähemmän energiaa?', wrong: { short: 'Lyhyempi aallonpituus tarkoittaa enemmän energiaa. Mistä lisäenergia tulisi?', same: 'Osa energiasta muuttui lämmöksi. Onko lähtevän fotonin energia silloin sama?' } }),
      ) ?? { ok: true, say: `Lämmöksi muuttuu ${fi(heat, 2)} eV. Lähtevässä fotonissa on vähemmän energiaa, joten sen aallonpituus on pidempi.${s.guess === 'two' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, nm: s.uv, guess: s.guess || 'two', seen: ['uv', 'blue', 'red'], heat: fi(photon(s.uv) - DYE.out, 2), way: 'long' }),
  vary: (n) => [{ nm: 370, uv: 370 }, { nm: 395, uv: 395 }, { nm: 375, uv: 375 }][(n - 1) % 3],
  after: (s) =>
    `$$\\frac{1240}{${tex(s.uv)}}\\ \\mathrm{eV}-\\frac{1240}{555}\\ \\mathrm{eV}=${tex(photon(s.uv), 2)}\\ \\mathrm{eV}-${tex(DYE.out, 2)}\\ \\mathrm{eV}\\approx${tex(photon(s.uv) - DYE.out, 2)}\\ \\mathrm{eV}$$\n\nElektroni putoaa pienin askelin. Pienet askeleet lämmittävät väriainetta, suuri askel antaa valoa.\n\nPäivänvalossa on UV-säteilyä, jota silmä ei näe. Liivi muuttaa sen näkyväksi valoksi. Siksi se näyttää niin kirkkaalta.\n\nSama ilmiö on setelin salaisessa kuvassa ja valkoisessa ledissä.`,
  limits: { nm: [360, 700], uv: [365, 400] },
})

// ------------------------------------------------------------------ 5 · one photon makes another
type Las = { k: number; ran: number[]; guess: string; ask: number; out: string; tested: boolean; grew: boolean; mirror: string }
const [ATOMS, IN] = [12, 4]
const outOf = (k: number) => amplify(IN, pumped(k, ATOMS))[ATOMS]
function LaserScene({ s, set, solved }: SceneProps<Las>) {
  const atoms = pumped(s.k, ATOMS)
  const counts = amplify(IN, atoms)
  const run = useRun({
    end: 1,
    rate: 0.17,
    onEnd: () => set({ ran: s.ran.includes(s.k) ? s.ran : [...s.ran, s.k], grew: s.grew || outOf(s.k) > IN + 1, tested: s.tested || (s.k === s.ask && !!s.out) }),
  })
  const change = (k: number, live?: boolean) => {
    run.seek(0)
    set({ k }, live)
  }
  const first = s.k === s.ask && !s.out
  const secret = !s.guess || first
  return (
    <>
      <LaserView atoms={atoms} counts={counts} t={run.t} told={!secret} label={`Kaksitoista atomia, joista ${s.k} on ylätilassa. Neljä fotonia tulee vasemmalta. ${run.t >= 1 && !secret ? `Oikealta lähtee ${counts[ATOMS]} fotonia.` : ''}`} />
      <RunBar run={clip(run, 1 / 0.17)} digits={1} scale={1 / 0.17} step={0.01} disabled={secret} />
      <Slider label="Atomeja ylätilassa" value={s.k} min={0} max={ATOMS} disabled={!s.guess || solved} onLive={(k) => change(k, true)} onDone={(k) => change(k)} />
      {first && !!s.guess && <p className="sim-note">Laske tämä määrä ensin. Voit kokeilla sitä, kun olet kirjoittanut vastauksen.</p>}
      <Readings
        items={[
          { label: 'Fotoneja sisään', value: String(IN) },
          { label: 'Fotoneja ulos', value: run.t >= 1 && !secret ? String(counts[ATOMS]) : '?', tone: 'v' },
        ]}
      />
      <Fixed items={['12 atomia', `laske: ${s.ask} atomia ylätilassa`]} />
    </>
  )
}
const laser = step<Las>({
  text: 'Fotoni osuu atomiin. Alatilassa oleva atomi **ottaa** fotonin. Ylätilassa oleva atomi **lähettää** toisen, aivan samanlaisen fotonin: tämä on [[stimuloitu emissio]]. Säädä, montako atomia pumpataan ylätilaan.',
  start: { k: 6, ran: [], guess: '', ask: 10, out: '', tested: false, grew: false, mirror: '' },
  tasks: [
    {
      text: 'Ennusta: puolet atomeista on ylätilassa. Neljä fotonia tulee. Montako lähtee?',
      key: 'guess',
      options: [
        ['more', 'enemmän kuin neljä'],
        ['same', 'neljä'],
        ['less', 'vähemmän kuin neljä'],
      ],
      lock: (s) => s.ran.length > 0,
    },
    { text: 'Aja koe loppuun, kun kuusi atomia on ylätilassa.', done: (s) => s.ran.includes(6) },
    { text: 'Pumppaa atomeja ylätilaan niin, että valo vahvistuu. Aja koe.', done: (s) => s.grew },
    { text: 'Kuvan alla on uusi määrä ylätilan atomeja. Laske ensin, montako fotonia lähtee.', key: 'out', unit: 'fotonia' },
    { text: 'Säädä tämä määrä ja aja koe.', done: (s) => s.tested },
    {
      text: 'Laserissa atomit ovat kahden peilin välissä. Miksi?',
      key: 'mirror',
      options: [
        ['again', 'Valo kulkee atomien läpi monta kertaa ja vahvistuu.'],
        ['colour', 'Peilit valitsevat valon värin.'],
        ['pump', 'Peilit nostavat atomit ylätilaan.'],
      ],
    },
  ],
  Scene: LaserScene,
  hint: 'Jokainen ylätilan atomi lisää yhden fotonin. Jokainen alatilan atomi vie yhden.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran.includes(6)) return { ok: false, say: 'Aja koe loppuun, kun kuusi atomia on ylätilassa.' }
    if (!s.grew) return { ok: false, say: 'Montako atomia pitää olla ylätilassa, jotta fotoneja lähtee enemmän kuin tulee? Kokeile.' }
    const n = outOf(s.ask)
    return (
      first(
        wrongNumber(s.out, n, 0.1, { at: 'out', unit: '', empty: 'Montako fotonia tulee lisää? Montako katoaa?', far: `Ylätilassa on ${s.ask} atomia ja alatilassa ${ATOMS - s.ask}. Aloita neljästä fotonista.`, usual: [[IN + s.ask, 'Loput atomit ovat alatilassa. Mitä ne tekevät fotoneille?', 0.1], [n - IN, 'Muista myös fotonit, jotka tulivat sisään.', 0.1]] }),
        !s.tested && { ok: false, say: `Säädä ${s.ask} atomia ylätilaan ja aja koe loppuun.` },
        wrongChoice(s.mirror, 'again', { at: 'mirror', empty: 'Mitä tapahtuu, kun valo palaa peilistä atomien luo?', wrong: { colour: 'Väri tulee atomien energiatasoista. Mitä peili tekee valolle?', pump: 'Pumppaus vaatii energiaa muualta, esimerkiksi lampusta. Mitä peili tekee valolle?' } }),
      ) ?? { ok: true, say: `Fotoneja lähtee ${n}. Valo vahvistuu vain, kun yli puolet atomeista on ylätilassa.${s.guess === 'same' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, k: s.ask, ran: [6, s.ask], guess: s.guess || 'same', out: String(outOf(s.ask)), tested: true, grew: true, mirror: 'again' }),
  vary: (n) => [{ ask: 11 }, { ask: 9 }, { ask: 8 }][(n - 1) % 3],
  after: (s) =>
    `$$${IN}+${s.ask}-${ATOMS - s.ask}=${outOf(s.ask)}$$\n\nLaser tarvitsee kolme asiaa:\n\n1. **Pumppaus**: energiaa, joka nostaa atomit ylätilaan.\n2. [[käänteismiehitys|Käänteismiehitys]]: enemmän atomeja ylätilassa kuin alatilassa.\n3. **Kaksi peiliä**: valo kulkee edestakaisin ja vahvistuu. Toinen peili päästää osan valosta ulos.\n\nKaikki fotonit ovat samanlaisia. Siksi laserissa on yksi väri, aallot ovat samassa vaiheessa ja säde pysyy kapeana.`,
  limits: { k: [0, ATOMS], ask: [7, ATOMS] },
})

// ------------------------------------------------------------------ 6 · a smaller box, a bluer light
type Box = { L: number; guess: string; blue: boolean; moved: boolean; Lx: number; E1: string; lam: string; use: string }
const lamOf = (L: number) => HC / (box(2, L) - box(1, L))
const colourOf = (nm: number) => (nm < 390 ? 'ultravioletti' : nm < 440 ? 'violetti' : nm < 490 ? 'sininen' : nm < 565 ? 'vihreä' : nm < 595 ? 'keltainen' : nm < 625 ? 'oranssi' : nm < 750 ? 'punainen' : 'infrapuna')
function BoxScene({ s, set, solved }: SceneProps<Box>) {
  const nm = lamOf(s.L)
  return (
    <>
      <BoxView L={s.L} nm={nm} told={solved} label={`Elektroni laatikossa, jonka pituus on ${fi(s.L, 2)} nanometriä. Valo on väriltään ${colourOf(nm)}.`} />
      <Slider label="Laatikon pituus" sym="L" unit="nm" value={s.L} min={0.6} max={0.9} step={0.01} digits={2} disabled={!s.guess || solved} onLive={(L) => set({ L }, true)} onDone={(L) => set({ L, moved: true, blue: s.blue || (lamOf(L) > 440 && lamOf(L) < 490) })} />
      <Readings items={[{ label: 'Valon väri', value: colourOf(nm), tone: 'v' }, { label: 'Aallonpituus', value: solved ? `${fi(nm)} nm` : '?' }]} />
      <Fixed items={[`laske: L = ${fi(s.Lx, 2)} nm`, 'elektronin massa 9,11 · 10⁻³¹ kg', 'h = 6,63 · 10⁻³⁴ J·s', '1 eV = 1,60 · 10⁻¹⁹ J']} />
    </>
  )
}
const size = step<Box>({
  text: 'Suljetaan elektroni hyvin pieneen laatikkoon. Siihen mahtuu vain kokonaisia puoliaaltoja, kuten kitaran kieleen. Siksi energia voi saada vain arvot $E_n=\\frac{n^2h^2}{8mL^2}$. Valo syntyy, kun elektroni putoaa tasolta 2 tasolle 1.',
  start: { L: 0.8, guess: '', blue: false, moved: false, Lx: 0.72, E1: '', lam: '', use: '' },
  tasks: [
    {
      text: 'Nyt valo on punaista. Ennusta: teet laatikosta lyhyemmän. Mitä värille tapahtuu?',
      key: 'guess',
      options: [
        ['blue', 'Se muuttuu kohti sinistä.'],
        ['red', 'Se pysyy punaisena tai muuttuu infrapunaksi.'],
        ['dim', 'Vain kirkkaus muuttuu.'],
      ],
      lock: (s) => s.moved,
    },
    { text: 'Säädä laatikko niin, että valo on sinistä.', done: (s) => s.blue },
    { text: 'Laske alimman tason energia $E_1$, kun laatikon pituus on kuvan alla.', key: 'E1', unit: 'eV' },
    { text: 'Laske valon aallonpituus samassa laatikossa.', key: 'lam', unit: 'nm' },
    {
      text: 'Television pienissä kiteissä on kvanttipisteitä. Miten niiden väri valitaan?',
      key: 'use',
      options: [
        ['size', 'Tehdään sopivan kokoisia kiteitä.'],
        ['paint', 'Kiteet maalataan.'],
        ['power', 'Muutetaan valon voimakkuutta.'],
      ],
    },
  ],
  Scene: BoxScene,
  hint: 'Sijoita n = 1. Toisen tason energia on 4 · E₁. Fotoni saa tasojen eron.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.blue) return { ok: false, say: `Valo on nyt väriltään ${colourOf(lamOf(s.L))}. Muuta laatikon pituutta, kunnes se on sininen.` }
    const E = box(1, s.Lx)
    const lam = lamOf(s.Lx)
    return (
      first(
        wrongNumber(s.E1, E, E * 0.02, { at: 'E1', unit: 'eV', empty: 'Sijoita kaavaan n = 1 ja laatikon pituus metreinä.', far: 'Laske ensin jouleina ja jaa sitten luvulla 1,60 · 10⁻¹⁹.', usual: [[E * s.Lx, 'Pituus on kaavassa neliönä.', 0.02], [E * 4, 'Tämä on taso 2. Kysytään tasoa 1.', 0.05], [E * 1.6, 'Muunna joulet elektronivolteiksi.', 0.04]] }),
        wrongNumber(s.lam, lam, lam * 0.025, { at: 'lam', unit: 'nm', empty: 'Laske ensin tasojen 2 ja 1 ero.', far: `Tasojen ero on 4 · E₁ − E₁ = 3 · ${fi(E, 3)} eV.`, usual: [[HC / (4 * E), 'Fotoni saa tasojen eron, ei koko tason 2 energiaa.', 6], [HC / E, 'Fotoni saa tasojen eron, ei tason 1 energiaa.', 25]] }),
        wrongChoice(s.use, 'size', { at: 'use', empty: 'Mikä muutti väriä tässä kokeessa?', wrong: { paint: 'Tässä kokeessa ei ollut maalia. Mikä muutti väriä?', power: 'Voimakkuus muuttaa fotonien määrää. Mikä muuttaa yhden fotonin energiaa?' } }),
      ) ?? { ok: true, say: `Alin taso on ${fi(E, 2)} eV ja valon aallonpituus ${fi(lam)} nm (${colourOf(lam)}). Pieni laatikko antaa suuren energiaeron.${s.guess === 'blue' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, L: s.Lx, guess: s.guess || 'blue', blue: true, moved: true, E1: fi(box(1, s.Lx), 3), lam: fi(lamOf(s.Lx)), use: 'size' }),
  vary: (n) => [{ Lx: 0.7 }, { Lx: 0.75 }, { Lx: 0.68 }][(n - 1) % 3],
  after: (s) =>
    `$$E_1=\\frac{h^2}{8mL^2}=\\frac{(6{,}63\\cdot10^{-34})^2}{8\\cdot9{,}11\\cdot10^{-31}\\cdot(${tex(s.Lx, 2)}\\cdot10^{-9})^2}\\ \\mathrm J$$\n\n$$E_1\\approx${tex((box(1, s.Lx) * 1.6), 2)}\\cdot10^{-19}\\ \\mathrm J\\approx${tex(box(1, s.Lx), 2)}\\ \\mathrm{eV}$$\n\n$$\\lambda=\\frac{hc}{4E_1-E_1}=\\frac{1240\\ \\mathrm{eV\\cdot nm}}{3\\cdot${tex(box(1, s.Lx), 3)}\\ \\mathrm{eV}}\\approx${tex(lamOf(s.Lx))}\\ \\mathrm{nm}$$\n\n[[kvanttipiste|Kvanttipiste]] on muutaman nanometrin kokoinen kide. Pieni piste antaa sinistä valoa ja iso punaista. Kvanttipisteitä on televisioissa ja lääketieteen merkkiaineissa.\n\nOikea piste on suurempi kuin tämä laatikko, koska elektroni liikkuu kiteessä kuin kevyempi hiukkanen.`,
  limits: { L: [0.6, 0.9], Lx: [0.62, 0.85] },
})

// ------------------------------------------------------------------ everything free
type Free = { star: string; lamp: string }
const STARS: { [k: string]: [string, string[]] } = { a: ['tähti A', ['vety', 'helium']], b: ['tähti B', ['vety', 'natrium']], c: ['katulamppu', ['natrium', 'elohopea']] }
function FreeScene({ s, set }: SceneProps<Free>) {
  const star = STARS[s.star] ?? STARS.a
  const lamp = s.lamp in LAMPS ? s.lamp : 'vety'
  const all = star[1].flatMap((k) => LAMPS[k])
  return (
    <>
      <LinesView name={`Tuntematon: ${star[0]}`} dark={s.star !== 'c'} lines={all} label={`Tuntemattoman valon spektri: ${all.length} viivaa.`} />
      <LinesView name={`Laboratorion lamppu: ${lamp}`} lines={LAMPS[lamp]} label={`Aineen ${lamp} viivat.`} />
      <div className="sim-row spread">
        <Toggle label="Tuntematon valo" value={s.star} options={Object.entries(STARS).map(([k, v]) => [k, v[0]] as [string, string])} onPick={(k) => set({ star: k })} />
      </div>
      <div className="sim-row spread">
        <Toggle label="Vertaa aineeseen" value={lamp} options={Object.keys(LAMPS).map((k) => [k, k] as [string, string])} onPick={(k) => set({ lamp: k })} />
      </div>
    </>
  )
}

export default {
  terms: TERMS['fy8-atomi'],
  steps: { pilvi: cloud, viivat: lines, absorptio: take, fluoresenssi: glow, laser, laatikko: size },
  free: {
    text: 'Tunnista aineet spektristä. Vertaa tuntematonta valoa laboratorion lamppuihin. Aine on mukana, jos **kaikki** sen vahvat viivat löytyvät. Mitä aineita on tähdessä A ja tähdessä B? Mitä on katulampussa?',
    start: { star: 'a', lamp: 'vety' },
    Scene: FreeScene,
  },
  remember: [
    'Elektronilla ei ole rataa. Tiedämme vain, missä se todennäköisesti on.',
    'Fotonin energia on tasojen ero: $hf=E_\\text{ylä}-E_\\text{ala}$.',
    'Fotoni kelpaa vain, jos sen energia sopii täsmälleen, tai jos se riittää ionisaatioon.',
    'Fluoresenssissa lähtevän valon aallonpituus on pidempi kuin tulevan.',
    'Laser: pumppaus, käänteismiehitys ja kaksi peiliä.',
    'Mitä pienempi laatikko, sitä suuremmat energiaerot ja sinisempi valo.',
  ],
  limits: 'Ydin on kuvissa aivan liian suuri. Vedyn tasokuvasta puuttuu osa välistä, ja ylimmät tasot on jätetty pois. Laserkuvassa jokainen atomi ehtii reagoida vain kerran. Laatikon malli on yksinkertainen: oikeassa kiteessä elektronin energiaan vaikuttavat myös kiteen atomit.',
} satisfies Lesson
