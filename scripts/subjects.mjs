// The subjects of the site and where their exam notes live.
// Maths ids have no prefix ("2026-kevat"): every stored record of the site uses them.
export const SUBJECTS = {
  ma: {
    src: 'C:/notes/Matematiikka/YO-kokeet',
    prefix: '',
    viewerCode: /(\d{4}-\d{2}-\d{2}_M_fi)/,
    // Yle's copy first; YTL's server only when Yle's has no grading instructions
    ytlFirst: false,
  },
  fy: {
    src: 'C:/notes/Fysiikka/YO-kokeet',
    prefix: 'fy-',
    viewerCode: /(\d{4}-\d{2}-\d{2}_FY_fi)/,
    // YTL's server has the final instructions, Yle's copy the preliminary ones
    ytlFirst: true,
  },
}
/** Basic physics exercises by course module; not exam questions. What one is worth (★, ★★, ★★★) is the site's own choice. */
export const PRACTICE = {
  src: 'C:/notes/Fysiikka/Tehtävät',
  prefix: 'fy-harj-',
  points: { 1: 3, 2: 6, 3: 9 },
}
/** Chinese characters and full-width punctuation: must not be left in what a solution shows */
export const CJK = /[\u3000-\u9fff\uff00-\uffef]/
export const SEASON_ID = { Kevät: 'kevat', Syksy: 'syksy' }
