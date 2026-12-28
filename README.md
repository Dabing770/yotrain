# Yotrain

Practise Finnish matriculation exam (YO) questions in advanced mathematics (pitkä matematiikka) and physics (fysiikka), 2019–2026, in the browser.

- 32 exams, 384 questions (maths 16/208, physics 16/176) with their pictures and videos, formulas rendered with KaTeX (checked at build time: any formula KaTeX cannot render fails the build).
- Physics also has a group of basic exercises, "Fysiikka harjoitus": 48 topics from modules FY1–FY8, 384 exercises with solutions in Finnish, 112 pictures. They are written with AI, not exam questions, and stay out of the exam statistics, recommendations and mocks.
- Simulations (`#/sim`): short physics lessons in simple Finnish, with the English term beside each new word: one for every topic of FY1–FY8 (from units and measuring to energy, heat, forces, planets, waves, sound, circuits, electric fields, LEDs, magnetism, induction, light, atoms, nuclear physics, particles and the universe). A lesson has four to six steps: predict, do the experiment, answer, get a question back on the usual mistakes, see an example and try again with new numbers. Lessons and exercises on the same topic link to each other. They count as study time, but stay out of the exam statistics, mistakes and recommendations. On trial: the physics and the Finnish have not been reviewed by a teacher.
- Book of Proof ("证明 / Proof" in the subject switch): the 845 exercises of Richard Hammack's textbook, by section, as a subject of its own. Its progress, mistakes, study time and records are kept apart, and nothing of it counts as maths, in the grade forecast or for the coach. Every exercise shows its page in the book and that of the theory, and 424 of them the page of their solution; a click opens the book there, in a reader on the site (pdf.js) or, with Ctrl, in a tab. The AI grades proofs by rules of their own and sees the book's solution if there is one.
- Calculus ("微积分 / Calculus"): the 8155 exercises of James Stewart's *Calculus: Early Transcendentals*, 7th edition, by section, with the reviews, quizzes and problems of every chapter; a subject of its own like Book of Proof. The book is under copyright, so the site has nothing of it: only where every exercise and answer stands on its page. The reader chooses the 1354-page PDF (starting at Contents, iii) once on each device; it stays in the browser (IndexedDB), is never uploaded and not synced, and the exercises, their theory and the answers at the back are shown from it. For grading and hints the AI gets a picture of that one exercise and of its answer, so it needs a vision model.
- Answer with YTL's open-source Abitti editor ([rich-text-editor](https://github.com/digabi/rich-text-editor)); equations are rendered locally to SVG with MathJax.
- Multiple-choice items are picked and answer fields filled in directly in the question. Questions made of choice items only are scored instantly with the official answer key, without AI.
- Single-question practice, 6-hour mock exams with the rules of each subject, history and per-topic statistics.
- Optional grading with DeepSeek: the API key is stored only in the browser and sent only to the DeepSeek API.
- Random multiple choice in both subjects (`#/quiz`): DeepSeek writes ten new questions in Finnish, in the browser with the user's own key, either at exam level or easy ones for warming up. Physics goes across FY1–FY8, at the level of question 1 of the exam; maths across the 12 topics that part A asks about most, at the level of part A. DeepSeek then solves them again without seeing the answers, and questions where the two answers differ are replaced. All ten are handed in together. The sets and wrong answers are kept apart from the exam statistics. Each subject has its own colour and its own radar chart, by module or by topic, which counts the questions at exam level only. The questions are written by AI and can still contain errors, so one can be marked as faulty and then does not count.
- Weak points: a radar chart of the recent score rate by topic on the history page, and in Settings a prompt written by DeepSeek with which another AI can make practice questions on them.
- Progress page: how far both subjects are, over time and by topic, and an AI coach (DeepSeek) that knows the question bank and your results and recommends what to do next.
- Grade forecast on the progress page: how likely each grade from L to I would be if the exam were today, worked out in the browser without AI. Every result is weighed against the difficulty of the question; then a student at that level sits the latest past exams thousands of times. It needs about five graded exam questions. An estimate, not a result: how it works is described [below](#the-grade-forecast).
- The owl in the navigation links to the overview. Open the exam calendar from the countdown beside the overview title or from History. Add your own exam names and dates, including multiple exams on one day. The countdown uses local calendar days and keeps today's exams visible until midnight.
- Study time follows the clock: answer pages and mocks write a study log (spans with a start and an end, while the page is in view), so time counts on the day it was spent, not the day the answer was handed in. Older records without a log stay on the day they were handed in.
- No activity: when nobody touches an answer page, a mock or a multiple-choice set for 5 minutes, the site asks what that time was. Work on the question (on paper, say) goes on its clock, a video or a book counts towards the day and the flame only, and a break does not count. None of it counts before the answer. A mock gets everything not spent on it back on its countdown and is not handed in while the question is open.
- Time away: coming back after 5 minutes or more (from another tab or window, on any page, also after closing the site, up to 12 hours), the site asks the same. The subject (maths, physics or other) and the times can be changed, to cut them to the part actually studied. Both questions can be turned off in Settings.
- The records page lists study time day by day with every span, groups the answers by day, and the top bar shows today's total.
- The study flame lights after 60 minutes across subjects. It changes colour every day, reaching blue on day 7 and pink on day 20. After day 90 the colours continue on a 70-day cycle.
- Rest days: a fixed weekday or chosen dates, from today on, set on the flame's card. They neither break the streak nor add to it; an hour of study on one still counts.
- Interface in Chinese, Finnish and English. Records and exam dates live in IndexedDB and are included in Settings' JSON backup. Optional GitHub Gist sync keeps dates and deletion markers in `yotrain-calendar.json`, the study log in `yotrain-study.json`, the multiple-choice sets in `yotrain-quiz.json` the simulations in `yotrain-sim.json` and the rest days in `yotrain-rest.json`, alongside the study records. Older backups can be merged without clearing the calendar.

The questions are YTL exam papers (official documents, not protected by copyright), transcribed from Yle Abitreenit. This project is not affiliated with YTL, Abitti or Yle.

*Book of Proof* (edition 3.2, © 2018 Richard Hammack) is licensed under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/): the PDF in `public/assets/bop` is unchanged, the exercises are word for word, and neither may be used commercially.

