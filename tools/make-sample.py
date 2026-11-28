#!/usr/bin/env python3
"""Generate the synthetic sample source document and run the REAL platform layout extractor on it (build time, not in the browser).
Usage: PULSE_PLATFORM_DIR=<pulse-platform checkout> python3 tools/make-sample.py
Writes agencies/pulse-demo/public/admin-studio/data/{sample.pdf,facts.json}. Everything printed in the PDF is fictional."""
import json, os, sys
from reportlab.pdfgen import canvas
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
PLAT = os.environ.get('PULSE_PLATFORM_DIR', os.path.join(ROOT, '..', 'pulse-platform'))
sys.path.insert(0, os.path.join(PLAT, 'tools/ingest'))
import extract_layout as ex
OUT = os.path.join(ROOT, 'agencies/pulse-demo/public/admin-studio/data'); os.makedirs(OUT, exist_ok=True)
pdf = os.path.join(OUT, 'sample.pdf')
c = canvas.Canvas(pdf); y = 740
def line(txt, size=11, bold=False, under=None):
    global y
    c.setFont('Helvetica-Bold' if bold else 'Helvetica', size); c.drawString(72, y, txt)
    if under:  # underline a substring (a drawn rule: invisible in the text layer, as in real source documents)
        a, b = under; w0 = c.stringWidth(txt[:a], 'Helvetica', size); w1 = c.stringWidth(txt[:b], 'Helvetica', size); c.line(72 + w0, y - 2, 72 + w1, y - 2)
    y -= 16
line('SYNTHETIC SAMPLE DOCUMENT — fictional content for the PULSE demonstration', 9)
y -= 8
line('Pathway A: Synthetic Breathing Difficulty', 14, True)
line('Give Synthetic Agent A 2 mg per kg, repeat once after 5 minutes (maximum 6 mg).')
line('Apply the synthetic mask if SpO2 > 94% is not reached.', under=(len('Apply the synthetic mask if SpO2 '), len('Apply the synthetic mask if SpO2 >')))
line('Do not give to a patient under 12 years.')
y -= 8
line('Pathway B: Synthetic Rhythm', 14, True)
line('Check ETCO2 between 30 and 40 mmHg every 2 minutes.')
line('Adults: 10 units; children: 5 units; maximum 20 units total.')
c.save()
facts = ex.extract(pdf, 1, 1)
json.dump(facts, open(os.path.join(OUT, 'facts.json'), 'w'), indent=1)
print(len(facts['lines']), 'lines;', sum(len(l['underlined']) for l in facts['lines']), 'underlined runs')
