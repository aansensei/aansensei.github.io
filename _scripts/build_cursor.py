"""Draws the pointers of the main site and saves them as pictures in assets/images/cursor.

Run: python _scripts/build_cursor.py
Needs: pip install playwright, then playwright install chromium

Each pointer is 32 by 32, the largest size browsers show everywhere on a page, plus a copy at double size for sharp screens.
The exact point is 2,2 for the flower and 16,16 for the text mark. assets/css/cursor.css uses the same numbers.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "assets" / "images" / "cursor"

NIGHT = dict(rim="#0b0a22", ink="#f3cf62", bud="#ffe9a8", shade="#dfab35", leaf="#cf9d2e", sky="#1b1742", light="#ffe9a8", petal="#ff9cc0", fold="#e2689a", edge="#ffe3ec")
DAY = dict(rim="#ffffff", ink="#0a4a59", bud="#d9f5f8", shade="#3fb0b9", leaf="#2ba3ad", sky="#e6f9fb", light="#f39a1b", petal="#ff8fb0", fold="#ea5f8b", edge="#ffe1ea")

# Both flowers are drawn upright with the tip at 0,0, then leaned to the usual angle of a pointer.
BUD = "M0 0C1.2 4 4.2 7.5 3.4 11.8 2.9 14.2 1.5 15.4 0 16.2-1.5 15.4-2.9 14.2-3.4 11.8-4.2 7.5-1.2 4 0 0z"
BUD_SHADE = "M0 1.5C.9 5 3 8 2.6 11.6 2.1 13.6 1.2 14.7 0 15.5z"
STEM = "M0 14C1 20 9 22 9 31A7 7 0 1 1 2.6 24.1"
CURL = "M5.4 20.4C8.6 16.6 13.6 17.8 12.9 21.2 12.4 23.3 9.8 22.9 10.3 21.1"
LEAF = "M1.2 18.3C-3 16.8-8.5 18.6-9.6 25.2-4.6 25.3-.6 22.8 1.2 18.3z"
FLAME = "M-1.1-2.5C-1.3-3.6.2-3.9 0-5.5 1.5-4.2.9-3.2 1.1-2.5z"
MOON = "M1.7-4.7A5 5 0 1 0 4.7 1.7 4.2 4.2 0 0 1 1.7-4.7z"
PETAL = "M0-3C-3.4-5.5-5.4-9.5-3.2-12.4-2-13.8-.7-13.2 0-12 .7-13.2 2-13.8 3.2-12.4 5.4-9.5 3.4-5.5 0-3z"
PETAL_FOLD = "M0-4C-1.5-6-1.7-8.2 0-10.3 1.7-8.2 1.5-6 0-4z"
SEPALS = "M0 14.5C-3.5 11.5-9 11.8-11.5 16-8 19.5-3 19.8 0 17.5 3 19.8 8 19.5 11.5 16 9 11.8 3.5 11.5 0 14.5z"
SERIF = ("M0-9V9M0-7.2C-.5-10.2-4.5-11.2-5.5-8.8-6-7.2-3.7-6.6-3.6-8.2M0-7.2C.5-10.2 4.5-11.2 5.5-8.8 6-7.2 3.7-6.6 3.6-8.2"
         "M0 7.2C-.5 10.2-4.5 11.2-5.5 8.8-6 7.2-3.7 6.6-3.6 8.2M0 7.2C.5 10.2 4.5 11.2 5.5 8.8 6 7.2 3.7 6.6 3.6 8.2")


def line(d, width, color):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}"/>'


def around(count, turn, shape):
    return "".join(f'<g transform="rotate({i * 360 / count + turn})">{shape}</g>' for i in range(count))


def bud(c, day):
    """The resting pointer: a lily bud whose stem curls around the sun or the moon."""
    if day:
        light = around(10, 0, f'<path d="{FLAME}" fill="{c["light"]}"/>') + f'<circle r="2.7" fill="{c["light"]}"/>'
    else:
        light = f'<path transform="rotate(45)" d="{MOON}" fill="{c["light"]}"/>'
    return f'''<g transform="translate(2 2) scale(.8) rotate(-45)">
      {line(STEM, 4.6, c["rim"])}{line(CURL, 4, c["rim"])}{line(LEAF, 4, c["rim"])}{line(BUD, 4.2, c["rim"])}
      <circle cx="2" cy="31" r="6.7" fill="{c["sky"]}"/><g transform="translate(2 31)">{light}</g>
      {line(STEM, 1.9, c["ink"])}<circle cx="2.6" cy="24.1" r="1.3" fill="{c["ink"]}"/>{line(CURL, 1.4, c["ink"])}
      <path d="{LEAF}" fill="{c["leaf"]}" stroke="{c["ink"]}" stroke-width="1.2"/>
      <path d="{BUD}" fill="{c["bud"]}"/><path d="{BUD_SHADE}" fill="{c["shade"]}"/>{line(BUD, 1.5, c["ink"])}</g>'''


def bloom(c, day):
    """The pointer over a link: the flower wide open in pink, its longest petal still ending at the exact point."""
    petals = around(8, 22.5, f'<path d="{PETAL}" fill="{c["petal"]}" stroke="{c["ink"]}" stroke-width="1.2"/><path d="{PETAL_FOLD}" fill="{c["fold"]}"/>')
    if day:
        heart = f'<circle r="5" fill="{c["light"]}" stroke="{c["ink"]}" stroke-width="1.3"/>' + around(6, 0, '<circle cy="-2.7" r=".75" fill="#fff"/>') + '<circle r="1" fill="#fff"/>'
    else:
        heart = f'<circle r="5.4" fill="{c["sky"]}" stroke="{c["ink"]}" stroke-width="1.3"/><path transform="rotate(45) scale(.8)" d="{MOON}" fill="{c["light"]}"/>'
    return f'''<g transform="translate(2 2) scale(.8) rotate(-45)">
      {line(BUD, 4.4, c["rim"])}{line(SEPALS, 4, c["rim"])}<g transform="translate(0 30)">{around(8, 22.5, line(PETAL, 4, c["rim"]))}</g>
      <path d="{SEPALS}" fill="{c["leaf"]}" stroke="{c["ink"]}" stroke-width="1.2"/>
      <path d="{BUD}" fill="{c["edge"]}"/><path d="{BUD_SHADE}" fill="{c["petal"]}"/>{line(BUD, 1.5, c["ink"])}
      <g transform="translate(0 30)">{petals}{heart}</g></g>'''


def text_mark(c):
    return f'<g transform="translate(16 16)">{line(SERIF, 4, c["rim"])}{line(SERIF, 1.4, c["ink"])}</g>'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pictures = {}
    for name, colors in (("day", DAY), ("night", NIGHT)):
        day = name == "day"
        pictures[f"rest-{name}"] = bud(colors, day)
        pictures[f"link-{name}"] = bloom(colors, day)
        pictures[f"text-{name}"] = text_mark(colors)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for scale, suffix in ((1, ""), (2, "@2x")):
            page = browser.new_page(viewport={"width": 32, "height": 32}, device_scale_factor=scale)
            for name, art in pictures.items():
                page.set_content('<body style="margin:0;background:none;line-height:0"><svg width="32" height="32" viewBox="0 0 32 32" '
                                 f'stroke-linecap="round" stroke-linejoin="round">{art}</svg>')
                page.screenshot(path=str(OUT / f"{name}{suffix}.png"), omit_background=True)
        browser.close()


if __name__ == "__main__":
    main()
