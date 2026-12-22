import { useMemo } from 'react'
import { fi, tex } from '../../format'
import { daughter, element, NAME_OF, nuclide, scattered, shared, stable, symbol, THORIUM, turned, type Decay } from '../../physics/nucleus'
import { first, wrongChoice, wrongNumber } from '../../player/checks'
import { Fixed, Readings, RunBar, Slider, Toggle } from '../../player/Controls'
import { useRun } from '../../player/useRun'
import { BuildView, ChainView, DecayView, EnergyCount, FoilView, LightChart, NearView, StepChart, WholeChart } from '../../scenes/nucleus'
import { TERMS } from '../../terms'
import { step, type Lesson, type SceneProps } from '../../types'

/** A run that is shown as seconds of the clip */
const clip = <R extends { rate: number; setRate: (r: number) => void }>(run: R, k: number) => ({ ...run, rate: run.rate * k, setRate: (r: number) => run.setRate(r / k) })

// ------------------------------------------------------------------ 1 · how the nucleus was found
type Foil = { near: boolean; guess: string; shot: boolean; b: number; old: number[]; back: boolean; why: string }
const SHOTS = 600
const BACK = Array.from({ length: SHOTS }, (_, i) => scattered(i, 560, 5.5)).filter((a) => Math.abs(a) > 90).length
function FoilScene({ s, set, solved }: SceneProps<Foil>) {
  const all = useRun({ end: 1, rate: 0.16, onEnd: () => set({ shot: true }) })
  const one = useRun({ end: 1, rate: 0.5, onEnd: () => set({ old: [...s.old.filter((b) => b !== s.b), s.b].slice(-7), back: s.back || turned(s.b, 5.5) > 90 }) })
  const run = s.near ? clip(one, 2) : clip(all, 1 / 0.16)
  const n = Math.round(all.t * SHOTS)
  return (
    <>
      {s.near ? (
        <NearView b={s.b} t={one.t} old={s.old.filter((b) => b !== s.b || one.t === 0)} label={`Yksi α-hiukkanen lähestyy kultaydintä. ${one.t >= 1 ? `Se kääntyi ${fi(turned(s.b, 5.5))} astetta.` : ''}`} />
      ) : (
        <FoilView n={n} label={`α-hiukkasia ammutaan ohueen kultakalvoon. ${n} hiukkasta on osunut ympärillä olevaan renkaaseen.`} />
      )}
      <RunBar run={run} digits={1} scale={s.near ? 2 : 1 / 0.16} step={0.01} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Kuva"
          value={s.near ? 'near' : 'far'}
          options={[
            ['far', 'koko koe'],
            ['near', 'yksi ydin läheltä'],
          ]}
          disabled={!s.shot || solved}
          onPick={(k) => set({ near: k === 'near' })}
        />
      </div>
      {s.near && (
        <Slider
          label="Tähtäyksen etäisyys"
          unit="· 10⁻¹⁵ m"
          value={s.b}
          min={0}
          max={110}
          step={2}
          disabled={solved}
          onLive={(b) => {
            one.seek(0)
            set({ b }, true)
          }}
          onDone={(b) => {
            one.seek(0)
            set({ b })
          }}
        />
      )}
      <Readings
        items={[
          { label: 'Hiukkasia', value: s.guess ? fi(n) : '?' },
          { label: 'Kimposi takaisin', value: s.shot || all.t >= 1 ? fi(BACK) : '?', tone: 'v' },
        ]}
      />
    </>
  )
}
const foil = step<Foil>({
  text: 'Vuonna 1911 Ernest Rutherford tutki, mitä atomin sisällä on. Hän ampui α-hiukkasia hyvin ohueen kultakalvoon. α-hiukkanen on pieni, raskas ja positiivinen. Rengas kalvon ympärillä välähtää, kun hiukkanen osuu siihen.',
  start: { near: false, guess: '', shot: false, b: 90, old: [], back: false, why: '' },
  tasks: [
    {
      text: 'Ennusta: mitä useimmille α-hiukkasille tapahtuu?',
      key: 'guess',
      options: [
        ['through', 'Ne menevät lähes suoraan läpi.'],
        ['back', 'Ne kimpoavat takaisin.'],
        ['stop', 'Ne jäävät kultaan.'],
      ],
      lock: (s) => s.shot,
    },
    { text: 'Aja koe loppuun. Katso, mihin hiukkaset osuvat.', done: (s) => s.shot },
    { text: 'Katso yhtä ydintä läheltä. Tähtää niin, että hiukkanen kääntyy yli 90 astetta.', done: (s) => s.back },
    {
      text: 'Mitä koe kertoo atomista?',
      key: 'why',
      options: [
        ['small', 'Positiivinen varaus on hyvin pienessä ytimessä. Muu osa on lähes tyhjää.'],
        ['even', 'Positiivinen varaus on tasaisesti koko atomissa.'],
        ['hard', 'Atomi on kova pallo, jonka läpi ei pääse.'],
      ],
    },
  ],
  Scene: FoilScene,
  hint: 'Positiivinen ydin hylkii positiivista hiukkasta. Mitä lähempää hiukkanen menee, sitä enemmän se kääntyy.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.shot) return { ok: false, say: 'Aja koe loppuun.' }
    if (!s.back) return { ok: false, say: s.near ? `Tällä etäisyydellä hiukkanen kääntyy ${fi(turned(s.b, 5.5))} astetta. Tähtää lähemmäs ydintä ja aja.` : 'Valitse kuva: yksi ydin läheltä. Tähtää ja aja koe.' }
    return (
      first(wrongChoice(s.why, 'small', { at: 'why', empty: 'Miksi vain harva hiukkanen kääntyi paljon?', wrong: { even: 'Jos varaus olisi levällään, mikään ei työntäisi hiukkasta voimakkaasti. Mitä muutamalle hiukkaselle silti tapahtui?', hard: 'Mitä useimmille hiukkasille tapahtui?' } })) ?? {
        ok: true,
        say: `Vain ${BACK === 1 ? 'yksi hiukkanen' : `${BACK} hiukkasta`} ${SHOTS}:sta kimposi takaisin. Osuma lähelle ydintä on harvinainen, koska ydin on hyvin pieni.${s.guess === 'through' ? ' Ennusteesi piti paikkansa.' : ''}`,
      }
    )
  },
  solve: (s) => ({ ...s, near: true, guess: s.guess || 'through', shot: true, b: 10, old: [90, 60, 40, 24, 10], back: true, why: 'small' }),
  vary: (n) => ({ b: 90 - 6 * n }),
  after: 'Useimmat hiukkaset kulkevat kaukana ytimistä. Ne kääntyvät hyvin vähän. Muutama osuu lähes suoraan kohti ydintä, ja sähköinen voima työntää sen takaisin.\n\nRutherford sanoi tuloksesta: se oli yhtä outoa kuin jos ammus kimpoaisi paperista takaisin.\n\nAtomin halkaisija on noin $10^{-10}$ m ja ytimen noin $10^{-14}$ – $10^{-15}$ m. Lähes koko massa on ytimessä.',
  limits: { b: [0, 110] },
})

