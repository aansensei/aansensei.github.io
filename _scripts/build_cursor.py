"""Draws the pointers of the main site and saves them as pictures in assets/images/cursor.

Run: python _scripts/build_cursor.py
Needs: pip install playwright, then playwright install chromium

Each pointer is 32 by 32, the largest size browsers show everywhere on a page, plus a copy at double size for sharp screens.
The exact point is 2,2 for the flower and 16,16 for the text mark. assets/css/cursor.css uses the same numbers.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "assets" / "images" / "cursor"

NIGHT = dict(rim="#0b0a22", ink="#f3cf62", bud="#ffe9a8", shade="#dfab35", leaf="#cf9d2e", sky="#1b1742", light="#ffe9a8")
DAY = dict(rim="#ffffff", ink="#0a4a59", bud="#d9f5f8", shade="#3fb0b9", leaf="#2ba3ad", sky="#e6f9fb", light="#f39a1b")

# The flower is drawn upright with its tip at 0,0, then leaned to the usual angle of a pointer.
BUD = "M0 0C1.2 4 4.2 7.5 3.4 11.8 2.9 14.2 1.5 15.4 0 16.2-1.5 15.4-2.9 14.2-3.4 11.8-4.2 7.5-1.2 4 0 0z"
BUD_SHADE = "M0 1.5C.9 5 3 8 2.6 11.6 2.1 13.6 1.2 14.7 0 15.5z"
STEM = "M0 14C1 20 9 22 9 31A7 7 0 1 1 2.6 24.1"
CURL = "M5.4 20.4C8.6 16.6 13.6 17.8 12.9 21.2 12.4 23.3 9.8 22.9 10.3 21.1"
LEAF = "M1.2 18.3C-3 16.8-8.5 18.6-9.6 25.2-4.6 25.3-.6 22.8 1.2 18.3z"
FLAME = "M-1.1-2.5C-1.3-3.6.2-3.9 0-5.5 1.5-4.2.9-3.2 1.1-2.5z"
MOON = "M1.7-4.7A5 5 0 1 0 4.7 1.7 4.2 4.2 0 0 1 1.7-4.7z"
SERIF = ("M0-9V9M0-7.2C-.5-10.2-4.5-11.2-5.5-8.8-6-7.2-3.7-6.6-3.6-8.2M0-7.2C.5-10.2 4.5-11.2 5.5-8.8 6-7.2 3.7-6.6 3.6-8.2"
         "M0 7.2C-.5 10.2-4.5 11.2-5.5 8.8-6 7.2-3.7 6.6-3.6 8.2M0 7.2C.5 10.2 4.5 11.2 5.5 8.8 6 7.2 3.7 6.6 3.6 8.2")


def line(d, width, color):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}"/>'


def around(count, turn, shape, keep=None):
    """Repeats a shape in a circle. keep lists the places to fill, every place when left out."""
    return "".join(f'<g transform="rotate({i * 360 / count + turn})">{shape}</g>' for i in (keep or range(count)))


def flower(c, day, over_link):
    """A lily bud whose stem curls around the sun or the moon. Over a link, a ring of petals opens around it."""
    petals = ""
    if over_link:
        petal = '<ellipse cy="-9.2" rx="1.8" ry="2.7"'
        petals = (f'<g transform="translate(2 31)">{around(12, 15, petal + f""" fill="none" stroke="{c["rim"]}" stroke-width="3.4"/>""", range(2, 10))}'
                  f'{around(12, 15, petal + f""" fill="{c["leaf"]}" stroke="{c["ink"]}" stroke-width=".8"/>""", range(2, 10))}</g>')
    if day:
        light = around(10, 0, f'<path d="{FLAME}" fill="{c["light"]}"/>') + f'<circle r="2.7" fill="{c["light"]}"/>'
    else:
        light = f'<path transform="rotate(45)" d="{MOON}" fill="{c["light"]}"/>'
    return f'''<g transform="translate(2 2) scale(.8) rotate(-45)">{petals}
      {line(STEM, 4.6, c["rim"])}{line(CURL, 4, c["rim"])}{line(LEAF, 4, c["rim"])}{line(BUD, 4.2, c["rim"])}
      <circle cx="2" cy="31" r="6.7" fill="{c["sky"]}"/><g transform="translate(2 31)">{light}</g>
      {line(STEM, 1.9, c["ink"])}<circle cx="2.6" cy="24.1" r="1.3" fill="{c["ink"]}"/>{line(CURL, 1.4, c["ink"])}
      <path d="{LEAF}" fill="{c["leaf"]}" stroke="{c["ink"]}" stroke-width="1.2"/>
      <path d="{BUD}" fill="{c["bud"]}"/><path d="{BUD_SHADE}" fill="{c["shade"]}"/>{line(BUD, 1.5, c["ink"])}</g>'''


def text_mark(c):
    return f'<g transform="translate(16 16)">{line(SERIF, 4, c["rim"])}{line(SERIF, 1.4, c["ink"])}</g>'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pictures = {}
    for name, colors in (("day", DAY), ("night", NIGHT)):
        day = name == "day"
        pictures[f"rest-{name}"] = flower(colors, day, False)
        pictures[f"link-{name}"] = flower(colors, day, True)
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
