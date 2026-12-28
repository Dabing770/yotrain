import type { Question } from '../data'
import type { Settings } from '../store'
import { translate } from '../i18n'
import type { Pictures } from './deepseek'

/**
 * An exercise of Calculus for the AI: a picture of it, cut out of the reader's own PDF, and one of the answer at the back.
 * The text in the PDF is of no use: most signs of its formulas come out as other characters. So without a model that sees
 * pictures there is nothing to grade by, and this says so instead of letting the AI guess.
 * undefined for every question that has a text.
 */
export async function printedQuestion(q: Question, settings: Settings) {
  if (!q.places) return undefined
  if (!settings.visionModel.trim()) throw new Error(translate(settings.lang, 'calcNeedsVision'))
  const { NoBook, piecesImage } = await import('./pdf')
  try {
    const question = [await piecesImage(q.places)]
    if (q.answerPlaces) question.push(await piecesImage(q.answerPlaces))
    const pictures: Pick<Pictures, 'question' | 'questionTotal' | 'questionLabels' | 'required'> = {
      question,
      questionTotal: question.length,
      questionLabels: ['the exercise as printed in the book, with the instruction it stands under', 'the answer at the back of the book (not work of the student)'],
      required: true,
    }
    return {
      md: `The exercise is in the picture [kuva Q1], as it is printed in the book: first the instruction for a group of exercises, if there is one, then the exercise with its number (${q.number}), its figures and what goes with it. Read it carefully.`,
      answer: q.answerPlaces && (q.id === 'calc-2-2-19' ? 'The number printed as 9 in Q2 is a typo for 19. ' : '') + 'The answer printed at the back of the book is in the picture [kuva Q2]. It gives results only, without the working. Abbreviations it uses may be explained at its end; C means convergent and D divergent.',
      pictures,
    }
  } catch (e) {
    throw e instanceof NoBook ? new Error(translate(settings.lang, 'calcNeedsFile')) : e
  }
}
