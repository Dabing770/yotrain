import { clamp, fi, tex } from '../../format'
import { nuclide } from '../../physics/nucleus'
import { anti, broken, charge, hadron, PARTS, plain, REACTIONS, type Quark } from '../../physics/quarks'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { Grab } from '../../player/Svg'
import { useRun } from '../../player/useRun'
import { BetaView, DetectorView, ForceView, HadronView, Ledger, LEVELS, PetView, thirds, ZoomView, type Guest } from '../../scenes/quarks'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

const clip = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate * k, setRate: (r: number) => run.setRate(r / k) })

/** One of several, as buttons that may go on to the next row */
function Pick({ label, value, options, onPick, disabled }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="sim-row" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" className={`btn small${v === value ? ' primary' : ''}`} aria-pressed={v === value} disabled={disabled} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ 1 · from a drop to a quark
type Zoom = { x: number; deep: boolean; guess: string; Z: number; A: number; all: string; ups: string; need: string }
function ZoomScene({ s, set }: SceneProps<Zoom>) {
  const near = Math.round(s.x)
  return (
    <>
      <ZoomView x={s.x} label={`Kuvassa on ${LEVELS[near].name}. Sen koko on ${LEVELS[near].size}.`} />
      <Slider label="Suurennus" value={s.x} min={0} max={5} step={0.02} nudge={0.5} digits={1} show={LEVELS[near].name} disabled={!s.guess} onLive={(x) => set({ x, deep: s.deep || x >= 4.9 }, true)} onDone={(x) => set({ x, deep: s.deep || x >= 4.9 })} />
      <Fixed items={[`laske: ${nuclide(s.Z, s.A)}, Z = ${s.Z}`, 'protoni: u u d', 'neutroni: u d d']} />
    </>
  )
}
const zoom = step<Zoom>({
  text: 'Leikkaa vesipisara yhä pienempiin osiin. Lopulta vastaan tulee [[alkeishiukkanen]]: hiukkanen, jolla ei tiettävästi ole osia. Teoria näistä hiukkasista on [[standardimalli]].',
  start: { x: 0, deep: false, guess: '', Z: 6, A: 12, all: '', ups: '', need: '' },
  tasks: [
    {
      text: 'Ennusta: mikä näistä on alkeishiukkanen?',
      key: 'guess',
      options: [
        ['p', 'protoni'],
        ['e', 'elektroni'],
        ['O', 'happiatomi'],
      ],
      lock: (s) => s.deep,
    },
    { text: 'Suurenna vesipisaraa niin pitkälle kuin pääset.', done: (s) => s.deep },
    { text: 'Kuvan alla on yksi ydin. Montako kvarkkia siinä on yhteensä?', key: 'all', unit: 'kvarkkia' },
    { text: 'Montako niistä on u-kvarkkeja?', key: 'ups', unit: 'u-kvarkkia' },
    {
      text: 'Mistä hiukkasista kaikki tavallinen aine koostuu?',
      key: 'need',
      options: [
        ['three', 'u-kvarkista, d-kvarkista ja elektronista'],
        ['two', 'vain protonista ja neutronista'],
        ['many', 'kaikista standardimallin hiukkasista'],
      ],
    },
  ],
  Scene: ZoomScene,
  hint: 'Jokaisessa nukleonissa on kolme kvarkkia. Protonissa on kaksi u-kvarkkia, neutronissa yksi.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.deep) return { ok: false, say: `Nyt kuvassa on ${LEVELS[Math.round(s.x)].name}. Onko sillä vielä osia?` }
    const [all, ups] = [3 * s.A, 2 * s.Z + (s.A - s.Z)]
    return (
      first(
        wrongNumber(s.all, all, 0.1, { at: 'all', unit: '', empty: 'Montako nukleonia ytimessä on? Montako kvarkkia yhdessä nukleonissa on?', far: `Nukleoneja on ${s.A}. Jokaisessa on kolme kvarkkia.`, usual: [[s.A, 'Tämä on nukleonien määrä. Montako kvarkkia yhdessä nukleonissa on?', 0.1], [3 * s.Z, 'Neutroneissakin on kvarkkeja.', 0.1]] }),
        wrongNumber(s.ups, ups, 0.1, { at: 'ups', unit: '', empty: 'Laske erikseen protonien ja neutronien u-kvarkit.', far: `Protoneissa on ${s.Z} · 2 ja neutroneissa ${s.A - s.Z} · 1 u-kvarkkia.`, usual: [[2 * s.Z, 'Neutronissakin on yksi u-kvarkki.', 0.1], [all, 'Tämä on kaikkien kvarkkien määrä. Moniko on u-kvarkki?', 0.1]] }),
        wrongChoice(s.need, 'three', { at: 'need', empty: 'Mistä protoni, neutroni ja atomin kuori koostuvat?', wrong: { two: 'Onko protonilla osia? Entä mitä atomin kuorella on?', many: 'Muut hiukkaset syntyvät törmäyksissä ja häviävät nopeasti. Mitkä jäävät?' } }),
      ) ?? { ok: true, say: `Ytimessä on ${all} kvarkkia, ja niistä ${ups} on u-kvarkkeja. Elektroni on alkeishiukkanen, mutta protoni ei ole.${s.guess === 'e' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, x: 5, deep: true, guess: s.guess || 'e', all: String(3 * s.A), ups: String(s.Z + s.A), need: 'three' }),
  vary: (n) => [{ Z: 3, A: 7 }, { Z: 10, A: 22 }, { Z: 7, A: 15 }][(n - 1) % 3],
  after: (s) =>
    `$$${s.Z}\\cdot2+${s.A - s.Z}\\cdot1=${s.Z + s.A}$$\n\nStandardimallissa on kolmenlaisia hiukkasia:\n\n- **Kvarkit**: u, d, c, s, t ja b. Niistä koostuvat protoni ja neutroni.\n- [[leptoni|Leptonit]]: elektroni, myoni, tau ja kolme neutriinoa.\n- [[välittäjähiukkanen|Välittäjähiukkaset]]: fotoni, gluoni, W ja Z.\n\nLisäksi on Higgsin hiukkanen. Se liittyy siihen, miten hiukkaset saavat massan. Se löydettiin CERNissä vuonna 2012.`,
  limits: { x: [0, 5], Z: [2, 12], A: [4, 26] },
})

// ------------------------------------------------------------------ 2 · building with quarks
type Mix = { mode: string; mix: string[]; got: string[]; guess: string; q: string; Q: string; alone: string }
const asQuarks = (x: string[]) => x.filter((q): q is Quark => 'udsUDS'.includes(q))
function MixScene({ s, set, solved }: SceneProps<Mix>) {
  const mix = asQuarks(s.mix)
  const room = s.mode === 'm' ? 2 : 3
  const add = (q: Quark) => {
    const next = [...mix, q]
    const name = next.length === room ? hadron(next) : undefined
    set({ mix: next, got: name && !s.got.includes(name) ? [...s.got, name] : s.got })
  }
  const can = (q: Quark) => !!s.guess && !solved && mix.length < room && (s.mode !== 'm' || !mix.some((x) => anti(x) === anti(q)))
  const kinds: Quark[] = s.mode === 'm' ? ['u', 'd', 's', 'U', 'D', 'S'] : ['u', 'd', 's']
  return (
    <>
      <HadronView list={mix} room={room} label={`Hiukkanen, jossa on ${mix.length} kvarkkia: ${mix.map((q) => (anti(q) ? `anti-${plain(q)}` : q)).join(', ') || 'tyhjä'}. ${mix.length === room ? `Se on ${hadron(mix) ?? 'tuntematon'}.` : ''}`} />
      <div className="sim-row spread">
        <Toggle
          label="Rakenne"
          value={s.mode}
          options={[
            ['b', 'kolme kvarkkia'],
            ['m', 'kvarkki + antikvarkki'],
          ]}
          disabled={!s.guess || solved}
          onPick={(mode) => set({ mode, mix: [] })}
        />
      </div>
      <div className="sim-row" role="group" aria-label="Lisää kvarkki">
        {kinds.map((q) => (
          <button key={q} type="button" className="btn small" disabled={!can(q)} aria-label={`Lisää ${anti(q) ? 'anti-' : ''}${plain(q)}`} onClick={() => add(q)}>
            +&nbsp;<span className={anti(q) ? 'sim-anti' : ''}>{plain(q)}</span>
          </button>
        ))}
        <button type="button" className="btn ghost small" disabled={!mix.length || solved} onClick={() => set({ mix: [] })}>
          Tyhjennä
        </button>
      </div>
      {s.got.length > 0 && (
        <p className="sim-list-of">
          {s.got.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </p>
      )}
      <Fixed items={['u: +2/3', 'd: −1/3', 's: −1/3', 'antikvarkilla on vastakkainen varaus', `laske: ${s.q.split('').join(' ')}`]} />
    </>
  )
}
const mixing = step<Mix>({
  text: '[[kvarkki|Kvarkeilla]] on outo varaus: +⅔ tai −⅓ alkeisvarausta. Protoni ja neutroni koostuvat kolmesta kvarkista. Kvarkki ja antikvarkki voivat myös muodostaa parin.',
  start: { mode: 'b', mix: [], got: [], guess: '', q: 'dds', Q: '', alone: '' },
  tasks: [
    {
      text: 'Protonin varaus on +1. Ennusta: mistä kvarkeista se koostuu?',
      key: 'guess',
      options: [
        ['uud', 'u, u ja d'],
        ['udd', 'u, d ja d'],
        ['uuu', 'u, u ja u'],
      ],
      lock: (s) => s.got.includes('protoni'),
    },
    { text: 'Rakenna protoni ja neutroni.', done: (s) => s.got.includes('protoni') && s.got.includes('neutroni') },
    { text: 'Rakenna pioni π⁺ kvarkista ja antikvarkista. Sen varaus on +1.', done: (s) => s.got.includes('pioni π⁺') },
    { text: 'Kuvan alla on kolmen kvarkin hiukkanen. Laske sen varaus.', key: 'Q', unit: 'e' },
    {
      text: 'Voiko yhden kvarkin irrottaa protonista?',
      key: 'alone',
      options: [
        ['no', 'Ei voi. Kvarkkia ei koskaan nähdä yksin.'],
        ['yes', 'Voi, jos energiaa on paljon.'],
        ['easy', 'Voi, samalla tavalla kuin elektronin atomista.'],
      ],
    },
  ],
  Scene: MixScene,
  hint: 'Laske varaukset yhteen kolmasosina. Esimerkiksi u + u + d = 2/3 + 2/3 − 1/3.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    for (const [name, Q] of [['protoni', '+1'], ['neutroni', '0'], ['pioni π⁺', '+1']] as const)
      if (!s.got.includes(name)) return { ok: false, say: `${name === 'pioni π⁺' ? 'Valitse kvarkki ja antikvarkki. ' : ''}Tee ${name === 'neutroni' ? 'neutroni' : name === 'protoni' ? 'protoni' : 'pioni π⁺'}: varauksen pitää olla ${Q}${name === 'pioni π⁺' ? ', ja kvarkit ovat u ja d' : ', ja kvarkit ovat vain u ja d'}.` }
    const Q = charge(asQuarks(s.q.split('')))
    return (
      first(
        wrongNumber(s.Q, Q, 0.03, { at: 'Q', unit: 'e', empty: 'Laske kolmen kvarkin varaukset yhteen.', far: `Laske ${s.q.split('').map((q) => thirds(q === 'u' ? 2 : -1)).join(' ')}.`, usual: [[-Q, 'Tarkista etumerkki.', 0.03], [3 * Q, 'Laskit kolmasosat yhteen. Jaa vielä kolmella.', 0.03]] }),
        wrongChoice(s.alone, 'no', { at: 'alone', empty: 'Mitä kokeissa on nähty?', wrong: { yes: 'Kun kvarkkia vedetään irti, energiasta syntyy uusi kvarkki ja antikvarkki. Jääkö mikään kvarkki yksin?', easy: 'Elektronia pitää kiinni sähköinen voima. Mikä voima pitää kvarkkeja kiinni?' } }),
      ) ?? { ok: true, say: `Hiukkasen varaus on ${thirds(Q * 3)} e. Protoni on uud ja neutroni udd.${s.guess === 'uud' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, mode: 'b', mix: s.q.split(''), guess: s.guess || 'uud', got: ['protoni', 'neutroni', 'pioni π⁺'], Q: fi(charge(asQuarks(s.q.split('')))), alone: 'no' }),
  vary: (n) => [{ q: 'uus' }, { q: 'dss' }, { q: 'uuu' }][(n - 1) % 3],
  after: (s) => {
    const list = s.q.split('')
    const f = (q: string) => (q === 'u' ? '+\\tfrac23' : '-\\tfrac13')
    return `Protoni ja neutroni:\n\n$$uud:\\ \\tfrac23+\\tfrac23-\\tfrac13=+1$$\n\n$$udd:\\ \\tfrac23-\\tfrac13-\\tfrac13=0$$\n\nKysytty hiukkanen:\n\n$$${s.q}:\\ ${list.map(f).join('').replace(/^\+/, '')}=${tex(charge(asQuarks(list)))}$$\n\nHiukkasia, joissa on kvarkkeja, kutsutaan **hadroneiksi**. Kolmen kvarkin hiukkanen on **baryoni**. Kvarkin ja antikvarkin pari on **mesoni**.\n\nJokaisella hiukkasella on [[antihiukkanen]]: sama massa, vastakkainen varaus.`
  },
})

// ------------------------------------------------------------------ 3 · four forces
type Force = { job: number; f0: string; f1: string; f2: string; f3: string; c0: string; c1: string; c2: string; out: string }
const PLACES = [
  { name: 'atomi', task: 'Elektroni pysyy atomissa.', force: 'em', carry: 'ph' },
  { name: 'protoni', task: 'Kolme kvarkkia pysyy protonissa.', force: 'st', carry: 'gl' },
  { name: 'β', task: 'Neutroni muuttuu protoniksi.', force: 'we', carry: 'W' },
  { name: 'Kuu', task: 'Kuu kiertää Maata.', force: 'gr', carry: '' },
]
const FORCES: [string, string][] = [['st', 'vahva'], ['em', 'sähkömagneettinen'], ['we', 'heikko'], ['gr', 'gravitaatio']]
const CARRIERS: [string, string][] = [['ph', 'fotoni'], ['gl', 'gluoni'], ['W', 'W-hiukkanen']]
const HINTS: { [k: string]: string } = {
  em: 'Tämä vuorovaikutus vaikuttaa varattuihin hiukkasiin ja ulottuu pitkälle.',
  st: 'Tämä vuorovaikutus vaikuttaa kvarkkeihin. Se on voimakkain, mutta ulottuu vain ytimen sisälle.',
  we: 'Tämä vuorovaikutus voi muuttaa hiukkasen toiseksi.',
  gr: 'Tämä vuorovaikutus vetää kaikkia, joilla on massaa. Hiukkasille se on hyvin heikko.',
}
const forces = (s: Force) => [s.f0, s.f1, s.f2, s.f3]
const carriers = (s: Force) => [s.c0, s.c1, s.c2]
const forcesOk = (s: Force) => PLACES.every((p, i) => forces(s)[i] === p.force)
const carriersOk = (s: Force) => [0, 1, 2].every((i) => carriers(s)[i] === PLACES[i].carry)
function ForceScene({ s, set, solved }: SceneProps<Force>) {
  const run = useRun({ end: 60, rate: 1 })
  const p = PLACES[s.job] ?? PLACES[0]
  const f = forces(s)[s.job]
  const c = carriers(s)[s.job] ?? ''
  const good = f === p.force
  return (
    <>
      <div className="sim-row spread">
        <Toggle label="Tilanne" value={String(s.job)} options={PLACES.map((x, i) => [String(i), `${x.name}${forces(s)[i] === x.force && (i === 3 || carriers(s)[i] === x.carry) ? ' ✓' : ''}`] as [string, string])} onPick={(k) => set({ job: Number(k) })} />
      </div>
      <p className="sim-caption">{p.task}</p>
      <ForceView kind={s.job} on={good && (s.job === 3 || c === p.carry)} t={run.t} label={p.task} />
      <RunBar run={run} digits={0} />
      <Pick label="Vuorovaikutus" value={f} options={FORCES} disabled={solved} onPick={(v) => set({ [`f${s.job}`]: v } as Partial<Force>)} />
      {f && <p className={`sim-note${good ? '' : ' warn'}`}>{HINTS[f]}</p>}
      {good && s.job < 3 && <Pick label="Välittäjähiukkanen" value={c} options={CARRIERS} disabled={solved} onPick={(v) => set({ [`c${s.job}`]: v } as Partial<Force>)} />}
      {good && s.job === 3 && <p className="muted small">Gravitaation välittäjää ei ole löydetty.</p>}
    </>
  )
}
const force = step<Force>({
  text: 'Kaikki voimat maailmassa tulevat neljästä vuorovaikutuksesta. Hiukkaset vaikuttavat toisiinsa niin, että ne vaihtavat välittäjähiukkasia. Mikä vuorovaikutus toimii missäkin?',
  start: { job: 0, f0: '', f1: '', f2: '', f3: '', c0: '', c1: '', c2: '', out: '' },
  tasks: [
    { text: 'Valitse jokaiseen neljään tilanteeseen oikea vuorovaikutus.', done: forcesOk },
    { text: 'Valitse kolmeen ensimmäiseen myös välittäjähiukkanen.', done: carriersOk },
    {
      text: 'Mikä vuorovaikutus ei kuulu standardimalliin?',
      key: 'out',
      options: [
        ['gr', 'gravitaatio'],
        ['we', 'heikko vuorovaikutus'],
        ['st', 'vahva vuorovaikutus'],
      ],
    },
  ],
  Scene: ForceScene,
  hint: 'Mieti: onko hiukkasilla varaus? Ovatko ne kvarkkeja? Muuttuuko hiukkanen toiseksi?',
  check: (s) => {
    const open = PLACES.findIndex((p, i) => forces(s)[i] !== p.force)
    if (open >= 0) {
      const f = forces(s)[open]
      const p = PLACES[open]
      return { ok: false, say: f ? `${p.task} ${HINTS[f]} Sopiiko se tähän?` : `Tilanne ${p.name} on vielä valitsematta: ${p.task}` }
    }
    const c = [0, 1, 2].findIndex((i) => carriers(s)[i] !== PLACES[i].carry)
    if (c >= 0) {
      const pick = carriers(s)[c]
      return { ok: false, say: pick ? `${PLACES[c].task} ${{ ph: 'Fotoni välittää sähkömagneettista vuorovaikutusta.', gl: 'Gluoni liimaa kvarkkeja yhteen.', W: 'W-hiukkanen muuttaa kvarkin toiseksi.' }[pick]} Sopiiko se tähän?` : `Valitse välittäjähiukkanen: ${PLACES[c].task}` }
    }
    return first(wrongChoice(s.out, 'gr', { at: 'out', empty: 'Minkä vuorovaikutuksen välittäjää ei ole löydetty?', wrong: { we: 'Heikon vuorovaikutuksen välittäjät W ja Z on löydetty. Mikä puuttuu?', st: 'Vahvan vuorovaikutuksen välittäjä gluoni on löydetty. Mikä puuttuu?' } })) ?? { ok: true, say: 'Kaikki on oikein. Kolme vuorovaikutusta kuuluu standardimalliin, gravitaatio ei.' }
  },
  solve: (s) => ({ ...s, f0: 'em', f1: 'st', f2: 'we', f3: 'gr', c0: 'ph', c1: 'gl', c2: 'W', out: 'gr' }),
  vary: (n) => ({ job: n % 4 }),
  after:
    '- **Vahva**: gluoni. Pitää kvarkit protonissa ja nukleonit ytimessä.\n- **Sähkömagneettinen**: fotoni. Pitää elektronin atomissa ja atomit molekyylissä.\n- **Heikko**: W⁺, W⁻ ja Z. Muuttaa hiukkasia toisiksi, esimerkiksi β-hajoamisessa.\n- **Gravitaatio**: välittäjää ei ole löydetty. Hiukkasille se on hyvin heikko, mutta suurille kappaleille tärkein.\n\nKitka, tukivoima ja jousen voima ovat kaikki sähkömagneettisia: atomien elektronit hylkivät tai vetävät toisiaan.',
  limits: { job: [0, 3] },
})

// ------------------------------------------------------------------ 4 · beta decay with quarks
type Beta = { plus: boolean; ran: boolean; ran2: boolean; guess: string; W: string; back: string; hop: number }
function BetaScene({ s, set, solved }: SceneProps<Beta>) {
  const run = useRun({ end: 1, rate: 0.24, onEnd: () => set(s.plus ? { ran2: true } : { ran: true }) })
  return (
    <>
      <BetaView t={run.t} plus={s.plus} label={s.plus ? `Protoni muuttuu neutroniksi. ${run.t > 0.3 ? 'Yksi u-kvarkki muuttui d-kvarkiksi.' : ''}` : `Neutroni muuttuu protoniksi. ${run.t > 0.3 ? 'Yksi d-kvarkki muuttui u-kvarkiksi.' : ''}`} />
      <RunBar run={clip(run, 1 / 0.24)} digits={1} scale={1 / 0.24} step={0.01} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Hajoaminen"
          value={s.plus ? 'plus' : 'minus'}
          options={[
            ['minus', 'β⁻-hajoaminen'],
            ['plus', 'β⁺-hajoaminen'],
          ]}
          disabled={!s.back || solved}
          onPick={(k) => {
            run.seek(0)
            set({ plus: k === 'plus' })
          }}
        />
      </div>
      <Fixed items={['u: +2/3', 'd: −1/3', 'elektroni: −1', 'neutriinolla ei ole varausta']} />
    </>
  )
}
const beta = step<Beta>({
  text: 'β⁻-hajoamisessa neutronista tulee protoni. Neutroni on udd ja protoni uud. Katso, mitä kvarkeille tapahtuu. Heikon vuorovaikutuksen välittäjä elää niin lyhyen ajan, että sitä ei nähdä suoraan.',
  start: { plus: false, ran: false, ran2: false, guess: '', W: '', back: '', hop: 0 },
  tasks: [
    {
      text: 'Ennusta: mitä neutronissa tapahtuu?',
      key: 'guess',
      options: [
        ['turn', 'Yksi d-kvarkki muuttuu u-kvarkiksi.'],
        ['out', 'Yksi d-kvarkki lentää ulos.'],
        ['new', 'Neutroniin tulee uusi u-kvarkki ulkoa.'],
      ],
      lock: (s) => s.ran,
    },
    { text: 'Aja hajoaminen loppuun.', done: (s) => s.ran },
    { text: 'Laske W-hiukkasen varaus. Varaus säilyy, kun d muuttuu u:ksi.', key: 'W', unit: 'e' },
    {
      text: 'Ennusta: mitä β⁺-hajoamisessa tapahtuu?',
      key: 'back',
      options: [
        ['ud', 'u muuttuu d:ksi, ja lähtee W⁺.'],
        ['du', 'd muuttuu u:ksi, ja lähtee W⁻.'],
        ['none', 'Kvarkit eivät muutu.'],
      ],
      lock: (s) => s.ran2,
    },
    { text: 'Tarkista: aja myös β⁺-hajoaminen.', done: (s) => s.ran2 },
  ],
  Scene: BetaScene,
  hint: 'Varaus ennen on d: −1/3. Jälkeen on u: +2/3 ja W. Mikä W:n varauksen pitää olla?',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.ran) return { ok: false, say: 'Aja β⁻-hajoaminen loppuun.' }
    return (
      first(
        wrongNumber(s.W, -1, 0.02, { at: 'W', unit: 'e', empty: 'Kirjoita varaukset ennen ja jälkeen.', far: 'Ratkaise yhtälö: −1/3 = +2/3 + W.', usual: [[1, 'Tarkista etumerkki: u:n varaus on suurempi kuin d:n.', 0.02], [1 / 3, 'Kuinka paljon varaus muuttuu, kun −1/3 muuttuu arvoksi +2/3?', 0.02], [-1 / 3, 'Kuinka paljon varaus muuttuu, kun −1/3 muuttuu arvoksi +2/3?', 0.02]] }),
        wrongChoice(s.back, 'ud', { at: 'back', empty: 'Mitä protonille tapahtuu β⁺-hajoamisessa?', wrong: { du: 'Tämä muuttaa neutronin protoniksi. β⁺-hajoamisessa protonista tulee neutroni.', none: 'Protoni on uud ja neutroni udd. Mikä kvarkki on eri?' } }),
        !s.ran2 && { ok: false, say: 'Valitse β⁺-hajoaminen ja aja se loppuun.' },
      ) ?? { ok: true, say: `W-hiukkasen varaus on −1. Se hajoaa elektroniksi ja antineutriinoksi.${s.guess === 'turn' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, plus: false, ran: true, ran2: true, guess: s.guess || 'turn', W: '−1', back: 'ud' }),
  vary: (n) => ({ hop: n }),
  after:
    '$$d\\rightarrow u+e^-+\\bar\\nu_e$$\n\nVaraukset:\n\n$$-\\tfrac13=+\\tfrac23-1+0$$\n\nβ⁺-hajoamisessa tapahtuu päinvastoin:\n\n$$u\\rightarrow d+e^++\\nu_e$$\n\nElektroni **ei ollut** neutronissa valmiina. Se syntyi hajoamisen energiasta.\n\nVain heikko vuorovaikutus voi muuttaa kvarkin lajin. Ilman sitä Aurinkokaan ei toimisi: sen fuusiossa protoneista tulee neutroneja.',
  limits: { hop: [0, 9] },
})

// ------------------------------------------------------------------ 5 · what never changes
type Keep = { r: number; a0: string; a1: string; a2: string; a3: string; why: string }
const VERDICTS: [string, string][] = [['ok', 'mahdollinen'], ['Q', 'varaus ei säily'], ['B', 'baryoniluku ei säily'], ['L', 'leptoniluku ei säily']]
const rightOf = (i: number) => broken(REACTIONS[i]) || 'ok'
const given = (s: Keep) => [s.a0, s.a1, s.a2, s.a3]
const keepOk = (s: Keep) => REACTIONS.every((_, i) => given(s)[i] === rightOf(i))
const spoken = (i: number) => `${REACTIONS[i].before.map((k) => PARTS[k].sign).join(' + ')} → ${REACTIONS[i].after.map((k) => PARTS[k].sign).join(' + ')}`
function KeepScene({ s, set, solved }: SceneProps<Keep>) {
  const r = REACTIONS[s.r] ?? REACTIONS[0]
  const a = given(s)[s.r]
  const good = a === rightOf(s.r)
  return (
    <>
      <div className="sim-row spread">
        <Toggle label="Reaktio" value={String(s.r)} options={REACTIONS.map((_, i) => [String(i), `${i + 1}${given(s)[i] === rightOf(i) ? ' ✓' : ''}`] as [string, string])} onPick={(k) => set({ r: Number(k) })} />
      </div>
      <p className="sim-big-line">{spoken(s.r)}</p>
      <Ledger r={r} told={good || solved} label={`Reaktion ${spoken(s.r)} varaukset, baryoniluvut ja leptoniluvut`} />
      <Pick label="Vastaus" value={a} options={VERDICTS} disabled={solved} onPick={(v) => set({ [`a${s.r}`]: v } as Partial<Keep>)} />
      {a && <p className={`sim-note${good ? '' : ' warn'}`}>{good ? 'Oikein. Summat ovat taulukossa.' : 'Laske jokainen rivi erikseen: ennen nuolta ja nuolen jälkeen.'}</p>}
    </>
  )
}
const keep = step<Keep>({
  text: 'Kaikki reaktiot eivät ole mahdollisia. Varaus, [[baryoniluku]] ja [[leptoniluku]] säilyvät aina. Protonilla ja neutronilla baryoniluku on 1. Elektronilla ja neutriinolla leptoniluku on 1, antihiukkasilla −1.',
  start: { r: 0, a0: '', a1: '', a2: '', a3: '', why: '' },
  tasks: [
    { text: 'Tutki neljä reaktiota. Mikä on mahdollinen? Mikä laki estää muut?', done: keepOk },
    {
      text: 'Miksi vapaa protoni ei hajoa kevyemmiksi hiukkasiksi?',
      key: 'why',
      options: [
        ['B', 'Se on kevyin baryoni, ja baryoniluku säilyy.'],
        ['Q', 'Sillä ei ole varausta.'],
        ['e', 'Sillä ei ole osia.'],
      ],
    },
  ],
  Scene: KeepScene,
  hint: 'Laske luvut yhteen riveittäin: vasen puoli ja oikea puoli. Jos yksikin rivi eroaa, reaktio ei ole mahdollinen.',
  check: (s) => {
    const open = REACTIONS.findIndex((_, i) => given(s)[i] !== rightOf(i))
    if (open >= 0) return { ok: false, say: given(s)[open] ? `Reaktio ${open + 1}: ${spoken(open)}. Laske vielä kerran varaus, baryoniluku ja leptoniluku ennen ja jälkeen.` : `Reaktio ${open + 1} on vielä tutkimatta: ${spoken(open)}.` }
    return first(wrongChoice(s.why, 'B', { at: 'why', empty: 'Mikä luku protonilla on, mutta kevyemmillä hiukkasilla ei?', wrong: { Q: 'Protonin varaus on +1. Mikä muu luku säilyy?', e: 'Protonissa on kolme kvarkkia. Mikä luku säilyy?' } })) ?? { ok: true, say: 'Kaikki neljä ovat oikein. Ensimmäinen reaktio on elektronisieppaus, ja se on mahdollinen.' }
  },
  solve: (s) => ({ ...s, a0: rightOf(0), a1: rightOf(1), a2: rightOf(2), a3: rightOf(3), why: 'B' }),
  vary: (n) => ({ r: n % 4 }),
  after:
    '- Reaktio 1 on **elektronisieppaus**: protoni ja elektroni muuttuvat neutroniksi ja neutriinoksi.\n- Reaktiossa 2 tulisi yksi baryoni lisää.\n- Reaktiossa 3 tulisi kaksi leptonia tyhjästä.\n- Reaktiossa 4 varaus kasvaisi kahdella.\n\nMyös **energia** ja **liikemäärä** säilyvät. Raskaampi hiukkanen voi hajota kevyemmiksi, mutta kevyt ei muutu itsestään raskaammaksi.',
  limits: { r: [0, 3] },
})

// ------------------------------------------------------------------ 6 · matter meets antimatter
type Pet = { n: number; mx: number; my: number; ax: number; ay: number; guess: string; found: boolean; pairs: number; E: string; mass: string }
const NEED = 6
const REST = 2 * 1.67 * 9
function PetScene({ s, set, solved }: SceneProps<Pet>) {
  const put = (mx: number, my: number, live?: boolean) => {
    const [x, y] = [clamp(mx, -0.75, 0.75), clamp(my, -0.75, 0.75)]
    set({ mx: x, my: y, ...(live ? {} : { found: s.found || (s.n >= NEED && Math.hypot(x - s.ax, y - s.ay) < 0.09) }) }, live)
  }
  return (
    <>
      <PetView n={s.guess ? s.n : 0} at={[s.ax, s.ay]} mark={[s.mx, s.my]} solved={solved || s.found} label={`PET-kuvaus ylhäältä. Mitattuja fotonipareja on ${s.n}. Jokainen pari antaa yhden suoran.${s.found ? ' Kasvain on suorien leikkauskohdassa.' : ''}`}>
        {(X, Y, R) => (!solved && !!s.guess ? <Grab x={X(s.mx)} y={Y(s.my)} r={28} value={{ x: s.mx, y: s.my }} onMove={(p, from, v) => put(v.x + (p.x - from.x) / R, v.y - (p.y - from.y) / R, true)} onEnd={() => put(s.mx, s.my)} /> : null)}
      </PetView>
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!s.guess || s.n >= 14 || solved} onClick={() => set({ n: s.n + 1 })}>
          Mittaa fotonipari
        </button>
        <span className="muted small">{`${s.n} ${s.n === 1 ? 'pari' : 'paria'}`}</span>
      </div>
      <div className="sim-sliders">
        <Slider label="Merkki: vasen – oikea" value={s.mx} min={-0.75} max={0.75} step={0.01} nudge={0.02} digits={2} disabled={!s.guess || solved} onLive={(x) => put(x, s.my, true)} onDone={(x) => put(x, s.my)} />
        <Slider label="Merkki: alas – ylös" value={s.my} min={-0.75} max={0.75} step={0.01} nudge={0.02} digits={2} disabled={!s.guess || solved} onLive={(y) => put(s.mx, y, true)} onDone={(y) => put(s.mx, y)} />
      </div>
      <Fixed items={[`laske: ${s.pairs} protoni–antiprotoni-pari${s.pairs === 1 ? '' : 'a'}`, 'protonin massa 1,67 · 10⁻²⁷ kg', 'c = 3,00 · 10⁸ m/s']} />
    </>
  )
}
const pet = step<Pet>({
  text: 'Kun hiukkanen ja sen antihiukkanen kohtaavat, ne häviävät. Tämä on [[annihilaatio]]. Massasta tulee energiaa: $E=mc^2$. PET-kuvauksessa potilas saa ainetta, joka lähettää positroneja. Se kerääntyy kasvaimeen.',
  start: { n: 0, mx: 0, my: 0, ax: 0.26, ay: 0.34, guess: '', found: false, pairs: 1, E: '', mass: '' },
  tasks: [
    {
      text: 'Positroni ja elektroni ovat lähes paikallaan. Niistä syntyy kaksi fotonia. Ennusta: miten fotonit lentävät?',
      key: 'guess',
      options: [
        ['opp', 'vastakkaisiin suuntiin'],
        ['same', 'samaan suuntaan'],
        ['any', 'kumpikin mihin sattuu'],
      ],
      lock: (s) => s.n > 0,
    },
    { text: 'Mittaa ainakin kuusi fotoniparia. Jokaisesta tulee yksi suora.', done: (s) => s.n >= NEED },
    { text: 'Vedä merkki kasvaimen kohdalle.', done: (s) => s.found },
    { text: 'Protoni ja antiprotoni häviävät samalla tavalla. Laske energia, joka vapautuu kuvan alla olevasta määrästä. Kirjoita vain luku ennen kymmenpotenssia $10^{-10}$.', key: 'E', unit: '· 10⁻¹⁰ J' },
    {
      text: 'Millainen on positronin massa?',
      key: 'mass',
      options: [
        ['same', 'sama kuin elektronin'],
        ['neg', 'negatiivinen'],
        ['zero', 'nolla'],
      ],
    },
  ],
  Scene: PetScene,
  hint: 'Kaikki suorat kulkevat kasvaimen kautta. Energia: molempien hiukkasten massa muuttuu, joten E = 2mc².',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.n < NEED) return { ok: false, say: `Suoria on ${s.n}. Mittaa ainakin ${NEED}.` }
    if (!s.found) return { ok: false, say: 'Merkki ei ole vielä suorien yhteisessä kohdassa. Missä ne leikkaavat?' }
    const E = s.pairs * REST * 0.1
    return (
      first(
        wrongNumber(s.E, E, E * 0.02, { at: 'E', unit: '10⁻¹⁰ J', empty: 'Laske E = 2mc².', far: `Laske ${s.pairs === 1 ? '' : `${s.pairs} · `}2 · 1,67 · 10⁻²⁷ kg · (3,00 · 10⁸ m/s)².`, usual: [[E / 2, 'Myös antiprotonilla on massa. Montako hiukkasta häviää?', E * 0.01], [E * 10, 'Tarkista kymmenpotenssi.', E * 0.2], [E / 10, 'Tarkista kymmenpotenssi.', E * 0.002]] }),
        wrongChoice(s.mass, 'same', { at: 'mass', empty: 'Mikä antihiukkasella on vastakkaista?', wrong: { neg: 'Vain varaus on vastakkainen. Voisiko massa olla negatiivinen, kun energiaa vapautuu?', zero: 'Jos massa olisi nolla, siitä ei tulisi energiaa. Mitä fotonien energia kertoo?' } }),
      ) ?? { ok: true, say: `Energiaa vapautuu ${fi(E, 1)} · 10⁻¹⁰ J. Koko massa muuttuu energiaksi.${s.guess === 'opp' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, n: 10, mx: s.ax, my: s.ay, guess: s.guess || 'opp', found: true, E: fi(s.pairs * REST * 0.1, 2), mass: 'same' }),
  vary: (n) => [{ ax: -0.3, ay: 0.2, pairs: 2 }, { ax: 0.18, ay: -0.36, pairs: 3 }, { ax: -0.14, ay: -0.28, pairs: 5 }][(n - 1) % 3],
  after: (s) =>
    `$$E=${s.pairs === 1 ? '' : `${s.pairs}\\cdot`}2mc^2$$\n\n$$E=${s.pairs === 1 ? '' : `${s.pairs}\\cdot`}2\\cdot1{,}67\\cdot10^{-27}\\ \\mathrm{kg}\\cdot(3{,}00\\cdot10^8\\ \\tfrac{\\mathrm m}{\\mathrm s})^2$$\n\n$$E\\approx${tex(s.pairs * REST * 0.1, 1)}\\cdot10^{-10}\\ \\mathrm J$$\n\nLiikemäärä säilyy. Alussa se on lähes nolla. Siksi fotonit lentävät vastakkaisiin suuntiin yhtä suurella energialla.\n\nPET-laite etsii fotoneja, jotka tulevat vastakkaisiin ilmaisimiin **samaan aikaan**. Jokainen pari antaa suoran, ja kasvain on suorien leikkauskohdassa.\n\nMiksi maailmassa on ainetta enemmän kuin antiainetta? Sitä standardimalli ei selitä.`,
  limits: { n: [0, 14], mx: [-0.75, 0.75], my: [-0.75, 0.75], ax: [-0.5, 0.5], ay: [-0.5, 0.5], pairs: [1, 9] },
})

// ------------------------------------------------------------------ everything free
type Free = { who: string }
const GUESTS: [Guest, string][] = [['e', 'elektroni'], ['ep', 'positroni'], ['g', 'fotoni'], ['p', 'protoni'], ['n', 'neutroni'], ['mu', 'myoni'], ['nu', 'neutriino']]
function FreeScene({ s, set }: SceneProps<Free>) {
  const who = (GUESTS.some(([g]) => g === s.who) ? s.who : 'e') as Guest
  const run = useRun({ end: 1, rate: 0.6 })
  const { restart } = run
  return (
    <>
      <DetectorView who={who} t={run.t} label={`Ilmaisimen kerrokset: rata, sähköinen, hadronit, myonit. Hiukkanen on ${GUESTS.find(([g]) => g === who)![1]}.`} />
      <RunBar run={clip(run, 1 / 0.6)} digits={1} scale={1 / 0.6} step={0.02} />
      <Pick
        label="Hiukkanen"
        value={who}
        options={GUESTS as [string, string][]}
        onPick={(k) => {
          restart()
          set({ who: k })
        }}
      />
      <Readings
        items={[
          { label: 'Rata taipuu', value: who === 'g' || who === 'n' || who === 'nu' ? 'ei: ei varausta' : who === 'p' || who === 'ep' ? 'ylös' : 'alas' },
          { label: 'Pysähtyy', value: who === 'nu' ? 'ei missään' : who === 'mu' ? 'ei: menee läpi' : who === 'p' || who === 'n' ? 'hadronikerrokseen' : 'sähköiseen kerrokseen' },
        ]}
      />
    </>
  )
}

export default {
  terms: TERMS['fy8-hiukkaset'],
  steps: { zoomi: zoom, kvarkit: mixing, voimat: force, beeta: beta, sailyy: keep, pet },
  free: {
    text: 'CERNissä hiukkaset törmäävät, ja ilmaisin tutkii, mitä syntyy. Siinä on magneettikenttä ja neljä kerrosta. Lähetä hiukkasia ja vertaa jälkiä. Miten erotat elektronin ja fotonin? Entä protonin ja neutronin?',
    start: { who: 'e' },
    Scene: FreeScene,
  },
  remember: [
    'Protoni on uud ja neutroni udd. Ne eivät ole alkeishiukkasia, mutta elektroni on.',
    'u-kvarkin varaus on $+\\tfrac23e$ ja d-kvarkin $-\\tfrac13e$.',
    'Vahva: gluoni. Sähkömagneettinen: fotoni. Heikko: W ja Z. Gravitaatio ei kuulu standardimalliin.',
    'β⁻-hajoamisessa d-kvarkki muuttuu u-kvarkiksi.',
    'Varaus, baryoniluku ja leptoniluku säilyvät aina.',
    'Antihiukkasella on sama massa ja vastakkainen varaus. Annihilaatiossa $E=2mc^2$.',
  ],
  limits: 'Kvarkit eivät ole oikeasti palloja, ja niiden värit kuvissa ovat vain merkkejä. Protonissa on kolmen kvarkin lisäksi koko ajan gluoneja ja lyhytikäisiä pareja. PET-kuvassa ei ole mukana fotoneja, jotka siroavat kehossa. Kun protoni ja antiprotoni häviävät, syntyy ensin muita hiukkasia, jotka hajoavat edelleen.',
} satisfies Lesson