*Calculus: Early Transcendentals* (7th edition, © 2012 Cengage Learning) is not free: no text, picture or page of it may be added to this repository or to the site. `npm test` checks that.

## Development

```sh
npm install
npm run data   # parse exam Markdown -> public/data, download attachments -> public/assets
npm run dev
npm test       # Node 24, including calendar, simulated sync, streak, study log and multiple-choice tests, and the physics and texts of the simulations
npm run build
```

The source folders of both subjects are set in `scripts/subjects.mjs`. Maths ids have no prefix (`2026-kevat-1`), physics ids start with `fy-`. Topic tags live in `scripts/topics.json`. Physics attachments are downloaded to `.cache/` and pictures over 150 kB are shrunk to WebP for the site.

`scripts/build-practice.mjs` (part of `npm run data`) turns the exercise notes into practice sets `fy-harj-<module>-<topic>`; their points (★ 3, ★★ 6, ★★★ 9) are set in `scripts/subjects.mjs`. The notes explain the solutions in Chinese; `scripts/practice-fi.tsv` holds the Finnish text, one line per solution line, and the build stops if a line is missing, its formulas differ from the note or Chinese is left.

Choice items get a `data-choice` group in the question HTML (`- [ ]` lists, `Vaihtoehdot:` lists and `［a ／ b］`), and `choices` in the exam JSON holds the points of every option. The keys come from the exam XML; for exams that have them only in the PDF they are in `scripts/choice-keys.json`. The build fails if a key does not match the options.

