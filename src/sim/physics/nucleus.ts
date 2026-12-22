import { dice } from './noise'

/** Nuclei and how they change. Z: protons, A: protons and neutrons. No page here: the tests run it too. */
const SYMBOLS =
  'n H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm'.split(' ')
export const symbol = (Z: number) => SYMBOLS[Z] ?? '?'
const NAMES: { [Z: number]: string } = {
  1: 'vety', 2: 'helium', 3: 'litium', 4: 'beryllium', 5: 'boori', 6: 'hiili', 7: 'typpi', 8: 'happi', 9: 'fluori', 10: 'neon', 11: 'natrium', 12: 'magnesium',
  26: 'rauta', 27: 'koboltti', 28: 'nikkeli', 30: 'sinkki', 31: 'gallium', 36: 'krypton', 38: 'strontium', 39: 'yttrium', 56: 'barium', 79: 'kulta', 82: 'lyijy', 83: 'vismutti', 84: 'polonium',
  86: 'radon', 88: 'radium', 89: 'aktinium', 90: 'torium', 91: 'protaktinium', 92: 'uraani', 93: 'neptunium', 94: 'plutonium',
}
export const element = (Z: number) => NAMES[Z] ?? symbol(Z)
/** hiili-14 */
export const nuclide = (Z: number, A: number) => `${element(Z)}-${A}`

/** The mass numbers of the nuclei that do not decay, from hydrogen (1) to lead (82) */
const STABLE =
  '1,2;3,4;6,7;9;10,11;12,13;14,15;16,17,18;19;20,21,22;23;24,25,26;27;28,29,30;31;32,33,34,36;35,37;36,38,40;39,41;40,42,43,44,46;45;46,47,48,49,50;51;50,52,53,54;55;54,56,57,58;59;58,60,61,62,64;63,65;64,66,67,68,70;69,71;70,72,73,74;75;74,76,77,78,80;79,81;80,82,83,84,86;85;84,86,87,88;89;90,91,92,94;93;92,94,95,96,97,98;;96,98,99,100,101,102,104;103;102,104,105,106,108,110;107,109;106,108,110,111,112,114;113;112,114,115,116,117,118,119,120,122,124;121,123;120,122,123,124,125,126;127;126,128,129,130,131,132,134;133;132,134,135,136,137,138;139;136,138,140,142;141;142,143,145,146,148;;144,149,150,152,154;153;154,155,156,157,158,160;159;156,158,160,161,162,163,164;165;162,164,166,167,168,170;169;168,170,171,172,173,174,176;175;176,177,178,179,180;181;182,183,184,186;185;187,188,189,190,192;191,193;192,194,195,196,198;197;196,198,199,200,201,202,204;203,205;204,206,207,208'
    .split(';')
    .map((x) => (x ? x.split(',').map(Number) : []))
export const stable = (Z: number, A: number) => STABLE[Z - 1]?.includes(A) ?? false
/** Every stable nucleus as [protons, neutrons] */
export const STABLES: [Z: number, N: number][] = STABLE.flatMap((list, i) => list.map((A): [number, number] => [i + 1, A - i - 1]))

export type Decay = 'a' | 'b-' | 'b+' | 'g'
/** What is left of a nucleus: [protons, mass number] */
export const daughter = (Z: number, A: number, d: Decay): [Z: number, A: number] => (d === 'a' ? [Z - 2, A - 4] : d === 'b-' ? [Z + 1, A] : d === 'b+' ? [Z - 1, A] : [Z, A])
export const NAME_OF: { [k in Decay]: string } = { a: 'α', 'b-': 'β⁻', 'b+': 'β⁺', g: 'γ' }

/** From thorium-232 to lead-208: how each of them decays, and its half-life in words */
export const THORIUM: { Z: number; A: number; d?: Decay; half: string }[] = [
  { Z: 90, A: 232, d: 'a', half: '14 miljardia vuotta' },
  { Z: 88, A: 228, d: 'b-', half: '5,8 vuotta' },
  { Z: 89, A: 228, d: 'b-', half: '6,1 tuntia' },
  { Z: 90, A: 228, d: 'a', half: '1,9 vuotta' },
  { Z: 88, A: 224, d: 'a', half: '3,6 vuorokautta' },
  { Z: 86, A: 220, d: 'a', half: '56 sekuntia' },
  { Z: 84, A: 216, d: 'a', half: '0,15 sekuntia' },
  { Z: 82, A: 212, d: 'b-', half: '11 tuntia' },
  { Z: 83, A: 212, d: 'b-', half: '61 minuuttia' },
  { Z: 84, A: 212, d: 'a', half: '0,3 mikrosekuntia' },
  { Z: 82, A: 208, half: 'pysyvä' },
]

/** fm: how near an alpha particle of E MeV comes when it flies straight at a nucleus with Z protons */
export const nearest = (E: number, Z = 79) => (1.44 * 2 * Z) / E
/** Degrees that the alpha particle turns when it would pass the nucleus at b fm */
export const turned = (b: number, E: number, Z = 79) => (2 * Math.atan(nearest(E, Z) / 2 / Math.max(1e-6, Math.abs(b))) * 180) / Math.PI
/** Its way past the nucleus at the origin: points in fm, from the left. Speed far away: 1 fm for one step of time. */
export function flight(b: number, E: number, far: number, Z = 79): [number, number][] {
  const k = nearest(E, Z) / 2
  let [x, y] = [-far, b]
  let [vx, vy] = [1, 0]
  const out: [number, number][] = [[x, y]]
  const pull = () => {
    const r3 = (x * x + y * y) ** 1.5
    return [(k * x) / r3, (k * y) / r3]
  }
  let [ax, ay] = pull()
  const dt = 0.5
  for (let i = 1; i < 6000; i++) {
    vx += (ax * dt) / 2
    vy += (ay * dt) / 2
    x += vx * dt
    y += vy * dt
    ;[ax, ay] = pull()
    vx += (ax * dt) / 2
    vy += (ay * dt) / 2
    if (i % 4 === 0) out.push([x, y])
    if (x * x + y * y > 1.02 * (far * far + b * b)) break
  }
  return out
}
/** Degrees for the i-th of many alpha particles that hit a gold foil: evenly spread over a disc with the radius `wide` (fm) */
export const scattered = (i: number, wide: number, E: number) => (dice(21, i) < 0.5 ? 1 : -1) * turned(wide * Math.sqrt(dice(20, i)), E)

/** MeV of the i-th beta particle when Q MeV is set free: it shares the energy with an antineutrino that nobody sees */
export function shared(i: number, Q: number, seed = 31): number {
  const m = 0.511
  const f = (E: number) => Math.sqrt(E * (E + 2 * m)) * (E + m) * (Q - E) ** 2
  let top = 0
  for (let k = 1; k < 40; k++) top = Math.max(top, f((Q * k) / 40))
  for (let k = 0; k < 60; k++) {
    const E = Q * dice(seed, i * 127 + 2 * k)
    if (dice(seed, i * 127 + 2 * k + 1) * top * 1.02 < f(E)) return E
  }
  return Q / 3
}
