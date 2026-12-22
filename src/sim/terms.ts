import type { Term } from './types'

/** The words of every lesson: explained in the lesson, and found by the search on the simulations page. */
export const TERMS: Record<string, Record<string, Term>> = {
  'fy5-kaarteessa': {
    kaarre: { fi: 'kaarre', en: 'bend', say: 'Kohta, jossa tie kääntyy. Sama kuin mutka.' },
    vauhti: { fi: 'vauhti', en: 'speed', say: 'Nopeuden suuruus. Vauhti ei kerro suuntaa.' },
    pito: { fi: 'pito', en: 'grip', say: 'Kertoo, kuinka hyvin rengas tarttuu tiehen.' },
    tangentti: { fi: 'tangentti', en: 'tangent', say: 'Suora, joka koskettaa ympyrää yhdessä pisteessä.' },
    nopeus: { fi: 'nopeus', en: 'velocity', say: 'Kertoo, kuinka nopeasti ja mihin suuntaan auto liikkuu.' },
    kiihtyvyys: { fi: 'kiihtyvyys', en: 'acceleration', say: 'Nopeuden muutos sekunnissa. Myös suunnan muutos on nopeuden muutos.' },
    normaalikiihtyvyys: { fi: 'normaalikiihtyvyys', en: 'centripetal acceleration', say: 'Kiihtyvyys kohti ympyrän keskipistettä.' },
    paino: { fi: 'paino', en: 'weight', say: 'Voima, jolla Maa vetää kappaletta.' },
    tukivoima: { fi: 'tukivoima', en: 'normal force', say: 'Pinnan voima. Se on kohtisuorassa pintaa vastaan.' },
    lepokitka: { fi: 'lepokitka', en: 'static friction', say: 'Kitka, kun pinnat eivät liu’u toisiaan vasten. Se estää rengasta liukumasta sivulle.' },
    säde: { fi: 'säde', en: 'radius', say: 'Etäisyys ympyrän keskipisteestä kaarteeseen.' },
    'täysi lepokitka': { fi: 'täysi lepokitka', en: 'maximum static friction', say: 'Lepokitkan suurin arvo. Jos tarvitaan enemmän, pinnat alkavat liukua.' },
    lepokitkakerroin: { fi: 'lepokitkakerroin', en: 'coefficient of static friction', say: 'Luku, joka kertoo, kuinka hyvin kaksi pintaa tarttuu toisiinsa. Sillä ei ole yksikköä.' },
  },
  'fy6-mittarit': {
    paristo: { fi: 'paristo', en: 'battery', say: 'Antaa piirille jännitteen. Sillä on plusnapa ja miinusnapa.' },
    sähkövirta: { fi: 'sähkövirta', en: 'electric current', say: 'Kertoo, kuinka paljon varausta kulkee sekunnissa. Yksikkö on ampeeri (A).' },
    virtapiiri: { fi: 'virtapiiri', en: 'electric circuit', say: 'Suljettu reitti, jota pitkin sähkövirta kulkee.' },
    virtamittari: { fi: 'virtamittari', en: 'ammeter', say: 'Mittaa virran, joka kulkee mittarin läpi. Toinen nimi: ampeerimittari.' },
    sarjaan: { fi: 'sarjaan', en: 'in series', say: 'Peräkkäin samaan silmukkaan. Sama virta kulkee kaikkien osien läpi.' },
    jännitemittari: { fi: 'jännitemittari', en: 'voltmeter', say: 'Mittaa jännitteen kahden pisteen välillä. Toinen nimi: volttimittari.' },
    jännite: { fi: 'jännite', en: 'voltage', say: 'Kertoo, kuinka paljon energiaa yksi coulombi saa tai luovuttaa kahden pisteen välillä. Yksikkö on voltti (V).' },
    rinnan: { fi: 'rinnan', en: 'in parallel', say: 'Vierekkäin samojen kahden pisteen välissä.' },
    resistanssi: { fi: 'resistanssi', en: 'resistance', say: 'Kertoo, kuinka paljon osa vastustaa virtaa. Yksikkö on ohmi (Ω).' },
    vastus: { fi: 'vastus', en: 'resistor', say: 'Osa, jolla on tietty resistanssi.' },
  },
}
