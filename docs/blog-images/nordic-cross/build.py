"""Nordic Cross blog images — transparent packshot style (2026 DS).
All five are language-neutral (numbers only), so one file serves EN and FR."""
import re, os, cairosvg

S = os.path.dirname(os.path.abspath(__file__))
FL = os.path.join(S, 'flags')  # SVGs from github.com/hampusborgos/country-flags
OUT = os.path.join(S, 'out'); os.makedirs(OUT, exist_ok=True)
W, H = 1200, 675
INK, GREY, LINE, GREEN, RED, BLUE = '#0E1726', '#8A94A6', '#E3E7ED', '#12804A', '#D62828', '#2540E8'
HAIR = 'rgba(14,23,38,0.45)'
FONT = "Inter, 'Helvetica Neue', Arial, sans-serif"

def flag_inner(code):
    s = open(os.path.join(FL, code + '.svg')).read()
    vb = re.search(r'viewBox="([^"]+)"', s).group(1).split()
    body = re.sub(r'^.*?<svg[^>]*>', '', s, flags=re.S).rsplit('</svg>', 1)[0]
    return float(vb[2]), float(vb[3]), body

def flag(code, x, y, h=None, w=None, body=None, vw=None, vh=None):
    if body is None:
        vw, vh, body = flag_inner(code)
    if w is None: w = h * vw / vh
    if h is None: h = w * vh / vw
    return (f'<svg x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" viewBox="0 0 {vw} {vh}" '
            f'preserveAspectRatio="none">{body}</svg>'
            f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="none" stroke="{HAIR}" stroke-width="1"/>'), w, h

def pill(cx, cy, label, size=22, weight=700, padx=16, h=None):
    h = h or size + 20
    w = len(label) * size * 0.6 + padx * 2
    return (f'<rect x="{cx-w/2:.1f}" y="{cy-h/2:.1f}" width="{w:.1f}" height="{h}" rx="{h/2}" fill="#FFFFFF" stroke="{LINE}" stroke-width="1"/>'
            f'<text x="{cx}" y="{cy + size*0.36:.1f}" text-anchor="middle" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{INK}" style="font-variant-numeric:tabular-nums">{label}</text>')

def page(name, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{body}</svg>'
    open(os.path.join(OUT, name + '.svg'), 'w').write(svg)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(OUT, name + '.png'),
                     output_width=W * 2, output_height=H * 2)

# 1 · Cover — seven Nordic flags, 4 + 3, no text
def cover():
    h, gap = 150, 36
    rows = [['dk', 'se', 'no', 'fi'], ['is', 'fo', 'ax']]
    out, y0 = '', (H - (2 * h + gap)) / 2
    for r, codes in enumerate(rows):
        ws = [h * flag_inner(c)[0] / flag_inner(c)[1] for c in codes]
        x = (W - sum(ws) - gap * (len(codes) - 1)) / 2
        for c, w in zip(codes, ws):
            out += flag(c, x, y0 + r * (h + gap), h=h)[0]
            x += w + gap
    page('03-cover', out)

# 2 · Legend timeline — DK flag + 6 dated nodes; 1219 is hollow and dashed (legend, not fact)
def timeline():
    out = flag('dk', 0, 0, h=170)[0]
    fw = 170 * 37 / 28
    fw = 200 * 37 / 28
    out = flag('dk', (W - fw) / 2, 110, h=200)[0]
    y, x0, x1 = 430, 110, 1090
    out += f'<line x1="{x0-50}" y1="{y}" x2="{x1+50}" y2="{y}" stroke="{GREY}" stroke-width="3" stroke-linecap="round"/>'
    years = ['1219', '~1350', '~1520', '1625', '1748', '1913']
    for i, yr in enumerate(years):
        x = x0 + i * (x1 - x0) / (len(years) - 1)
        if i == 0:
            out += f'<circle cx="{x}" cy="{y}" r="12" fill="none" stroke="{GREY}" stroke-width="3" stroke-dasharray="4 4"/>'
        else:
            out += f'<circle cx="{x}" cy="{y}" r="12" fill="#FFFFFF" stroke="{GREY}" stroke-width="3"/>'
        out += pill(x, y + 66, yr, size=28)
    page('03-legend-timeline', out)

# 3 · Construction sheet — self-contained #FAFAF9 panel (construction-sheet rules)
def construction():
    px, py, pw, ph = 150, 40, 900, 595
    u = 40                       # 16 x 10 units → 640 x 400
    fx, fy = px + 130, py + 60
    fw, fh = 16 * u, 10 * u
    o = (f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="16" fill="#FAFAF9" stroke="{LINE}" stroke-width="1"/>'
         f'<rect x="{fx}" y="{fy}" width="{fw}" height="{fh}" fill="#006AA7"/>'
         f'<rect x="{fx+5*u}" y="{fy}" width="{2*u}" height="{fh}" fill="#FECC00"/>'
         f'<rect x="{fx}" y="{fy+4*u}" width="{fw}" height="{2*u}" fill="#FECC00"/>'
         f'<rect x="{fx}" y="{fy}" width="{fw}" height="{fh}" fill="none" stroke="#111" stroke-width="3.5"/>')
    dash = 'stroke="#444" stroke-width="1.5" stroke-dasharray="10 6 3 6"'
    for gx in (fx + 5 * u, fx + 7 * u):
        o += f'<line x1="{gx}" y1="{fy+fh}" x2="{gx}" y2="{fy+fh+52}" {dash}/>'
    for gy in (fy + 4 * u, fy + 6 * u):
        o += f'<line x1="{fx-52}" y1="{gy}" x2="{fx}" y2="{gy}" {dash}/>'
    # geometric centre (red) vs cross
    cx = fx + fw / 2
    o += f'<line x1="{cx}" y1="{fy-22}" x2="{cx}" y2="{fy+fh+22}" stroke="{RED}" stroke-width="3" stroke-dasharray="14 8"/>'
    o += (f'<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">'
          f'<path d="M0,0 L10,5 L0,10" fill="none" stroke="{BLUE}" stroke-width="1.6"/></marker></defs>')
    def dim(x1, y1, x2, y2, n):
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        if y1 == y2: x1, x2 = x1 + 4, x2 - 4
        else: y1, y2 = y1 + 4, y2 - 4
        s = (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{BLUE}" stroke-width="2" '
             f'marker-start="url(#a)" marker-end="url(#a)"/>')
        s += f'<rect x="{mx-16}" y="{my-15}" width="32" height="30" fill="#FAFAF9"/>'
        s += (f'<text x="{mx}" y="{my+8}" text-anchor="middle" font-family="{FONT}" font-size="22" '
              f'font-weight="700" fill="{BLUE}">{n}</text>')
        return s
    yb = fy + fh + 40
    o += dim(fx, yb, fx + 5 * u, yb, 5) + dim(fx + 5 * u, yb, fx + 7 * u, yb, 2) + dim(fx + 7 * u, yb, fx + fw, yb, 9)
    xl = fx - 40
    o += dim(xl, fy, xl, fy + 4 * u, 4) + dim(xl, fy + 4 * u, xl, fy + 6 * u, 2) + dim(xl, fy + 6 * u, xl, fy + fh, 4)
    tag = f'font-family="{FONT}" font-size="20" font-weight="800" fill="#0A8A0A"'
    o += f'<text x="{px+22}" y="{py+ph-22}" {tag}>[SE]</text>'
    o += f'<text x="{px+pw-22}" y="{py+ph-22}" text-anchor="end" {tag}>[5:8]</text>'
    page('03-offset-construction', o)

# 4 · Family — DK root, six descendants with their year
def family():
    o = ''
    dh = 120; dw = dh * 37 / 28
    o += flag('dk', (W - dw) / 2, 95, h=dh)[0]
    kids = [('se', '1562'), ('no', '1821'), ('is', '1915'), ('fi', '1918'), ('fo', '1919'), ('ax', '1954')]
    h, n = 100, len(kids)
    xs = [130 + i * (W - 260) / (n - 1) for i in range(n)]
    ybar, yk = 290, 340
    o += f'<path d="M{W/2} {95+dh+14} V{ybar} M{xs[0]} {yk-16} V{ybar} H{xs[-1]} V{yk-16}" fill="none" stroke="{GREY}" stroke-width="3" stroke-linejoin="round"/>'
    for x in xs[1:-1]:
        o += f'<line x1="{x}" y1="{ybar}" x2="{x}" y2="{yk-16}" stroke="{GREY}" stroke-width="3"/>'
    for (c, yr), x in zip(kids, xs):
        vw, vh, _ = flag_inner(c)
        w = h * vw / vh
        o += flag(c, x - w / 2, yk, h=h)[0]
        o += pill(x, yk + h + 50, yr, size=26)
    page('03-family', o)

# 5 · Greenland — chosen flag vs Nordic-cross proposal, vote 14 / 11
def greenland():
    o = ''
    gh = 250; gw = gh * 18 / 12
    gx, gy = 170, 130
    o += flag('gl', gx, gy, h=gh)[0]
    # rejected proposal: green field, white Nordic cross (12-4-21 x 12-4-12)
    rw, rh = 37 * 7.2, 28 * 7.2
    rx, ry = 1030 - rw, gy + (gh - rh) / 2
    body = ('<rect width="37" height="28" fill="#00843D"/>'
            '<rect x="12" width="4" height="28" fill="#fff"/><rect y="12" width="37" height="4" fill="#fff"/>')
    o += flag(None, rx, ry, h=rh, body=body, vw=37, vh=28)[0]
    by = gy + gh + 70
    o += pill(gx + gw / 2, by, '14', size=40, h=64, padx=24)
    o += pill(rx + rw / 2, by, '11', size=40, h=64, padx=24)
    cx, cy = gx + gw / 2 + 92, by
    o += (f'<circle cx="{cx}" cy="{cy}" r="20" fill="{GREEN}"/>'
          f'<path d="M{cx-9} {cy} l6 6 l12 -12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>')
    page('03-greenland', o)

for f in (cover, timeline, construction, family, greenland):
    f()
print(sorted(os.listdir(OUT)))
