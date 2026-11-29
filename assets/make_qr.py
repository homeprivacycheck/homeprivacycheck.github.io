"""Make the quiz QR codes.

The code holds the site address directly. No redirect or scan-counting
service sits in between, so it works as long as the site does and nobody
is tracked when they scan it.

Run from this folder:  python make_qr.py   (needs: pip install segno)
"""
import segno

URL = "https://homeprivacycheck.github.io"
LABEL = "homeprivacycheck.github.io"
INK = "#1D1B17"
PAPER = "#F4EFE4"

# Ask for at least level Q. segno raises it to H (about 30% damage tolerance) when that fits in the same size,
# which helps with creased flyers and glare on projector screens.
qr = segno.make(URL, error="q", micro=False)

qr.save("qr-code.svg", scale=10, border=4, dark=INK, light=PAPER, xmldecl=False, svgclass=None, lineclass=None)
qr.save("qr-code.png", scale=24, border=4, dark=INK, light=PAPER)

# Flyer and slide version: the code with the address printed underneath for people who would rather type it.
w, h = qr.symbol_size(scale=10, border=4)
path = qr.svg_inline(scale=10, border=0, dark=INK)
label_h = 70
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h + label_h}" width="{w}" height="{h + label_h}">
<rect width="100%" height="100%" fill="{PAPER}"/>
<g transform="translate(40 40)">{path}</g>
<text x="{w / 2}" y="{h + 22}" text-anchor="middle" font-family="'Atkinson Hyperlegible Next', 'Atkinson Hyperlegible', Helvetica, Arial, sans-serif" font-size="27" font-weight="700" fill="{INK}">{LABEL}</text>
</svg>
'''
open("qr-code-labeled.svg", "w").write(svg)
print(f"version {qr.version}, error level {qr.error}, {w}x{h}px at scale 10")
