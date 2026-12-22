"""Build the /resume/ preview from the published PDF.

Run from the repository root after replacing the PDF:  python _scripts/build_resume_sheet.py
Writes the page as vector art (assets/images/resume-page.svg) and the clickable
link boxes, section positions and plain text (_includes/resume-sheet.html).
"""
import html
import re
import sys

import fitz

PDF = "assets/files/An_Nguyen_Resume.pdf"
SVG = "assets/images/resume-page.svg"
SHEET = "_includes/resume-sheet.html"
SECTIONS = {
    "EDUCATION": "Education",
    "TECHNICAL SKILLS": "Skills",
    "EXPERIENCE": "Experience",
    "PUBLICATIONS": "Publication",
    "DATA PROJECTS": "Projects",
    "LEADERSHIP & HONORS": "Leadership",
}
PHONE = re.compile(r"(\+?\d[\d ().-]{8,}\d)")

doc = fitz.open(PDF)
if len(doc) != 1:
    sys.exit("The preview shows one page; the PDF has %d." % len(doc))
page = doc[0]
width, height = page.rect.width, page.rect.height
text = page.get_text()
for found in PHONE.findall(text):
    if sum(c.isdigit() for c in found) >= 10:
        sys.exit("The PDF contains something that looks like a phone number. Nothing written.")

with open(SVG, "w", encoding="utf-8", newline="\n") as out:
    out.write(page.get_svg_image(text_as_path=True))


def pct(value, total):
    return "%.2f%%" % (value / total * 100)


heads = []
last_line = 0
for block in page.get_text("dict")["blocks"]:
    for line in block.get("lines", []):
        label = "".join(span["text"] for span in line["spans"]).strip()
        last_line = max(last_line, line["bbox"][3])
        if label in SECTIONS:
            heads.append((line["bbox"][1], SECTIONS[label]))
heads.sort()

rows = [
    '<img class="rv-page" id="rvPage" src="{{ \'/assets/images/resume-page.svg\' | relative_url }}" alt="Resume of Cao Thien An Nguyen" width="%d" height="%d" draggable="false">'
    % (width, height)
]
for i, (top, name) in enumerate(heads):
    bottom = heads[i + 1][0] if i + 1 < len(heads) else last_line + 4
    rows.append(
        '<span class="rv-mark" data-label="%s" style="top:%s;height:%s" aria-hidden="true"></span>'
        % (name, pct(top - 3, height), pct(bottom - top, height))
    )
for link in page.get_links():
    box, uri = link["from"], link.get("uri")
    if not uri:
        continue
    name = page.get_textbox(box).strip() or uri
    target = "" if uri.startswith("mailto:") else ' target="_blank" rel="noopener"'
    rows.append(
        '<a class="rv-hot" href="%s"%s aria-label="%s" style="left:%s;top:%s;width:%s;height:%s"></a>'
        % (
            html.escape(uri), target, html.escape(name + " (" + uri.replace("mailto:", "") + ")"),
            pct(box.x0, width), pct(box.y0, height), pct(box.width, width), pct(box.height, height),
        )
    )
plain = html.escape(text.strip()).replace("{", "&#123;").replace("}", "&#125;")
rows.append('<div class="rv-sr">' + plain.replace("\n", "<br>\n") + "</div>")

with open(SHEET, "w", encoding="utf-8", newline="\n") as out:
    out.write("\n".join(rows) + "\n")
print("sections:", [n for _, n in heads], "| links:", sum('class="rv-hot"' in r for r in rows))