// ------------------------------------------------------------------ 2 · protons, neutrons, isotopes
type Build = { Z: number; N: number; goalZ: number; goalA: number; guess: string; built: boolean; big: boolean; bz: number; ba: number; n: string; heavy: string }
function BuildScene({ s, set, solved }: SceneProps<Build>) {
  const put = (patch: Partial<Build>, live?: boolean) => {
    const m = { ...s, ...patch }
    set({ ...patch, built: s.built || (!!s.guess && m.Z === s.goalZ && m.Z + m.N === s.goalA) }, live)
  }
  return (
    <>
      <div className="sim-two even">
        <BuildView Z={s.Z} N={s.N} told={!!s.guess} label={`Ydin: ${s.Z} protonia ja ${s.N} neutronia. Se on ${nuclide(s.Z, s.Z + s.N)}. ${stable(s.Z, s.Z + s.N) ? 'Se on pysyvä.' : 'Se on epävakaa.'}`} />
        {s.big ? <WholeChart at={[s.bz, s.ba - s.bz]} label="Kaikkien pysyvien ytimien kartta. Raskaissa ytimissä pisteet ovat selvästi suoran N = Z yläpuolella." /> : <LightChart Z={s.Z} N={s.N} label="Kevyiden ytimien kartta. Pysyvät ytimet ovat lähellä suoraa N = Z." />}
      </div>
      <div className="sim-sliders">
        <Slider label="Protoneja" sym="Z" value={s.Z} min={1} max={10} disabled={!s.guess || solved} onLive={(Z) => set({ Z }, true)} onDone={(Z) => put({ Z })} />
        <Slider label="Neutroneja" sym="N" value={s.N} min={0} max={12} disabled={!s.guess || solved} onLive={(N) => set({ N }, true)} onDone={(N) => put({ N })} />
      </div>
      <div className="sim-row spread">
        <Toggle
          label="Ydinkartta"
          value={s.big ? 'all' : 'light'}
          options={[
            ['light', 'kevyet ytimet'],
            ['all', 'kaikki pysyvät'],
          ]}
          disabled={!s.guess}
          onPick={(k) => set({ big: k === 'all' })}
        />
      </div>
      <Fixed items={[`rakenna: ${nuclide(s.goalZ, s.goalA)} (Z = ${s.goalZ})`, `laske: ${nuclide(s.bz, s.ba)} (Z = ${s.bz})`, 'vihreä: pysyvä ydin']} />
    </>
  )
}
const build = step<Build>({
  text: 'Ytimessä on protoneja ja neutroneja. Molemmat ovat [[nukleoni|nukleoneja]]. [[järjestysluku|Järjestysluku]] $Z$ on protonien määrä. [[massaluku|Massaluku]] $A$ on kaikkien nukleonien määrä: $A=Z+N$. Merkintä on ${}^{A}_{Z}\\mathrm{X}$.',
  start: { Z: 6, N: 6, goalZ: 8, goalA: 18, guess: '', built: false, big: false, bz: 92, ba: 235, n: '', heavy: '' },
  tasks: [
    {
      text: 'Kuvassa on hiiliydin. Ennusta: lisäät siihen yhden neutronin. Mikä muuttuu?',
      key: 'guess',
      options: [
        ['A', 'Massaluku kasvaa. Aine on yhä hiiltä.'],
        ['Z', 'Hiili muuttuu toiseksi alkuaineeksi.'],
        ['Q', 'Ytimen varaus kasvaa.'],
      ],
      lock: (s) => s.built,
    },
    { text: 'Rakenna ydin, joka on kuvan alla.', done: (s) => s.built },
    { text: 'Kuvan alla on myös raskas ydin. Montako neutronia siinä on?', key: 'n', unit: 'neutronia' },
    {
      text: 'Valitse kartta: kaikki pysyvät. Millaisia raskaat pysyvät ytimet ovat?',
      key: 'heavy',
      options: [
        ['more', 'Niissä on enemmän neutroneja kuin protoneja.'],
        ['same', 'Niissä on yhtä monta neutronia ja protonia.'],
        ['less', 'Niissä on enemmän protoneja kuin neutroneja.'],
      ],
    },
  ],
  Scene: BuildScene,
  hint: 'Protonien määrä kertoo alkuaineen. Neutronien määrä on N = A − Z.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!s.built) return { ok: false, say: s.Z !== s.goalZ ? `Ytimessä on nyt ${s.Z} protonia, joten se on ${element(s.Z)}. Montako protonia tarvitaan?` : `Massaluku on nyt ${s.Z + s.N}. Montako neutronia tarvitaan, jotta se on ${s.goalA}?` }
    const n = s.ba - s.bz
    return (
      first(
        wrongNumber(s.n, n, 0.1, { at: 'n', unit: '', empty: 'Massaluku on protonien ja neutronien summa.', far: `Laske ${s.ba} − ${s.bz}.`, usual: [[s.ba, 'Tämä on kaikkien nukleonien määrä.', 0.1], [s.bz, 'Tämä on protonien määrä.', 0.1], [s.ba + s.bz, 'Protonit ovat jo mukana massaluvussa.', 0.1]] }),
        wrongChoice(s.heavy, 'more', { at: 'heavy', empty: 'Vertaa vihreitä pisteitä suoraan N = Z.', wrong: { same: 'Kulkevatko raskaat ytimet suoralla N = Z?', less: 'Ovatko raskaat ytimet suoran N = Z ylä- vai alapuolella? Neutronit ovat pystyakselilla.' } }),
      ) ?? { ok: true, say: `Ytimessä ${nuclide(s.bz, s.ba)} on ${n} neutronia. Protonien määrä kertoo aineen, neutronien määrä isotoopin.${s.guess === 'A' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, Z: s.goalZ, N: s.goalA - s.goalZ, guess: s.guess || 'A', built: true, big: true, n: String(s.ba - s.bz), heavy: 'more' }),
  vary: (n) => [{ goalZ: 7, goalA: 15, bz: 82, ba: 208 }, { goalZ: 10, goalA: 22, bz: 79, ba: 197 }, { goalZ: 3, goalA: 7, bz: 94, ba: 239 }][(n - 1) % 3],
  after: (s) =>
    `$$N=A-Z=${s.ba}-${s.bz}=${s.ba - s.bz}$$\n\nSaman alkuaineen ytimet, joissa on eri määrä neutroneja, ovat [[isotooppi|isotooppeja]]. Kemiallisesti ne ovat samanlaisia, koska niissä on yhtä monta elektronia.\n\nProtonit hylkivät toisiaan. [[vahva vuorovaikutus|Vahva vuorovaikutus]] vetää nukleoneja yhteen, mutta se toimii vain noin $10^{-15}$ m:n päähän. Raskaassa ytimessä kaikki protonit hylkivät toisiaan. Siksi siinä tarvitaan enemmän neutroneja: ne vetävät mutta eivät hylji.`,
  limits: { Z: [1, 10], N: [0, 12], goalZ: [1, 10], goalA: [1, 22], bz: [70, 94], ba: [170, 240] },
})

// ------------------------------------------------------------------ 3 · what a nucleus turns into
type Change = { d: string; seen: string[]; guess: string; qz: number; qa: number; qd: string; A: string; Z: string; from: string }
const CASES: { [k in Decay]: [Z: number, A: number] } = { a: [94, 239], 'b-': [27, 60], 'b+': [11, 22], g: [56, 137] }
const KINDS: Decay[] = ['a', 'b-', 'b+', 'g']
/** a nucleus in a formula */
const sign = (Z: number, A: number) => `{}^{${A}}_{${Z}}\\mathrm{${symbol(Z)}}`
function ChangeScene({ s, set, solved }: SceneProps<Change>) {
  const d = (KINDS as string[]).includes(s.d) ? (s.d as Decay) : 'a'
  const [Z, A] = CASES[d]
  const run = useRun({ end: 1, rate: 0.36, onEnd: () => set({ seen: s.seen.includes(d) ? s.seen : [...s.seen, d] }) })
  const [z, a] = daughter(Z, A, d)
  return (
    <>
      <div className="sim-two even">
        <DecayView Z={Z} A={A} d={d} t={run.t} label={`${nuclide(Z, A)} hajoaa: ${NAME_OF[d]}-hajoaminen. ${run.t > 0.4 ? `Ytimestä tulee ${nuclide(z, a)}.` : ''}`} />
        <StepChart Z={Z} A={A} d={d} t={run.t} label={`Osa ydinkartasta. ${run.t > 0.7 ? (d === 'g' ? 'Ydin pysyy samassa ruudussa.' : `Ydin siirtyy ruudusta ${symbol(Z)}-${A} ruutuun ${symbol(z)}-${a}.`) : ''}`} />
      </div>
      <RunBar run={clip(run, 1 / 0.36)} digits={1} scale={1 / 0.36} step={0.01} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Hajoaminen"
          value={d}
          options={KINDS.map((k) => [k, NAME_OF[k]] as [string, string])}
          disabled={!s.guess || solved}
          onPick={(k) => {
            run.seek(0)
            set({ d: k })
          }}
        />
        <span className="muted small">{`${nuclide(Z, A)}${d === 'g' ? ', jolla on liikaa energiaa' : ''}`}</span>
      </div>
      <Fixed items={[`laske: ${nuclide(s.qz, s.qa)} (Z = ${s.qz}), ${NAME_OF[(KINDS as string[]).includes(s.qd) ? (s.qd as Decay) : 'a']}-hajoaminen`]} />
    </>
  )
}
const change = step<Change>({
  text: 'Epävakaa ydin [[hajoaminen|hajoaa]] itsestään ja lähettää säteilyä. Jäljelle jää [[tytärydin]]. α-hiukkanen on heliumydin: 2 protonia ja 2 neutronia. β⁻-hajoamisessa ytimestä lähtee elektroni. Sähkövaraus ja nukleonien määrä säilyvät aina.',
  start: { d: 'b-', seen: [], guess: '', qz: 88, qa: 223, qd: 'a', A: '', Z: '', from: '' },
  tasks: [
    {
      text: 'Ennusta: β⁻-hajoamisessa ytimestä lähtee elektroni. Mitä järjestysluvulle tapahtuu?',
      key: 'guess',
      options: [
        ['up', 'Se kasvaa yhdellä.'],
        ['down', 'Se pienenee yhdellä.'],
        ['same', 'Se ei muutu.'],
      ],
      lock: (s) => s.seen.length > 0,
    },
    { text: 'Kokeile kaikki neljä hajoamista. Seuraa ydintä kartalla.', done: (s) => s.seen.length >= 4 },
    { text: 'Kuvan alla on uusi ydin. Laske tytärytimen massaluku.', key: 'A', unit: '' },
    { text: 'Laske tytärytimen järjestysluku.', key: 'Z', unit: '' },
    {
      text: 'Mistä β⁻-hajoamisen elektroni tulee?',
      key: 'from',
      options: [
        ['made', 'Se syntyy ytimessä, kun neutroni muuttuu protoniksi.'],
        ['shell', 'Se tulee atomin elektronikuorelta.'],
        ['store', 'Se oli koko ajan ytimen sisällä.'],
      ],
    },
  ],
  Scene: ChangeScene,
  hint: 'Yläluvut: nukleonien määrä säilyy. Alaluvut: varaus säilyy. α-hiukkasella A = 4 ja Z = 2, elektronilla A = 0 ja Z = −1.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (s.seen.length < 4) return { ok: false, say: `Olet kokeillut ${s.seen.length} hajoamista. Kokeile kaikki neljä ja aja loppuun.` }
    const d = s.qd as Decay
    const [z, a] = daughter(s.qz, s.qa, d)
    return (
      first(
        wrongNumber(s.A, a, 0.1, { at: 'A', unit: '', empty: 'Montako nukleonia lähtee?', far: 'Laske nukleonit ennen ja jälkeen. Summan pitää olla sama.', usual: d === 'a' ? [[s.qa - 2, 'α-hiukkasessa on myös neutroneja. Montako nukleonia siinä on?', 0.1], [s.qa, 'Montako nukleonia α-hiukkanen vie?', 0.1]] : [[s.qa - 1, 'Elektroni ei ole nukleoni. Neutronista tuli protoni.', 0.1], [s.qa + 1, 'Elektroni ei ole nukleoni. Neutronista tuli protoni.', 0.1], [s.qa - 4, 'Tämä sopisi α-hajoamiseen. Mikä hajoaminen on kuvan alla?', 0.1]] }),
        wrongNumber(s.Z, z, 0.1, { at: 'Z', unit: '', empty: 'Montako protonia on jäljellä?', far: 'Laske varaukset ennen ja jälkeen. Summan pitää olla sama.', usual: d === 'a' ? [[s.qz - 4, 'α-hiukkasessa on neljä nukleonia. Moniko niistä on protoni?', 0.1], [s.qz, 'Montako protonia α-hiukkanen vie?', 0.1]] : [[2 * s.qz - z, 'Kumpaan suuntaan? Laske varaus ennen ja jälkeen.', 0.1], [s.qz, 'Yksi nukleoni vaihtui toiseksi. Mitä protonien määrälle tapahtui?', 0.1]] }),
        wrongChoice(s.from, 'made', { at: 'from', empty: 'Mikä muuttui ytimessä β⁻-hajoamisessa?', wrong: { shell: 'Kuoren elektroni ei muuttaisi ydintä. Mikä ytimessä muuttui?', store: 'Ytimessä on vain protoneja ja neutroneja. Mistä elektroni voi silloin syntyä?' } }),
      ) ?? { ok: true, say: `Tytärydin on ${nuclide(z, a)}: massaluku ${a} ja järjestysluku ${z}.${s.guess === 'up' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => {
    const [z, a] = daughter(s.qz, s.qa, s.qd as Decay)
    return { ...s, guess: s.guess || 'up', seen: [...KINDS], A: String(a), Z: String(z), from: 'made' }
  },
  vary: (n) => [{ qz: 38, qa: 90, qd: 'b-' }, { qz: 86, qa: 220, qd: 'a' }, { qz: 31, qa: 68, qd: 'b+' }][(n - 1) % 3],
  after: (s) => {
    const [z, a] = daughter(s.qz, s.qa, s.qd as Decay)
    const out = s.qd === 'a' ? '{}^{4}_{2}\\mathrm{He}' : s.qd === 'b-' ? 'e^-+\\bar\\nu_e' : 'e^++\\nu_e'
    return `$$${sign(s.qz, s.qa)}\\rightarrow${sign(z, a)}+${out}$$\n\n- **α**: massaluku pienenee neljällä, järjestysluku kahdella.\n- **β⁻**: neutroni muuttuu protoniksi. Järjestysluku **kasvaa** yhdellä.\n- **β⁺**: protoni muuttuu neutroniksi. Järjestysluku pienenee yhdellä. Ytimestä lähtee positroni.\n- **γ**: ydin ei muutu toiseksi. Se vain luovuttaa liikaa energiaa fotonina.\n\nElektronisieppauksessa ydin ottaa elektronin atomin kuorelta. Tulos on sama kuin β⁺-hajoamisessa.`
  },
  limits: { qz: [10, 94], qa: [20, 240] },
})

// ------------------------------------------------------------------ 4 · a chain of decays
type Chain = { k: number; na: string; nb: string; end: boolean; gas: string }
const LAST = THORIUM.length - 1
const [ALPHAS, BETAS] = [THORIUM.filter((x) => x.d === 'a').length, THORIUM.filter((x) => x.d === 'b-').length]
function ChainScene({ s, set, solved }: SceneProps<Chain>) {
  const now = THORIUM[s.k]
  const done = THORIUM.slice(0, s.k)
  const ready = !!s.na && !!s.nb
  const go = (k: number) => set({ k, end: s.end || k === LAST })
  return (
    <>
      <ChainView chain={THORIUM} k={s.k} label={`Hajoamissarja kartalla. ${s.k} hajoamista on tapahtunut. Nyt ydin on ${nuclide(now.Z, now.A)}.`} />
      <div className="sim-row spread">
        <button type="button" className="btn small" disabled={!ready || s.k === LAST || solved} onClick={() => go(s.k + 1)}>
          Seuraava hajoaminen
        </button>
        <button type="button" className="btn ghost small" disabled={!ready || s.k === 0 || solved} onClick={() => go(0)}>
          Alusta
        </button>
      </div>
      <Readings
        items={[
          { label: 'Ydin nyt', value: nuclide(now.Z, now.A) },
          { label: 'Puoliintumisaika', value: now.half },
          { label: 'α-hajoamisia', value: String(done.filter((x) => x.d === 'a').length), tone: 'bad' },
          { label: 'β⁻-hajoamisia', value: String(done.filter((x) => x.d === 'b-').length), tone: 'v' },
        ]}
      />
      <Fixed items={['alku: torium-232 (Z = 90)', 'loppu: lyijy-208 (Z = 82)']} />
    </>
  )
}
const chain = step<Chain>({
  text: 'Torium-232 ei muutu suoraan pysyväksi. Se hajoaa monta kertaa peräkkäin. Tämä on [[hajoamissarja]]. Sarjassa on vain α- ja β⁻-hajoamisia, ja se päättyy lyijy-208:aan.',
  start: { k: 0, na: '', nb: '', end: false, gas: '' },
  tasks: [
    { text: 'Laske ensin: montako α-hajoamista sarjassa on?', key: 'na', unit: 'kpl' },
    { text: 'Montako β⁻-hajoamista sarjassa on?', key: 'nb', unit: 'kpl' },
    { text: 'Tarkista kartalla: kulje sarja loppuun.', done: (s) => s.end },
    {
      text: 'Yksi sarjan aineista on kaasu. Se nousee maasta taloihin. Mikä se on?',
      key: 'gas',
      options: [
        ['Rn', 'radon'],
        ['Ra', 'radium'],
        ['Po', 'polonium'],
      ],
    },
  ],
  Scene: ChainScene,
  hint: 'Vain α-hajoaminen muuttaa massalukua. Laske ensin α-hajoamiset siitä. Katso sitten, mihin järjestysluku jäisi ilman β⁻-hajoamisia.',
  check: (s) => {
    if (s.end) {
      const v = wrongNumber(s.na, ALPHAS, 0.1, { at: 'na', unit: '', empty: 'Montako α-hajoamista kartalla oli?', far: 'Laske kartan pitkät punaiset askeleet.' }) ?? wrongNumber(s.nb, BETAS, 0.1, { at: 'nb', unit: '', empty: 'Montako β⁻-hajoamista kartalla oli?', far: 'Laske kartan siniset askeleet.' })
      if (v) return v
    }
    return (
      first(
        wrongNumber(s.na, ALPHAS, 0.1, { at: 'na', unit: '', empty: 'Kuinka paljon massaluku pienenee yhteensä? Kuinka paljon yhdessä α-hajoamisessa?', far: 'Massaluku pienenee 232 − 208. Yksi α-hiukkanen vie neljä nukleonia.', usual: [[4, 'Laskitko järjestysluvusta? β⁻-hajoaminenkin muuttaa sitä. Aloita massaluvusta.', 0.1], [12, 'α-hiukkasessa on neljä nukleonia, ei kaksi.', 0.1], [24, 'Tämä on kadonneiden nukleonien määrä. Montako α-hiukkasta siitä tulee?', 0.1]] }),
        wrongNumber(s.nb, BETAS, 0.1, { at: 'nb', unit: '', empty: 'Mikä järjestysluku olisi kuuden α-hajoamisen jälkeen?', far: `${ALPHAS} α-hajoamista pienentää järjestyslukua ${2 * ALPHAS}:lla. Montako β⁻-hajoamista tarvitaan, jotta tulos on 82?`, usual: [[8, 'Näin paljon järjestysluku pieneni. Mutta α-hajoamiset pienensivät sitä vielä enemmän.', 0.1], [0, 'Riittävätkö pelkät α-hajoamiset? Laske järjestysluku.', 0.1]] }),
        !s.end && { ok: false, say: 'Tarkista laskusi kartalla. Paina, kunnes ydin on pysyvä.' },
        wrongChoice(s.gas, 'Rn', { at: 'gas', empty: 'Mikä näistä on jalokaasu?', wrong: { Ra: 'Radium on metalli. Mikä sen tytärydin on?', Po: 'Polonium on metalli. Mistä se syntyy?' } }),
      ) ?? { ok: true, say: `Sarjassa on ${ALPHAS} α-hajoamista ja ${BETAS} β⁻-hajoamista. Massaluku kertoo α-hajoamiset, järjestysluku β⁻-hajoamiset.` }
    )
  },
  solve: (s) => ({ ...s, k: LAST, na: String(ALPHAS), nb: String(BETAS), end: true, gas: 'Rn' }),
  after:
    '$$232-208=24=4\\cdot6$$\n\nSiis kuusi α-hajoamista. Ne yksin veisivät järjestysluvun arvoon\n\n$$90-6\\cdot2=78$$\n\nLoppu on kuitenkin 82, joten tarvitaan neljä β⁻-hajoamista.\n\nVaiheet ovat hyvin eripituisia: ensimmäinen kestää miljardeja vuosia, viimeinen alle mikrosekunnin.\n\n**Radon** on kaasu, joka syntyy maaperän uraanista ja toriumista. Suomessa sitä mitataan taloista, koska se voi aiheuttaa keuhkosyöpää.',
  limits: { k: [0, LAST] },
})

// ------------------------------------------------------------------ 5 · where the energy went
type Neu = { src: string; seen: string[]; guess: string; Q: number; E1: number; rest: string; why: string }
/** MeV that polonium-214 sets free, and what the alpha particle gets of it: the heavy nucleus takes a little */
const [QA, ALPHA, HITS] = [7.83, 7.69, 400]
function NeuScene({ s, set, solved }: SceneProps<Neu>) {
  const beta = s.src === 'b'
  const run = useRun({ end: 1, rate: 0.2, onEnd: () => set({ seen: s.seen.includes(s.src) ? s.seen : [...s.seen, s.src] }) })
  const n = Math.round(HITS * run.t)
  const all = useMemo(() => Array.from({ length: HITS }, (_, i) => (beta ? shared(i, s.Q) : ALPHA)), [beta, s.Q])
  const list = all.slice(0, n)
  return (
    <>
      <EnergyCount list={list} max={beta ? 1.4 : 9} Q={beta ? s.Q : QA} name={beta ? 'Vismutti-210 lähettää β⁻-hiukkasia' : 'Polonium-214 lähettää α-hiukkasia'} label={`Kuvaaja: kuinka monella hiukkasella on mikäkin energia. ${n} hiukkasta on mitattu.${n > 200 ? (beta ? ' Energiat jakautuvat nollasta maksimiin.' : ' Kaikilla on sama energia.') : ''}`} />
      <RunBar run={clip(run, 5)} digits={1} scale={5} step={0.01} disabled={!s.guess} />
      <div className="sim-row spread">
        <Toggle
          label="Näyte"
          value={s.src}
          options={[
            ['a', 'α-näyte'],
            ['b', 'β⁻-näyte'],
          ]}
          disabled={!s.seen.length || solved}
          onPick={(k) => {
            run.seek(0)
            set({ src: k })
          }}
        />
        <span className="muted small">{fi(n)} hiukkasta mitattu</span>
      </div>
      <Fixed items={[`β⁻-hajoamisessa vapautuu aina ${fi(s.Q, 2)} MeV`, `yksi mitattu elektroni: ${fi(s.E1, 2)} MeV`]} />
    </>
  )
}
const neutrino = step<Neu>({
  text: 'Jokaisessa hajoamisessa vapautuu tietty määrä energiaa. Suuri tytärydin saa siitä hyvin vähän. α-näytteen kaikki hiukkaset saavat siksi saman energian. Entä β⁻-näyte?',
  start: { src: 'a', seen: [], guess: '', Q: 1.16, E1: 0.39, rest: '', why: '' },
  tasks: [
    {
      text: 'Ennusta: mitataan 400 elektronia β⁻-näytteestä. Mitkä ovat niiden energiat?',
      key: 'guess',
      options: [
        ['one', 'Kaikilla on sama energia.'],
        ['many', 'Energia voi olla mitä tahansa nollan ja maksimin välillä.'],
        ['two', 'On kaksi eri energiaa.'],
      ],
      lock: (s) => s.seen.includes('b'),
    },
    { text: 'Mittaa molemmat näytteet.', done: (s) => s.seen.includes('a') && s.seen.includes('b') },
    { text: 'Kuvan alla on yhden elektronin energia. Kuinka paljon energiaa puuttuu?', key: 'rest', unit: 'MeV' },
    {
      text: 'Energia säilyy kuitenkin aina. Minne puuttuva energia meni?',
      key: 'why',
      options: [
        ['third', 'Sen vei hiukkanen, jota mittari ei näe.'],
        ['heat', 'Se katosi matkalla mittariin.'],
        ['nucleus', 'Sen sai tytärydin.'],
      ],
    },
  ],
  Scene: NeuScene,
  hint: 'Kun kappaleita on kaksi, energia jakautuu aina samalla tavalla. Kun niitä on kolme, jako voi olla mikä tahansa.',
  check: (s) => {
    if (!s.guess) return { ok: false, at: 'guess', say: 'Ennusta ensin. Väärä ennuste ei haittaa.' }
    if (!(s.seen.includes('a') && s.seen.includes('b'))) return { ok: false, say: 'Mittaa sekä α-näyte että β⁻-näyte. Aja koe molemmilla loppuun.' }
    const rest = s.Q - s.E1
    return (
      first(
        wrongNumber(s.rest, rest, 0.015, { at: 'rest', unit: 'MeV', empty: 'Vertaa elektronin energiaa vapautuneeseen energiaan.', far: `Laske ${fi(s.Q, 2)} MeV − ${fi(s.E1, 2)} MeV.`, usual: [[s.Q + s.E1, 'Puuttuva osa saadaan vähentämällä.', 0.02]] }),
        wrongChoice(s.why, 'third', { at: 'why', empty: 'Mitä kolmas kappale muuttaisi?', wrong: { heat: 'Mittaus tehtiin tarkasti, ja silti energiaa puuttui. Mitä muuta voi lähteä?', nucleus: 'Tytärydin on raskas ja saa hyvin vähän energiaa. Mitä muuta voi lähteä?' } }),
      ) ?? { ok: true, say: `Puuttuva energia on ${fi(rest, 2)} MeV. Sen vei antineutriino.${s.guess === 'many' ? ' Ennusteesi piti paikkansa.' : ''}` }
    )
  },
  solve: (s) => ({ ...s, src: 'b', guess: s.guess || 'many', seen: ['a', 'b'], rest: fi(s.Q - s.E1, 2), why: 'third' }),
  vary: (n) => [{ E1: 0.27 }, { E1: 0.55 }, { E1: 0.81 }][(n - 1) % 3],
  after: (s) =>
    `$$${tex(s.Q, 2)}\\ \\mathrm{MeV}-${tex(s.E1, 2)}\\ \\mathrm{MeV}=${tex(s.Q - s.E1, 2)}\\ \\mathrm{MeV}$$\n\nWolfgang Pauli päätteli vuonna 1930, että β-hajoamisessa lähtee myös kolmas hiukkanen: [[neutriino]]. Sillä ei ole varausta, ja se kulkee lähes kaiken läpi. Se löydettiin kokeella vasta vuonna 1956.\n\nβ⁻-hajoamisessa lähtee antineutriino, β⁺-hajoamisessa neutriino:\n\n$$n\\rightarrow p+e^-+\\bar\\nu_e$$\n\nJoka sekunti kehosi läpi kulkee valtava määrä Auringon neutriinoja. Et huomaa niitä.`,
  limits: { Q: [1, 1.3], E1: [0.1, 1] },
})

// ------------------------------------------------------------------ everything free
type Free = { Z: number; N: number }
function FreeScene({ s, set }: SceneProps<Free>) {
  const A = s.Z + s.N
  const firm = stable(s.Z, A)
  const many = s.N > s.Z * 1.05
  return (
    <>
      <div className="sim-two even">
        <BuildView Z={s.Z} N={s.N} told label={`Ydin ${nuclide(s.Z, A)}: ${firm ? 'pysyvä' : 'epävakaa'}.`} />
        <LightChart Z={s.Z} N={s.N} label="Kevyiden ytimien kartta." />
      </div>
      <div className="sim-sliders">
        <Slider label="Protoneja" sym="Z" value={s.Z} min={1} max={10} onLive={(Z) => set({ Z }, true)} onDone={(Z) => set({ Z })} />
        <Slider label="Neutroneja" sym="N" value={s.N} min={0} max={12} onLive={(N) => set({ N }, true)} onDone={(N) => set({ N })} />
      </div>
      <Readings items={[{ label: 'Ydin', value: nuclide(s.Z, A) }, { label: 'Pysyvä?', value: firm ? 'kyllä' : 'ei', tone: firm ? 'good' : 'bad' }, { label: 'Neutroneja', value: firm ? 'sopivasti' : s.Z === 4 && s.N === 4 ? 'halkeaa kahtia' : many ? 'liikaa' : 'liian vähän' }]} />
    </>
  )
}

export default {
  terms: TERMS['fy8-ydin'],
  steps: { kulta: foil, isotoopit: build, hajoaminen: change, sarja: chain, neutriino: neutrino },
  free: {
    text: 'Etsi kaikki pysyvät hapen isotoopit. Missä kohdassa karttaa neutroneja on liikaa? Mikä hajoaminen vie ytimen sieltä kohti vihreitä ruutuja?',
    start: { Z: 8, N: 8 },
    Scene: FreeScene,
  },
  remember: [
    '$A=Z+N$. Protonien määrä $Z$ kertoo alkuaineen.',
    'Isotoopit: sama $Z$, eri määrä neutroneja.',
    'α: $A$ pienenee neljällä ja $Z$ kahdella.',
    'β⁻: $Z$ kasvaa yhdellä. β⁺: $Z$ pienenee yhdellä. γ: ei muutosta.',
    'Reaktioyhtälössä yläluvut ja alaluvut säilyvät.',
    'β-hajoamisessa lähtee aina myös neutriino tai antineutriino.',
  ],
  limits: 'Kultakokeessa kimpoavia hiukkasia on kuvassa liikaa: Rutherfordin kokeessa niitä oli noin yksi 8000:sta. Ytimen nukleonit eivät ole oikeasti kovia palloja. Torium-sarjassa on pieni haara, joka on jätetty pois.',
} satisfies Lesson
