# Yotrain

Practise Finnish matriculation exam (YO) questions in advanced mathematics (pitkä matematiikka), 2019–2026, in the browser.

- 16 exams, 208 questions, formulas rendered with KaTeX (checked at build time: any formula KaTeX cannot render fails the build).
- Answer with YTL's open-source Abitti editor ([rich-text-editor](https://github.com/digabi/rich-text-editor)); equations are rendered locally to SVG with MathJax.
- Single-question practice, 6-hour mock exams with the A/B1/B2 rules, history and per-topic statistics.
- Optional grading with DeepSeek: the API key is stored only in the browser and sent only to the DeepSeek API.
- Interface in Chinese, Finnish and English. All records live in the browser (IndexedDB); export/import a JSON backup in Settings.

The questions are YTL exam papers (official documents, not protected by copyright), transcribed from Yle Abitreenit. This project is not affiliated with YTL, Abitti or Yle.

## Development

```sh
npm install
npm run data   # parse exam Markdown -> public/data, download attachments -> public/assets
npm run dev
npm run build
```

`npm run data` reads `C:/notes/Matematiikka/YO-kokeet` by default; pass another folder as an argument: `node scripts/build-data.mjs <dir>`. Topic tags live in `scripts/topics.json`.