`scripts/build-calculus.mjs` (also part of `npm run data`) makes `public/data/calculus.json` and the sets `calc-<chapter>-<section>` from `scripts/calculus-places.json`: numbers of pages and corners of rectangles. `python scripts/calculus-places.py <the PDF>` finds those in the book (PyMuPDF and NumPy; about 15 seconds). With `CALCULUS_PDF=<the PDF>` set, `npm test` also checks every one of them against the book.

`scripts/build-book.mjs` (also part of `npm run data`) makes the sets `bop-<chapter>[-<section>]` from `scripts/book-of-proof.md`, which holds the exercises with their printed page (`5 @7 …` is exercise 5 on page 7, `~ 4.4 @124 …` the section with the theory; the PDF is 14 pages ahead). They were taken from the PDF by script and corrected by hand; every character of them was compared with the PDF. `scripts/book-of-proof-solutions.json` has the pages of the solutions and their text, straight from the PDF and only for the AI. `scripts/test-book.mjs` looks every page number up in the PDF.

The simulations live in `src/sim/`: names and addresses of the lessons in `catalogue.ts`, their links to exercises in `links.ts` (the build fails if one leads nowhere), models without any drawing in `physics/`, pictures in `scenes/` and one file per lesson in `lessons/`. A lesson is loaded when it is opened. Ids of lessons and steps are kept in the users' records and never change; `SIM_ON` in `catalogue.ts` takes away every way in.

### The grade forecast

`src/lib/examModel.ts` is the model (difficulty, ability, sitting an exam) and `src/lib/forecast.ts` feeds it with the records. It is an item response model: a question gives half of its points to a student whose ability equals its difficulty.

- **Difficulty.** YTL sets the grade boundaries so that a grade means the same every time, so a hard exam has low ones. `scripts/build-levels.mjs` (part of `npm run data`) looks for the difficulty at which the examinees of the country get their usual grades with the boundaries of the exam. Within an exam the questions get harder by number (maths) or by part (physics). The usual grades come from `scripts/grade-shares.json`, YTL's grade distributions since 2019; a new exam needs only its boundaries in `scripts/grade-boundaries.json`.
- **Ability.** One value in general and one per topic. A result counts half after 90 days, and less after hints or a second try. Practice at home counts as somewhat easier than the exam, and how much is uncertain, so the forecast never becomes quite sure without mock exams.
- **Where the numbers come from.** YTL has not published results by question for the digital exams. The slopes and the scatter were fitted to the points of every question in the maths exams of 2004–2012 (appendices of [T. Tallila's thesis](https://urn.fi/URN:NBN:fi:jyu-201307102081), Jyväskylä 2013) and to the boundaries and grades since 2019. What practice at home, hints and second tries are worth, the difficulty of the basic exercises and the differences between the parts of the physics exam are judgements.
- **Checks.** `scripts/test-forecast.mjs`: the whole country gets its real grades, one difficulty puts all six boundaries within three points of the real ones on average, and for simulated students a chance of 30 % comes true about 30 % of the time. It has not been checked against the grades of real users.

## Official grading guidelines (hyvän vastauksen piirteet)

`scripts/hvp/<examId>.json` holds YTL's grading guidelines per question. They are used by the AI grader and shown on the practice page.

- `node scripts/fetch-hvp.mjs` reads them from the exam XML embedded in each exam viewer (spring 2022 onwards from Yle, autumn 2021 from YTL's file server). Formulas stay LaTeX. For 2022–2026 this is the preliminary version published on the exam day.
- `python -I scripts/hvp-from-pdf.py <pdf-dir> [ma|fy]` covers 2019 – spring 2021, which exist only as PDFs (links in `scripts/hvp-pdf-links.json`). This is plain PDF text for the AI only; the site links to the PDF.
- `npm run data` renders the formulas with KaTeX and fails on any error.
