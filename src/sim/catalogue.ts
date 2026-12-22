/**
 * The simulation lessons as the rest of the site sees them: names and addresses, no lesson code. The lessons
 * themselves (texts, experiments, checks) are loaded when one is opened: see load.ts.
 *
 * Ids and addresses are kept in the users' records and in links: never change them without `renamed` in the
 * lesson. Only plain data here: scripts/check-data.mjs reads this file too.
 */

/** One switch for every way in; the lessons stay reachable by their address. */
export const SIM_ON = true

export type StepMeta = { id: string; /** the question the step answers */ title: string }
export type LessonMeta = {
  id: string
  /** 'fy4', as in the topics */
  module: string
  slug: string
  /** practice set and textbook section on the same topic */
  code: string
  title: string
  /** what you do in it */
  about: string
  steps: StepMeta[]
  /** goes up when experiments saved by the version before cannot be used any more */
  version: number
  /** lessons that should come first */
  needs: string[]
}

export const LESSONS: LessonMeta[] = [
  {
    id: 'fy1-mittakaava',
    module: 'fy1',
    slug: 'mittakaava',
    code: '1.1',
    title: 'Kuinka suuri on atomi?',
    about: 'Zoomaa atomin ytimestä Linnunrataan. Muunna yksiköitä, tunnista aine tiheydestä ja rakenna Kuun pienoismalli.',
    steps: [
      { id: 'koot', title: 'Kuinka monta kertaa suurempi?' },
      { id: 'pilkku', title: 'Miten pieni luku kirjoitetaan helpommin?' },
      { id: 'nopeus', title: 'Kuinka pitkälle auto pääsee sekunnissa?' },
      { id: 'neliot', title: 'Kuinka monta pientä neliötä mahtuu isoon?' },
      { id: 'tiheys', title: 'Mitä ainetta pala on?' },
      { id: 'kuu', title: 'Kuinka kaukana Kuu on pienoismallissa?' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy1-mittaus',
    module: 'fy1',
    slug: 'mittaus',
    code: '1.2',
    title: 'Kuinka tarkasti voi mitata?',
    about: 'Lue viivainta, toista mittauksia ja etsi virheen syy. Suunnittele lopuksi oma heilurikoe.',
    steps: [
      { id: 'viivain', title: 'Kuinka tarkasti viivain näyttää?' },
      { id: 'toisto', title: 'Miksi sama mittaus antaa eri tuloksen?' },
      { id: 'numerot', title: 'Kuinka monta numeroa vastaukseen tulee?' },
      { id: 'vaaka', title: 'Auttaako keskiarvo aina?' },
      { id: 'kymmenen', title: 'Miksi mitataan kymmenen heilahdusta?' },
      { id: 'koe', title: 'Mikä vaikuttaa heilurin jaksonaikaan?' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy1-malli',
    module: 'fy1',
    slug: 'malli',
    code: '1.3',
    title: 'Mitä suora kertoo?',
    about: 'Punnitse alumiinipaloja, sovita suora mittauksiin ja ennusta sen avulla. Tee lopuksi käyrästä suora.',
    steps: [
      { id: 'pisteet', title: 'Miten mittauksista tulee kuvaaja?' },
      { id: 'suora', title: 'Mikä suora sopii pisteisiin?' },
      { id: 'uusi', title: 'Sopiiko uusi mittaus malliin?' },
      { id: 'vakio', title: 'Mitä jos suora ei ala nollasta?' },
      { id: 'ennuste', title: 'Voiko suoralla ennustaa?' },
      { id: 'kayra', title: 'Miten käyrästä saa suoran?' },
    ],
    version: 1,
    needs: ['fy1-mittaus'],
  },
  {
    id: 'fy2-energia',
    module: 'fy2',
    slug: 'energia',
    code: '2.1',
    title: 'Katoaako energia?',
    about: 'Seuraa energiaa järvestä lamppuun, vuoristoradalla ja pallon pompuissa. Laske, mihin se menee.',
    steps: [
      { id: 'ketju', title: 'Mistä lampun energia tulee?' },
      { id: 'korkeus', title: 'Kuinka paljon energiaa nosto antaa?' },
      { id: 'nopeus', title: 'Mitä nopeus tekee liike-energialle?' },
      { id: 'rata', title: 'Mistä vaunu saa vauhtinsa?' },
      { id: 'pallo', title: 'Miksi pallo ei nouse yhtä korkealle?' },
      { id: 'voimala', title: 'Kuinka paljon energiaa muuttuu lämmöksi?' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy2-hyotysuhde',
    module: 'fy2',
    slug: 'hyotysuhde',
    code: '2.2',
    title: 'Kuinka paljon energiaa menee hukkaan?',
    about: 'Vertaa tehoja, nosta taakka moottorilla ja lähetä sähköä kaupunkiin. Laske hyötysuhteet ja häviöt.',
    steps: [
      { id: 'teho', title: 'Kumpi nousee suuremmalla teholla?' },
      { id: 'kwh', title: 'Mitä kilowattitunti tarkoittaa?' },
      { id: 'nosturi', title: 'Kuinka suuri osa sähköstä nostaa taakkaa?' },
      { id: 'ketju', title: 'Mitä tapahtuu, kun laitteita on monta?' },
      { id: 'linja', title: 'Miksi voimalinjassa on suuri jännite?' },
      { id: 'kaupunki', title: 'Riittääkö sähkö pikkukaupungille?' },
    ],
    version: 1,
    needs: ['fy2-energia'],
  },
  {
    id: 'fy2-tuotanto',
    module: 'fy2',
    slug: 'tuotanto',
    code: '2.3',
    title: 'Mikä on paras tapa tehdä sähköä?',
    about: 'Kokeile tuulta ja vettä, vertaa voimaloita ja kokoa oma sähköseos. Katso, mitä kasvihuonekaasut tekevät.',
    steps: [
      { id: 'tuuli', title: 'Mitä tapahtuu, kun tuuli voimistuu?' },
      { id: 'vesi', title: 'Kuinka suuri on vesivoimalan teho?' },
      { id: 'maara', title: 'Kuinka monta tuulivoimalaa korvaa ydinvoimalan?' },
      { id: 'seos', title: 'Miten päästöt saa pieniksi?' },
      { id: 'kasvihuone', title: 'Miksi ilmakehä lämmittää Maata?' },
      { id: 'auto', title: 'Onko sähköauto päästötön?' },
    ],
    version: 1,
    needs: ['fy2-hyotysuhde'],
  },
  {
    id: 'fy3-tyo',
    module: 'fy3',
    slug: 'tyo',
    code: '3.1',
    title: 'Milloin voima tekee työtä?',
    about: 'Käännä voimaa ja vedä pulkkaa vinolla köydellä. Laske työ kaavalla ja kuvaajan pinta-alasta.',
    steps: [
      { id: 'jousi', title: 'Mitä jousivaaka mittaa?' },
      { id: 'suunta', title: 'Mihin suuntaan voiman pitää osoittaa?' },
      { id: 'koysi', title: 'Kuinka suuren työn vino köysi tekee?' },
      { id: 'ala', title: 'Entä jos voima muuttuu matkalla?' },
      { id: 'luiska', title: 'Säästääkö luiska työtä?' },
      { id: 'pyora', title: 'Kuinka suuri teho pyöräilijällä on?' },
    ],
    version: 1,
    needs: ['fy2-energia'],
  },
  {
    id: 'fy3-paine',
    module: 'fy3',
    slug: 'paine',
    code: '3.2',
    title: 'Mitä lämpötila ja paine kertovat?',
    about: 'Punnitse astioita, jäähdytä kaasua ja seiso lumella. Laske sitten anturi veteen ja mittaa paine.',
    steps: [
      { id: 'systeemi', title: 'Mikä pääsee rajan yli?' },
      { id: 'lampotila', title: 'Mitä lämpötila kertoo?' },
      { id: 'paine', title: 'Miksi lumikenkä ei uppoa?' },
      { id: 'purkki', title: 'Miksi purkin kansi on tiukassa?' },
      { id: 'astiat', title: 'Missä astiassa paine on suurin?' },
      { id: 'syvyys', title: 'Miten paine kasvaa, kun sukellat?' },
    ],
    version: 1,
    needs: ['fy3-tyo'],
  },
  {
    id: 'fy3-sisaenergia',
    module: 'fy3',
    slug: 'sisaenergia',
    code: '3.3',
    title: 'Miten sisäenergia muuttuu?',
    about: 'Puristat ilmaa, suojaat kahvikupin ja käynnistät lämpövoimakoneen. Laske, mihin energia menee.',
    steps: [
      { id: 'pumppu', title: 'Miksi pumppu kuumenee?' },
      { id: 'saldo', title: 'Paljonko energiaa kaasuun jää?' },
      { id: 'kuppi', title: 'Miten kahvi pysyy kuumana?' },
      { id: 'suunta', title: 'Mihin suuntaan lämpö siirtyy?' },
      { id: 'kone', title: 'Miksi moottori tarvitsee jäähdytyksen?' },
      { id: 'talo', title: 'Miten pumppu lämmittää talon?' },
    ],
    version: 1,
    needs: ['fy3-tyo', 'fy3-paine'],
  },
  {
    id: 'fy3-olomuoto',
    module: 'fy3',
    slug: 'olomuoto',
    code: '3.4',
    title: 'Miksi jää ei lämpene, kun se sulaa?',
    about: 'Lämmitä vettä ja hiekkaa, sulata jäätä ja selvitä, mitä metallia pala on. Laske, minne lämpö menee.',
    steps: [
      { id: 'hiekka', title: 'Miksi hiekka kuumenee ennen vettä?' },
      { id: 'sulaminen', title: 'Mitä mittari näyttää, kun jää sulaa?' },
      { id: 'hoyry', title: 'Mikä kuluttaa eniten energiaa?' },
      { id: 'metalli', title: 'Mitä metallia pala on?' },
      { id: 'kiehuminen', title: 'Voiko vesi kiehua 60 asteessa?' },
      { id: 'juoma', title: 'Kuinka paljon jäätä tarvitaan?' },
    ],
    version: 1,
    needs: ['fy3-paine'],
  },
  {
    id: 'fy3-laajeneminen',
    module: 'fy3',
    slug: 'laajeneminen',
    code: '3.5',
    title: 'Miten lämpö muuttaa kokoa?',
    about: 'Mittaa, kuinka metalli pitenee. Suunnittele sillan rako, säädä tuuletin ja selvitä, miksi järvi jäätyy pinnalta.',
    steps: [
      { id: 'tanko', title: 'Kuinka paljon tanko pitenee?' },
      { id: 'silta', title: 'Kuinka leveän raon silta tarvitsee?' },
      { id: 'liuska', title: 'Mihin suuntaan liuska taipuu?' },
      { id: 'reika', title: 'Mitä reiälle tapahtuu?' },
      { id: 'bensa', title: 'Miksi täysi tankki valuu yli?' },
      { id: 'jarvi', title: 'Miksi järvi jäätyy pinnalta?' },
    ],
    version: 1,
    needs: ['fy3-paine'],
  },
  {
    id: 'fy3-kaasu',
    module: 'fy3',
    slug: 'kaasu',
    code: '3.6',
    title: 'Mitä kaasu tekee, kun se lämpenee tai puristuu?',
    about: 'Purista ilmaa ruiskussa, etsi absoluuttinen nollapiste ja nosta sääpallo taivaalle. Laske paine, tilavuus ja ainemäärä.',
    steps: [
      { id: 'ruisku', title: 'Mitä paine tekee, kun tila pienenee?' },
      { id: 'pullo', title: 'Missä lämpötilassa paine loppuisi?' },
      { id: 'pallo', title: 'Kuinka pieneksi pallo menee?' },
      { id: 'kuvaaja', title: 'Mitä pV-kuvaaja kertoo?' },
      { id: 'rengas', title: 'Kuinka paljon ilmaa renkaassa on?' },
      { id: 'saapallo', title: 'Miksi sääpallo puhkeaa?' },
    ],
    version: 1,
    needs: ['fy3-paine'],
  },
  {
    id: 'fy4-auto',
    module: 'fy4',
    slug: 'auto',
    code: '4.1',
    title: 'Miten auto liikkuu?',
    about: 'Aja autoa ja katso, miten paikka ja nopeus piirtyvät kuvaajiin. Lue niistä kiihtyvyys ja matka.',
    steps: [
      { id: 'tasainen', title: 'Miltä tasainen liike näyttää?' },
      { id: 'kiihtyva', title: 'Mitä kuvaajille tapahtuu, kun auto kiihtyy?' },
      { id: 'jarrutus', title: 'Miltä jarrutus näyttää?' },
      { id: 'pinta-ala', title: 'Kuinka pitkä matka on?' },
      { id: 'kolme', title: 'Mitä bussi tekee pysäkkien välillä?' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy4-tyonto',
    module: 'fy4',
    slug: 'tyonto',
    code: '4.2',
    title: 'Kumpi työntää kovempaa?',
    about: 'Anna kahden vaunun työntää toisensa liikkeelle. Vertaa voimia, massoja ja kiihtyvyyksiä.',
    steps: [
      { id: 'voimat', title: 'Kumpaan vaunuun vaikuttaa suurempi voima?' },
      { id: 'kiihtyvyydet', title: 'Miksi vaunut lähtevät eri vauhdilla?' },
      { id: 'massat', title: 'Miten massa vaikuttaa?' },
      { id: 'irti', title: 'Mitä tapahtuu, kun jousi ei enää työnnä?' },
      { id: 'parit', title: 'Mikä on voiman vastavoima?' },
      { id: 'uusi', title: 'Entä jäällä?' },
    ],
    version: 1,
    needs: ['fy4-auto'],
  },
  {
    id: 'fy4-kelkka',
    module: 'fy4',
    slug: 'kelkka',
    code: '4.3',
    title: 'Mihin suuntaan kelkka kiihtyy?',
    about: 'Vedä kelkkaa vinolla narulla. Piirrä voimat, jaa vetovoima osiin ja laske kiihtyvyys ja tukivoima.',
    steps: [
      { id: 'voimat', title: 'Mitkä voimat vaikuttavat kelkkaan?' },
      { id: 'jako', title: 'Miten vino voima jaetaan osiin?' },
      { id: 'vaaka', title: 'Kuinka suuri kiihtyvyys on?' },
      { id: 'pysty', title: 'Kuinka suuri tukivoima on?' },
      { id: 'vaakasuora', title: 'Mitä muuttuu, jos naru on vaakasuorassa?' },
    ],
    version: 1,
    needs: ['fy4-tyonto'],
  },
  {
    id: 'fy4-kitka',
    module: 'fy4',
    slug: 'kitka',
    code: '4.4',
    title: 'Miksi laatikko ei vielä liiku?',
    about: 'Vedä laatikkoa yhä kovempaa. Katso, miten kitka kasvaa ja milloin laatikko lähtee liukumaan.',
    steps: [
      { id: 'lepo', title: 'Kuinka suuri kitka on, kun laatikko ei liiku?' },
      { id: 'huippu', title: 'Milloin laatikko lähtee liikkeelle?' },
      { id: 'kertoimet', title: 'Kuinka hyvin pinnat tarttuvat toisiinsa?' },
      { id: 'liuku', title: 'Mikä voima pitää laatikon tasaisessa vauhdissa?' },
      { id: 'pinta', title: 'Mitä muuttuu, kun pinta vaihtuu?' },
    ],
    version: 1,
    needs: ['fy4-kelkka'],
  },
  {
    id: 'fy4-energia',
    module: 'fy4',
    slug: 'energia',
    code: '4.5',
    title: 'Milloin mekaaninen energia säilyy?',
    about: 'Seuraa skeittaajaa kulhossa, mittaa kitkan työ ja soita kelloa jousella. Vertaa energiaa alussa ja lopussa.',
    steps: [
      { id: 'kulho', title: 'Missä energiat ovat yhtä suuret?' },
      { id: 'radat', title: 'Mikä pallo on maalissa nopein?' },
      { id: 'kitka', title: 'Kuinka paljon kitka vie?' },
      { id: 'jousi', title: 'Kuinka korkealle jousi työntää?' },
      { id: 'jarrutus', title: 'Miksi jarrutusmatka kasvaa nopeasti?' },
    ],
    version: 1,
    needs: ['fy3-tyo'],
  },
  {
    id: 'fy4-tormays',
    module: 'fy4',
    slug: 'tormays',
    code: '4.6',
    title: 'Mitä törmäyksessä säilyy?',
    about: 'Jarruta autoa ja pyöräilijää, vertaa kojelautaa ja turvatyynyä ja törmäytä vaunuja ilmaradalla. Mittaa lopuksi savipallon nopeus.',
    steps: [
      { id: 'liikemaara', title: 'Kumpi on vaikeampi pysäyttää?' },
      { id: 'tyyny', title: 'Miten turvatyyny pienentää voimaa?' },
      { id: 'seina', title: 'Kuinka paljon liikemäärä muuttuu?' },
      { id: 'vaunut', title: 'Mikä säilyy törmäyksessä?' },
      { id: 'nolla', title: 'Miten vaunut saa pysähtymään?' },
      { id: 'heiluri', title: 'Kuinka nopea savipallo oli?' },
    ],
    version: 1,
    needs: ['fy4-tyonto', 'fy4-energia'],
  },
  {
    id: 'fy5-kaarteessa',
    module: 'fy5',
    slug: 'kaarteessa',
    code: '5.2',
    title: 'Pysyykö auto kaarteessa?',
    about: 'Muuta auton vauhtia, kaarteen sädettä ja tien pintaa. Etsi raja, jolla pito loppuu.',
    steps: [
      { id: 'suunta', title: 'Mihin auto jatkaa, jos pito katoaa kokonaan?' },
      { id: 'kiihtyvyys', title: 'Mihin kiihtyvyys osoittaa?' },
      { id: 'kitka', title: 'Mikä voima kääntää auton?' },
      { id: 'vauhti', title: 'Mitä tapahtuu, kun vauhti kaksinkertaistuu?' },
      { id: 'raja', title: 'Etsi suurin mahdollinen vauhti.' },
      { id: 'sade', title: 'Mitä muuttuu, jos kaarteen säde kaksinkertaistuu?' },
    ],
    version: 1,
    needs: ['fy4-kitka'],
  },
  {
    id: 'fy6-mittarit',
    module: 'fy6',
    slug: 'mittarit',
    code: '6.1',
    title: 'Mitä mittari näyttää?',
    about: 'Kytke virtamittari ja jännitemittari, lue lukemat ja korjaa väärä kytkentä.',
    steps: [
      { id: 'piiri', title: 'Miksi lamppu ei pala?' },
      { id: 'virta', title: 'Miten virta mitataan?' },
      { id: 'jannite', title: 'Miten jännite mitataan?' },
      { id: 'resistanssit', title: 'Millainen on hyvä mittari?' },
      { id: 'vika', title: 'Mikä kytkennässä on vialla?' },
      { id: 'uusi', title: 'Mittaa uusi piiri.' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy6-ohmin-laki',
    module: 'fy6',
    slug: 'ohmin-laki',
    code: '6.1',
    title: 'Miten virta riippuu jännitteestä?',
    about: 'Mittaa vastuksen ja lampun virta eri jännitteillä. Piirrä kuvaaja, lue siitä resistanssi ja ennusta.',
    steps: [
      { id: 'mittaa', title: 'Mitä virralle tapahtuu, kun jännite kasvaa?' },
      { id: 'suora', title: 'Mitä suora kertoo vastuksesta?' },
      { id: 'ennuste', title: 'Voiko virran laskea etukäteen?' },
      { id: 'lamppu', title: 'Noudattaako lamppu Ohmin lakia?' },
      { id: 'kuuma', title: 'Miksi lampun kuvaaja kaartuu?' },
      { id: 'kumpi', title: 'Kumpi komponentti on vastus?' },
    ],
    version: 1,
    needs: ['fy6-mittarit'],
  },
  {
    id: 'fy6-virran-jako',
    module: 'fy6',
    slug: 'virran-jako',
    code: '6.3',
    title: 'Miten virta jakautuu?',
    about: 'Kytke vastuksia sarjaan ja rinnan. Mittaa virrat ja jännitteet, katkaise haara ja ennusta, mitä tapahtuu.',
    steps: [
      { id: 'sarja', title: 'Miten jännite jakautuu sarjassa?' },
      { id: 'rinnan', title: 'Mitä tapahtuu, kun vastus lisätään rinnalle?' },
      { id: 'solmu', title: 'Mihin virta menee solmussa?' },
      { id: 'suunta', title: 'Mihin suuntaan viimeinen virta kulkee?' },
      { id: 'katkos', title: 'Mitä tapahtuu, kun yksi haara katkeaa?' },
      { id: 'lamput', title: 'Mikä lamppu palaa kirkkaimmin?' },
    ],
    version: 1,
    needs: ['fy6-ohmin-laki'],
  },
  {
    id: 'fy6-lampo',
    module: 'fy6',
    slug: 'lampo',
    code: '6.2',
    title: 'Miksi vastus lämpenee?',
    about: 'Lämmitä vettä vastuksella. Selvitä, miten virta, resistanssi ja aika vaikuttavat lämmön määrään.',
    steps: [
      { id: 'teho', title: 'Kuinka nopeasti energiaa muuttuu lämmöksi?' },
      { id: 'energia', title: 'Mikä ero on teholla ja energialla?' },
      { id: 'nelio', title: 'Mitä teholle tapahtuu, kun virta kaksinkertaistuu?' },
      { id: 'kuvaaja', title: 'Miten resistanssi luetaan kuvaajasta?' },
      { id: 'johto', title: 'Miksi vastus kuumenee, mutta johto ei?' },
      { id: 'aika', title: 'Kuinka kauan virran pitää kulkea?' },
    ],
    version: 1,
    needs: ['fy6-virran-jako'],
  },
]

/** What the first visit is offered: it shows best what the lessons are like, and it needs nothing before it. */
export const FIRST = 'fy4-auto'
/** Of the lessons still `open`, the one that comes after another; from the start again after the last one. */
export const nextOf = (open: LessonMeta[], after: LessonMeta) => open.find((l) => LESSONS.indexOf(l) > LESSONS.indexOf(after)) ?? open[0]

/** The last stop of every lesson: a free experiment and what to remember. */
export const END = 'lopuksi'

const byId = new Map(LESSONS.map((l) => [l.id, l]))
export const lessonById = (id: string | undefined) => (id === undefined ? undefined : byId.get(id))
export const lessonAt = (module: string | undefined, slug: string | undefined) => LESSONS.find((l) => l.module === module && l.slug === slug)
export const lessonUrl = (l: LessonMeta, step?: string) => `/sim/${l.module}/${l.slug}${step ? `/${step}` : ''}`
export const isStop = (l: LessonMeta, step: string) => step === END || l.steps.some((s) => s.id === step)
