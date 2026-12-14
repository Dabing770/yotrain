"""Grading instructions for the exams whose "hyvän vastauksen piirteet" exist only as PDF (2019-spring 2021).

Usage: python -I scripts/hvp-from-pdf.py <pdf-dir>
  <pdf-dir> holds "<YYYY> <Kevät|Syksy>.pdf" (the final HVP PDFs linked from each exam's Yle page).
Writes scripts/hvp/<examId>.json with kind "pdf": plain text per question, for the AI grader only.
Formulas lose their layout in PDF text (fractions split over lines, exponents flattened), so the
site does not display this text; it links to the PDF instead.
Needs PyMuPDF (pip install pymupdf).
"""
import json, re, sys, pathlib
import pymupdf

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / 'hvp'
SEASON = {'Kevät': 'kevat', 'Syksy': 'syksy'}
PDF_URL = json.loads((ROOT / 'hvp-pdf-links.json').read_text(encoding='utf8'))

NOISE = re.compile(r'^(Matematiikan koe.*Hyvän vastauksen piirteitä.*|[AB][12]?-osa|Tutkintoaineen sensorikokous.*|\d+\s*/\s*\d+|.*https?://\S+.*)$', re.I)


def split_questions(text):
    lines = [l.rstrip() for l in text.split('\n')]
    starts = {}
    for i, l in enumerate(lines):
        m = re.fullmatch(r'\s*(\d{1,2})\.\s*', l)
        if not m:
            continue
        n = int(m.group(1))
        if not 1 <= n <= 13 or n in starts:
            continue
        prev = lines[i - 1].strip() if i else ''
        # "a = 5" / "2." is the fraction 5/2, not question 2
        points_line = re.fullmatch(r'[−\-+]?\d+(\s*[+/]\s*\d+)*(\s*p\.)?', prev)
        if not points_line and re.search(r'([=+\-−·(]|[=+\-−·]\s*\d+)$', prev):
            continue
        starts[n] = i
    order = sorted(starts.items(), key=lambda kv: kv[1])
    general = '\n'.join(lines[: order[0][1]]) if order else text
    out = {}
    for k, (n, i) in enumerate(order):
        end = order[k + 1][1] if k + 1 < len(order) else len(lines)
        body = [l for l in lines[i + 1 : end] if l.strip() and not NOISE.match(l.strip())]
        out[str(n)] = '\n'.join(body).strip()
    return general.strip(), out


def main(pdf_dir):
    OUT.mkdir(exist_ok=True)
    for pdf in sorted(pathlib.Path(pdf_dir).glob('*.pdf')):
        year, season = pdf.stem.split(' ')
        exam_id = f'{year}-{SEASON[season]}'
        if (OUT / f'{exam_id}.json').exists() and json.loads((OUT / f'{exam_id}.json').read_text(encoding='utf8'))['kind'] == 'xml':
            continue
        doc = pymupdf.open(pdf)
        text = '\n'.join(p.get_text() for p in doc)
        if len(text.strip()) < 200:
            print(f'{pdf.stem}: no text layer, skipped')
            continue
        general, qs = split_questions(text)
        data = {
            'examId': exam_id,
            'kind': 'pdf',
            'from': PDF_URL.get(exam_id),
            'general': {'html': None, 'text': general},
            'questions': {n: {'html': None, 'text': t} for n, t in qs.items()},
        }
        (OUT / f'{exam_id}.json').write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf8')
        print(f'{pdf.stem}: {len(qs)} tehtävää', sorted(map(int, qs)))


if __name__ == '__main__':
    main(sys.argv[1])
