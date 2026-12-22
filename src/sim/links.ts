/**
 * Which simulation goes with which basic exercise, both ways. scripts/check-data.mjs compares every line with the
 * lessons and the questions, by number and name, and stops the build when one no longer fits.
 *
 * Only plain data and types here, for that script.
 */
export type SimLink = {
  lesson: string
  /** where to look it up when the exercise is hard */
  step: string
  /** the step after which the lesson offers the exercise; none: at the end */
  after?: string
  code: string
  examId: string
  questionId: string
  number: number
  title: string
}

const q = (lesson: string, step: string, code: string, number: number, title: string, after?: string): SimLink => {
  const examId = `fy-harj-${code.replace('.', '-')}`
  return { lesson, step, ...(after ? { after } : {}), code, examId, questionId: `${examId}-${number}`, number, title }
}

export const LINKS: SimLink[] = [
  q('fy1-mittakaava', 'neliot', '1.1', 2, 'Yksikkömuunnoksia', 'neliot'),
  q('fy1-mittakaava', 'tiheys', '1.1', 6, 'Kiven tiheys', 'tiheys'),
  q('fy1-mittakaava', 'kuu', '1.1', 7, 'Pienoismalli avaruudesta'),
  q('fy1-mittaus', 'viivain', '1.2', 1, 'Viivaimen lukeminen', 'viivain'),
  q('fy1-mittaus', 'vaaka', '1.2', 4, 'Millainen virhe?', 'vaaka'),
  q('fy1-mittaus', 'kymmenen', '1.2', 5, 'Heilurin jaksonaika'),
  q('fy1-mittaus', 'koe', '1.2', 8, 'Suunnittele tutkimus'),
  q('fy1-malli', 'suora', '1.3', 3, 'Tiheys kuvaajasta', 'suora'),
  q('fy1-malli', 'ennuste', '1.3', 5, 'Kynttilän palaminen'),
  q('fy1-malli', 'kayra', '1.3', 8, 'Putoava kuula'),
  q('fy2-energia', 'ketju', '2.1', 2, 'Energiaketjut', 'ketju'),
  q('fy2-energia', 'korkeus', '2.1', 3, 'Reppu ylös portaita', 'korkeus'),
  q('fy2-energia', 'nopeus', '2.1', 4, 'Nopeus ja liike-energia', 'nopeus'),
  q('fy2-energia', 'rata', '2.1', 5, 'Vuoristorata'),
  q('fy2-energia', 'voimala', '2.1', 7, 'Lampun energiavirrat'),
  q('fy2-energia', 'pallo', '2.1', 8, 'Pomppiva pallo'),
  q('fy2-hyotysuhde', 'kwh', '2.2', 1, 'Vedenkeitin', 'kwh'),
  q('fy2-hyotysuhde', 'kwh', '2.2', 2, 'Lampun vaihto'),
  q('fy2-hyotysuhde', 'nosturi', '2.2', 3, 'Nosturin hyötysuhde', 'nosturi'),
  q('fy2-hyotysuhde', 'kaupunki', '2.2', 4, 'Kodin sähkönkulutus'),
  q('fy2-hyotysuhde', 'linja', '2.2', 6, 'Miksi suuri siirtojännite?', 'linja'),
  q('fy2-hyotysuhde', 'ketju', '2.2', 7, 'Hyötysuhteiden ketju', 'ketju'),
  q('fy2-tuotanto', 'seos', '2.3', 1, 'Uusiutuva vai uusiutumaton?', 'seos'),
  q('fy2-tuotanto', 'maara', '2.3', 2, 'Voimaloiden suuruusluokkia', 'maara'),
  q('fy2-tuotanto', 'seos', '2.3', 3, 'Sähköntuotanto diagrammista'),
  q('fy2-tuotanto', 'vesi', '2.3', 5, 'Vesivoimala', 'vesi'),
  q('fy2-tuotanto', 'kasvihuone', '2.3', 7, 'Kasvihuoneilmiö', 'kasvihuone'),
  q('fy2-tuotanto', 'auto', '2.3', 8, 'Onko sähköauto päästötön?'),
  q('fy3-tyo', 'jousi', '3.1', 1, 'Paino', 'jousi'),
  q('fy3-tyo', 'suunta', '3.1', 3, 'Tekeekö voima työtä?', 'suunta'),
  q('fy3-tyo', 'koysi', '3.1', 4, 'Vetoköysi viistosti', 'koysi'),
  q('fy3-tyo', 'ala', '3.1', 5, 'Voima matkan funktiona', 'ala'),
  q('fy3-tyo', 'pyora', '3.1', 6, 'Nostotyö ja teho'),
  q('fy3-tyo', 'luiska', '3.1', 8, 'Luiska vai suora nosto?'),
  q('fy3-paine', 'systeemi', '3.2', 1, 'Systeemin tyyppi', 'systeemi'),
  q('fy3-paine', 'lampotila', '3.2', 2, 'Lämpötila-asteikot', 'lampotila'),
  q('fy3-paine', 'paine', '3.2', 3, 'Tiiliskiven paine', 'paine'),
  q('fy3-paine', 'astiat', '3.2', 6, 'Kolme astiaa', 'astiat'),
  q('fy3-paine', 'syvyys', '3.2', 4, 'Sukeltaja'),
  q('fy3-paine', 'syvyys', '3.2', 5, 'Paine syvyyden funktiona', 'syvyys'),
  q('fy3-sisaenergia', 'pumppu', '3.3', 4, 'Pyöräpumppu', 'pumppu'),
  q('fy3-sisaenergia', 'saldo', '3.3', 2, 'Ensimmäinen pääsääntö', 'saldo'),
  q('fy3-sisaenergia', 'kuppi', '3.3', 1, 'Miten lämpö siirtyy?', 'kuppi'),
  q('fy3-sisaenergia', 'suunta', '3.3', 3, 'Oikein vai väärin?', 'suunta'),
  q('fy3-sisaenergia', 'kone', '3.3', 5, 'Lämpövoimakone', 'kone'),
  q('fy3-sisaenergia', 'talo', '3.3', 6, 'Ilmalämpöpumppu', 'talo'),
  q('fy3-sisaenergia', 'kone', '3.3', 8, 'Auton moottori'),
  q('fy3-olomuoto', 'hiekka', '3.4', 2, 'Hiekka ja vesi', 'hiekka'),
  q('fy3-olomuoto', 'hiekka', '3.4', 1, 'Veden lämmitys'),
  q('fy3-olomuoto', 'sulaminen', '3.4', 4, 'Lämpenemiskäyrä', 'sulaminen'),
  q('fy3-olomuoto', 'sulaminen', '3.4', 3, 'Jään sulattaminen'),
  q('fy3-olomuoto', 'hoyry', '3.4', 7, 'Höyryn ja veden palovammat', 'hoyry'),
  q('fy3-olomuoto', 'metalli', '3.4', 5, 'Kylmä maito kuumaan kahviin', 'metalli'),
  q('fy3-olomuoto', 'juoma', '3.4', 8, 'Jäitä juomaan', 'juoma'),
  q('fy3-laajeneminen', 'tanko', '3.5', 6, 'Kerroin mittauksista', 'tanko'),
  q('fy3-laajeneminen', 'silta', '3.5', 1, 'Silta kesällä', 'silta'),
  q('fy3-laajeneminen', 'silta', '3.5', 7, 'Rataraiteet'),
  q('fy3-laajeneminen', 'liuska', '3.5', 4, 'Kaksoismetalli', 'liuska'),
  q('fy3-laajeneminen', 'reika', '3.5', 3, 'Reikä levyssä', 'reika'),
  q('fy3-laajeneminen', 'reika', '3.5', 8, 'Renkaan sovittaminen akselille'),
  q('fy3-laajeneminen', 'bensa', '3.5', 5, 'Bensatankki', 'bensa'),
  q('fy3-laajeneminen', 'jarvi', '3.5', 2, 'Selitä arjen ilmiöt'),
  q('fy3-kaasu', 'ruisku', '3.6', 1, 'Ruisku', 'ruisku'),
  q('fy3-kaasu', 'pullo', '3.6', 6, 'Absoluuttisen nollapisteen määritys', 'pullo'),
  q('fy3-kaasu', 'pallo', '3.6', 3, 'Ilmapallo pakastimessa', 'pallo'),
  q('fy3-kaasu', 'kuvaaja', '3.6', 2, 'Nimeä tilanmuutos', 'kuvaaja'),
  q('fy3-kaasu', 'rengas', '3.6', 4, 'Auton rengas', 'rengas'),
  q('fy3-kaasu', 'rengas', '3.6', 5, 'Kaasun ainemäärä'),
  q('fy3-kaasu', 'saapallo', '3.6', 7, 'Säähavaintopallo', 'saapallo'),
  q('fy3-kaasu', 'saapallo', '3.6', 8, 'Kuumailmapallo'),
  q('fy4-auto', 'kolme', '4.1', 4, 'Nopeuden kuvaaja'),
  q('fy4-tyonto', 'voimat', '4.2', 5, 'Luistelijat'),
  q('fy4-kelkka', 'vaaka', '4.3', 7, 'Kelkan veto'),
  q('fy4-kitka', 'huippu', '4.4', 4, 'Kitka vetovoiman funktiona'),
  q('fy4-energia', 'kulho', '4.5', 4, 'Energiat korkeuden funktiona', 'kulho'),
  q('fy4-energia', 'kulho', '4.5', 3, 'Heilurin energiat'),
  q('fy4-energia', 'radat', '4.5', 1, 'Omena puusta', 'radat'),
  q('fy4-energia', 'kitka', '4.5', 8, 'Skeittaaja rampilla', 'kitka'),
  q('fy4-energia', 'kitka', '4.5', 5, 'Pyöräilijä mäessä'),
  q('fy4-energia', 'kitka', '4.5', 2, 'Säilyykö mekaaninen energia?'),
  q('fy4-energia', 'jarrutus', '4.5', 6, 'Jarrutustyö', 'jarrutus'),
  q('fy4-tormays', 'liikemaara', '4.6', 1, 'Liikemäärien vertailu', 'liikemaara'),
  q('fy4-tormays', 'tyyny', '4.6', 3, 'Miksi turvatyyny auttaa?', 'tyyny'),
  q('fy4-tormays', 'tyyny', '4.6', 2, 'Impulssi potkussa'),
  q('fy4-tormays', 'seina', '4.6', 7, 'Pallo seinään', 'seina'),
  q('fy4-tormays', 'seina', '4.6', 5, 'Voima ajan funktiona'),
  q('fy4-tormays', 'vaunut', '4.6', 4, 'Junanvaunut', 'vaunut'),
  q('fy4-tormays', 'vaunut', '4.6', 8, 'Kimmoisa vai kimmoton?'),
  q('fy4-tormays', 'nolla', '4.6', 6, 'Hyppy veneestä', 'nolla'),
  q('fy5-momentti', 'avain', '5.1', 1, 'Mutterin avaaminen', 'avain'),
  q('fy5-momentti', 'avain', '5.1', 2, 'Ovenkahvan paikka'),
  q('fy5-momentti', 'varsi', '5.1', 5, 'Vino voima', 'varsi'),
  q('fy5-momentti', 'keinulauta', '5.1', 3, 'Keinulauta', 'keinulauta'),
  q('fy5-momentti', 'lankku', '5.1', 4, 'Lankku kahden tuen varassa', 'lankku'),
  q('fy5-momentti', 'lankku', '5.1', 8, 'Ponnahduslauta'),
  q('fy5-momentti', 'lankku', '5.1', 6, 'Hauislihas'),
  q('fy5-momentti', 'kaatuminen', '5.1', 7, 'Milloin kappale kaatuu?', 'kaatuminen'),
  q('fy5-kaarteessa', 'kitka', '5.2', 4, 'Auto kaarteessa'),
  q('fy5-kaarteessa', 'vauhti', '5.2', 7, 'Voima nopeuden neliön funktiona', 'vauhti'),
  q('fy5-planeetat', 'etaisyys', '5.3', 2, 'Etäisyyden vaikutus', 'etaisyys'),
  q('fy5-planeetat', 'etaisyys', '5.3', 1, 'Kahden ihmisen vetovoima'),
  q('fy5-planeetat', 'laukaisu', '5.3', 4, 'ISS:n nopeus', 'laukaisu'),
  q('fy5-planeetat', 'laukaisu', '5.3', 8, 'Geostationaarinen satelliitti'),
  q('fy5-planeetat', 'leijuminen', '5.3', 3, 'Painottomuus avaruusasemalla', 'leijuminen'),
  q('fy5-planeetat', 'punnitus', '5.3', 7, 'Jupiterin massa kuista', 'punnitus'),
  q('fy5-planeetat', 'punnitus', '5.3', 5, 'Auringon massa'),
  q('fy5-planeetat', 'komeetta', '5.3', 6, 'Komeetan rata', 'komeetta'),
  q('fy5-varahtely', 'kuvaaja', '5.4', 1, 'Värähtelyn kuvaaja', 'kuvaaja'),
  q('fy5-varahtely', 'voima', '5.4', 6, 'Voima venymän funktiona', 'voima'),
  q('fy5-varahtely', 'voima', '5.4', 2, 'Jousivakio'),
  q('fy5-varahtely', 'jakso', '5.4', 4, 'Jousivärähtelijä', 'jakso'),
  q('fy5-varahtely', 'jakso', '5.4', 3, 'Sekuntiheiluri'),
  q('fy5-varahtely', 'energia', '5.4', 7, 'Nopeus ja kiihtyvyys värähtelyssä', 'energia'),
  q('fy5-varahtely', 'energia', '5.4', 5, 'Jousipyssy'),
  q('fy5-varahtely', 'resonanssi', '5.4', 8, 'Putoamiskiihtyvyys heilurilla', 'resonanssi'),
  q('fy6-mittarit', 'virta', '6.1', 3, 'Mittarit piirissä'),
  q('fy6-ohmin-laki', 'ennuste', '6.1', 2, 'Lämmitysvastus', 'ennuste'),
  q('fy6-ohmin-laki', 'lamppu', '6.1', 4, 'Kaksi komponenttia'),
  q('fy6-virran-jako', 'suunta', '6.3', 5, 'Virrat solmussa', 'suunta'),
  q('fy6-virran-jako', 'lamput', '6.3', 3, 'Kolme lamppua'),
  q('fy6-lampo', 'kuvaaja', '6.2', 7, 'Teho virran funktiona', 'kuvaaja'),
  q('fy6-lampo', 'nelio', '6.2', 5, 'Lamppu väärässä jännitteessä'),
  q('fy6-lampo', 'johto', '6.2', 8, 'Jatkojohtokela'),
]

/** The simulation for one exercise. */
export const linkFor = (questionId: string) => LINKS.find((x) => x.questionId === questionId)
/** The exercises a lesson offers after a step, or at its end. */
export const linksAfter = (lesson: string, step?: string) => LINKS.filter((x) => x.lesson === lesson && x.after === step)
