"""Draws the README's stack, game, stats and galaxy panels from data.json, universe.json and visitors.json, and writes what the pages in docs need. The banner is a film of a ray-traced black hole and is not redrawn.

    python art/draw.py
"""
import base64
import html
import io
import json
import math
import textwrap
import random
import re
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
DATA = json.loads((HERE / "data.json").read_text(encoding="utf-8"))
W = 846
BG, INK, SOFT, LINE, REST, FIRE = "#05070b", "#f0f6fc", "#a3adba", "#1f2733", "#4a586b", "#ff9d4d"
FONT = "Outfit,-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif"


MOTION = (  # quiet, and the picture is complete without it. Loops matter most, as GitHub starts the clock before anyone scrolls this far
    ".in{animation:in .8s cubic-bezier(.2,.7,.2,1) both}@keyframes in{from{opacity:0;transform:translateY(10px)}}"
    ".run{animation:run 9s linear infinite}.met{opacity:0;animation:met 11s linear infinite}@keyframes met{0%{transform:none;opacity:0}1.5%{opacity:.9}7%{opacity:.5}9%,100%{transform:translateX(620px);opacity:0}}@keyframes run{from{stroke-dashoffset:70}to{stroke-dashoffset:-900}}")


def rule(y, wait=0):
    """A hairline with a spark that runs along it."""
    return (f'<path d="M48 {y}H798" stroke="{LINE}"/><path class="run" d="M48 {y}H798" fill="none" stroke="{FIRE}" stroke-opacity=".9" stroke-width="1.5" '
            f'stroke-linecap="round" stroke-dasharray="46 2000" style="animation-delay:{wait}s"/>')


def meteors(h, paths):
    """Now and then a shooting star, behind everything else."""
    return "".join(f'<g transform="translate({x} {y}) rotate({turn})"><path class="met" d="M-90 0H0" stroke="url(#met)" stroke-width="1.8" stroke-linecap="round" style="animation-delay:{wait}s"/></g>' for x, y, turn, wait in paths)


def rolling(n, x, y):
    """A number on wheels, like an old counter. Each wheel ends on the digit it started from, so the loop has no seam."""
    out = []
    for i, digit in enumerate(str(n)):
        at, wheel = x + 14 + i * 27.5, "".join(f'<tspan x="{x + 14 + i * 27.5:g}" y="{y + k * 60}">{(int(digit) + k) % 10}</tspan>' for k in range(11))
        out.append(f'<svg x="{at - 16:g}" y="{y - 45}" width="32" height="56" viewBox="{at - 16:g} {y - 45} 32 56"><text class="i v m roll" style="animation-delay:{1 + x / 700 + i * .12:.2f}s">{wheel}</text></svg>')
    return "".join(out)


LETTERS = {}


def save(path, picture):
    """Pictures on GitHub cannot fetch a font, so each one carries the letters it uses. Outfit, from Google Fonts, OFL."""
    said = re.sub(r"<style>.*?</style>|<title>.*?</title>|<[^>]*>", "", picture, flags=re.S)
    use = "".join(sorted(set(html.unescape(said)) - set("\n")))
    if use and use not in LETTERS:
        options = subset.Options(flavor="woff2", layout_features=["kern", "liga", "tnum", "lnum"], hinting=False)
        font, out = TTFont(HERE / "font" / "outfit.ttf", recalcTimestamp=False), io.BytesIO()  # no time stamp, so a picture only changes when its content does
        cut = subset.Subsetter(options)
        cut.populate(text=use)
        cut.subset(font)
        subset.save_font(font, out, options)
        LETTERS[use] = base64.b64encode(out.getvalue()).decode()
    face = f"@font-face{{font-family:Outfit;font-weight:400 600;src:url(data:font/woff2;base64,{LETTERS[use]})}}" if use else ""
    path.write_text(picture.replace("<style>", "<style>" + face, 1), encoding="utf-8", newline="\n")


def shape(w, h, corners, r=12):
    """A rectangle that is only round where nothing is attached: top left, top right, bottom right, bottom left."""
    tl, tr, br, bl = corners
    c = lambda on, d: f"a{r} {r} 0 0 1 {d}" if on else ""
    return f"M{r * tl} 0H{w - r * tr}{c(tr, f'{r} {r}')}V{h - r * br}{c(br, f'-{r} {r}')}H{r * bl}{c(bl, f'-{r} -{r}')}V{r * tl}{c(tl, f'{r} -{r}')}Z"


def panel(h, label, body, css="", corners=(1, 1, 1, 1)):
    back = f'<path d="{shape(W, h, corners)}" fill="{BG}"/>' if corners != (1, 1, 1, 1) else f'<rect width="{W}" height="{h}" rx="12" fill="{BG}"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" role="img" aria-label="{label}"><title>{label}</title>'
            f'<style>text{{font-family:{FONT};font-size:18px;fill:{SOFT}}}.i{{fill:{INK}}}.b{{font-weight:600}}.m{{text-anchor:middle}}.e{{text-anchor:end}}{MOTION}{css}'
            f'@media(prefers-reduced-motion:reduce){{*{{animation:none!important}}.run,.hand,.met,.ping{{display:none}}}}</style><defs><linearGradient id="met" gradientUnits="userSpaceOnUse" x1="-90" y1="0" x2="0" y2="0"><stop stop-color="#cfe0ff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'
            f'{back}{meteors(h, [(60, 30, 24, 2), (330, 10, 32, 6.5), (120, h * .5, 14, 9.5)])}{body}</svg>\n')


# ---- the intro: what I work on, and what I'm learning -------------------------------------------------

GESTURES = {  # how far thumb, index, middle, ring and little finger are bent, and how far they are spread
    "Open hand": ((0, 0, 0, 0, 0), 1.25), "Peace": ((1, 0, 0, 1, 1), 1.7), "Point": ((1, 0, 1, 1, 1), 1), "Pinch": ((.45, .5, .12, .06, 0), 1.2), "Fist": ((1, 1, 1, 1, 1), .6)}
FINGERS = [((-20, -20), (24, 19, 16), -46), ((-21, -64), (28, 18, 14), -9), ((-4, -68), (32, 20, 15), 0), ((12, -64), (28, 19, 14), 8), ((26, -54), (21, 13, 11), 17)]
BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]]


def hand(bends, spread):
    """The 21 points a hand tracker sees, from how far each finger is bent."""
    points = [(0., 0.)]
    for f, ((x, y), lengths, lean) in enumerate(FINGERS):
        points.append((x, y))
        bend = 0
        for joint, length in enumerate(lengths):
            if f:  # a bent finger folds towards you, so it looks shorter
                bend += bends[f] * (62, 88, 62)[joint]
                side, reach = math.radians(lean * spread), math.cos(math.radians(bend))
            else:  # the thumb folds across the palm instead
                side, reach = math.radians(lean + bends[0] * (38, 78, 92)[joint]), 1
            x, y = x + length * reach * math.sin(side), y - length * reach * math.cos(side)
            points.append((x, y))
    return points


def tracked(size):
    poses, hold = [hand(*g) for g in GESTURES.values()], 2.5
    whole, keys, frames = hold * len(poses), [0], [poses[0]]
    for i in range(len(poses)):
        keys += [(i + .76) / len(poses), (i + 1) / len(poses)]
        frames += [poses[i], poses[(i + 1) % len(poses)]]
    times = ";".join(f"{k:.4g}" for k in keys)
    ease = ";".join(["0 0 1 1", ".5 0 .2 1"] * len(poses))
    move = lambda what, values: f'<animate attributeName="{what}" dur="{whole}s" repeatCount="indefinite" calcMode="spline" keyTimes="{times}" keySplines="{ease}" values="{";".join(values)}"/>'
    line = lambda pose: "".join("M" + "L".join(f"{pose[i][0]:.1f} {pose[i][1]:.1f}" for i in bone) for bone in BONES)
    tips = (4, 8, 12, 16, 20)
    dots = lambda live: "".join(f'<circle cx="{poses[0][i][0]:.1f}" cy="{poses[0][i][1]:.1f}" r="{4.4 if i in tips else 2.7}" fill="{FIRE if i in tips else "#cfe0ff"}"' + (f'>{move("cx", [f"{p[i][0]:.1f}" for p in frames])}{move("cy", [f"{p[i][1]:.1f}" for p in frames])}</circle>' if live else "/>") for i in range(21))
    names = "".join(f'<text class="i m g" y="34" style="font-size:15px;animation-delay:{i * hold - whole:.2f}s">{name}</text>' for i, name in enumerate(GESTURES))
    frame = "".join(f'<path d="M{x} {y + 14 * v}V{y}H{x + 14 * u}"/>' for x, u in ((-62, 1), (62, -1)) for y, v in ((-146, 1), (12, -1)))
    return (f'<g transform="scale({size})"><g fill="none" stroke="#8fa3bf" stroke-width="1.4" class="lock">{frame}</g>'
            f'<g class="mo sway"><path d="{line(poses[0])}" fill="none" stroke="#7d93b5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">{move("d", [line(p) for p in frames])}</path>{dots(True)}</g>'
            f'<g class="still"><path d="{line(poses[0])}" fill="none" stroke="#7d93b5" stroke-width="2.2"/>{dots(False)}</g>{names}</g>'), whole


def descent():
    """A model being tuned: steps that swing less and less until they rest at the lowest point."""
    rings = "".join(f'<ellipse rx="{r}" ry="{r * .56:.0f}" stroke-opacity="{.16 + .11 * i}"/>' for i, r in enumerate((86, 64, 43, 23)))
    path = [(-74 * .74 ** k, (30 if k % 2 else -30) * .7 ** k) for k in range(12)] + [(0, 0)]
    d = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in path)
    return (f'<g fill="none" stroke="#8fa3bf" stroke-width="1.4" transform="rotate(-18)">{rings}<path class="walk" d="{d}" pathLength="100" stroke="{FIRE}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>'
            f'<circle r="7" class="land" stroke="{FIRE}" stroke-width="1.6"/><g class="mo"><circle r="4.6" fill="#fff" stroke="none"><animateMotion dur="7s" repeatCount="indefinite" path="{d}" keyPoints="0;1;1" keyTimes="0;.6;1" calcMode="spline" keySplines=".2 .5 .4 1;0 0 1 1"/></circle></g><circle class="still" r="4.6" fill="#fff" stroke="none"/></g>')


def learning(x, y, spots):
    """Three small live icons: a loop, packets on a network, and one box feeding others."""
    ride = lambda d, sec, start=0.: f'<circle r="3.2" fill="{FIRE}"><animateMotion dur="{sec}s" begin="-{start}s" repeatCount="indefinite" path="{d}"/></circle>'
    loop, box = "M0 0C8 -14 25 -12 25 0S8 14 0 0S-25 -12 -25 0S-8 14 0 0", '<rect x="{}" y="{}" width="13" height="11" rx="2.5"/>'
    icons = {
        "MLOps": (f'<path d="{loop}"/>', ride(loop, 3.6)),
        "Networking protocols": ('<path d="M-20 9L0 -12L20 9Z"/><g fill="#05070b"><circle cx="-20" cy="9" r="5"/><circle cy="-12" r="5"/><circle cx="20" cy="9" r="5"/></g>', ride("M-20 9L0 -12L20 9Z", 3) + ride("M20 9L0 -12L-20 9Z", 4.4, 2)),
        "System design": (f'<path d="M-11 0H-2M-2 -12V12M-2 -12H11M-2 0H11M-2 12H11"/>{box.format(-24, -5.5)}{box.format(11, -17.5)}{box.format(11, -5.5)}{box.format(11, 6.5)}', ride("M-11 0H-2V-12H11", 1.8) + ride("M-11 0H-2V12H11", 1.8, .9)),
    }
    out = ""
    for i, (name, (lines, dots)) in enumerate(icons.items()):
        out += f'<g transform="translate({x + spots[i][0]} {y + spots[i][1]})"><g fill="none" stroke="#8fa3bf" stroke-width="1.7" stroke-linejoin="round">{lines}</g><g class="mo">{dots}</g><text class="i" x="37" y="6" style="font-size:17px">{name}</text></g>'
    return out


def intro(small=False):
    picture, whole = tracked(.94)
    say = "My goal is to build AI that understands how people move, small and fast enough for everyday devices. Today I work on gesture recognition and model optimization. Right now I'm learning MLOps, networking protocols and system design."
    big = lambda t, x, y, size: f'<text class="i b" x="{x}" y="{y}" style="font-size:{size}px;letter-spacing:-.4px">{t}</text>'
    css = (f".still{{display:none}}.g{{opacity:0;animation:g {whole}s linear infinite}}@keyframes g{{0%,1%{{opacity:0}}3%,15.5%{{opacity:1}}18%,100%{{opacity:0}}}}"
           ".sway{animation:sway 9s ease-in-out infinite}@keyframes sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}.lock{animation:lock 2.5s ease-in-out infinite}@keyframes lock{0%,74%,100%{opacity:.9}86%{opacity:.25}}"
           ".walk{stroke-dasharray:100;animation:walk 7s cubic-bezier(.2,.5,.4,1) infinite}@keyframes walk{0%{stroke-dashoffset:100}60%,90%{stroke-dashoffset:0;opacity:1}97%,100%{stroke-dashoffset:0;opacity:0}}"
           ".land{opacity:0;animation:land 7s ease-out infinite}@keyframes land{0%,52%{opacity:0;transform:scale(.4)}56%{opacity:1}76%,100%{opacity:0;transform:scale(3)}}"
           "@media(prefers-reduced-motion:reduce){.mo{display:none}.still{display:inline}.g:first-of-type{opacity:1}}")
    if small:
        body = (f'<text x="28" y="50">My goal is to build</text>{big("AI that understands how", 28, 87, 27)}{big("people move, small and fast", 28, 121, 27)}{big("enough for everyday devices", 28, 155, 27)}<text x="28" y="192" style="font-size:17px">Today I work on gesture recognition</text><text x="28" y="215" style="font-size:17px">and model optimization.</text>'
                f'<g transform="translate(108 402)">{picture}</g><g transform="translate(292 340)">{descent()}</g><path d="M28 464H372" stroke="{LINE}"/><text x="28" y="504">Right now I\'m learning</text>{learning(54, 546, [(0, 0), (0, 52), (0, 104)])}')
        return panel(686, say, body, css).replace(f'viewBox="0 0 {W} ', 'viewBox="0 0 400 ').replace(f'<rect width="{W}"', '<rect width="400"', 1)
    body = (f'<text x="48" y="66">My goal is to build</text>{big("AI that understands how", 48, 106, 31)}{big("people move, small and fast", 48, 144, 31)}{big("enough for everyday devices", 48, 182, 31)}<text x="48" y="219" style="font-size:16.5px">Today I work on gesture recognition and model optimization.</text>'
            f'<g transform="translate(564 186)">{picture}</g><g transform="translate(722 128)">{descent()}</g>{rule(252, -4)}<text x="48" y="299">Right now I\'m learning</text>{learning(268, 293, [(0, 0), (132, 0), (379, 0)])}')
    return panel(334, say, body, css)


# One panel cut into seven tiles, because on GitHub every link needs a picture of its own. The tiles touch, so it reads as one.

CONTACT = {  # drawn here, about 26 wide round the middle
    "resume": ("Resume", "PDF", "M-9 -13H4L10 -7V13H-9ZM4 -13V-7H10M-4 0H5M-4 6H5"),
    "email": ("Email", "kanhakhantaal@gmail.com", "M-13 -9H13V9H-13ZM-13 -8L0 3L13 -8"),
}
PROFILES = {  # logos from Simple Icons, 24 by 24
    "linkedin": ("LinkedIn", "#4a9bf0", "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"),
    "medium": ("Medium", INK, "M13.54 12a6.8 6.8 0 01-6.77 6.82A6.8 6.8 0 010 12a6.8 6.8 0 016.77-6.82A6.8 6.8 0 0113.54 12zM20.96 12c0 3.54-1.51 6.42-3.38 6.42-1.87 0-3.39-2.88-3.39-6.42s1.52-6.42 3.39-6.42 3.38 2.88 3.38 6.42M24 12c0 3.17-.53 5.75-1.19 5.75-.66 0-1.19-2.58-1.19-5.75s.53-5.75 1.19-5.75C23.47 6.25 24 8.83 24 12z"),
    "dev": ("DEV", INK, "M7.42 10.05c-.18-.16-.46-.23-.84-.23H6l.02 2.44.04 2.45.56-.02c.41 0 .63-.07.83-.26.24-.24.26-.36.26-2.2 0-1.91-.02-1.96-.29-2.18zM0 4.94v14.12h24V4.94H0zM8.56 15.3c-.44.58-1.06.77-2.53.77H4.71V8.53h1.4c1.67 0 2.16.18 2.6.9.27.43.29.6.32 2.57.05 2.23-.02 2.73-.47 3.3zm5.09-5.47h-2.47v1.77h1.52v1.28l-.72.04-.75.03v1.77l1.22.03 1.2.04v1.28h-1.6c-1.53 0-1.6-.01-1.87-.3l-.3-.28v-3.16c0-3.02.01-3.18.25-3.48.23-.31.25-.31 1.88-.31h1.64v1.3zm4.68 5.45c-.17.43-.64.79-1 .79-.18 0-.45-.15-.67-.39-.32-.32-.45-.63-.82-2.08l-.9-3.39-.45-1.67h.76c.4 0 .75.02.75.05 0 .06 1.16 4.54 1.26 4.83.04.15.32-.7.73-2.3l.66-2.52.74-.04c.4-.02.73 0 .73.04 0 .14-1.67 6.38-1.8 6.68z"),
    "producthunt": ("Product Hunt", "#ff6154", "M13.604 8.4h-3.405V12h3.405c.995 0 1.801-.806 1.801-1.801 0-.993-.805-1.799-1.801-1.799zM12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zm1.604 14.4h-3.405V18H7.801V6h5.804c2.319 0 4.2 1.88 4.2 4.199 0 2.321-1.881 4.201-4.201 4.201z"),
    "instagram": ("Instagram", "url(#i)", "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"),
}


def moon(x, y, r, colour, lap, start, size):
    """A small moon with a fading tail, always going the same way round."""
    tail = "".join(f'<path d="M{r * math.cos(-t):.2f} {r * math.sin(-t):.2f}A{r} {r} 0 0 1 {r} 0" stroke-opacity="{o}"/>' for t, o in ((1.7, .16), (1.1, .25), (.5, .5)))
    return f'<g transform="translate({x} {y:.1f}) rotate({start})"><g class="turn" style="animation-duration:{lap}s"><g fill="none" stroke="{colour}" stroke-width="{size * .62:.1f}" stroke-linecap="round">{tail}</g><circle cx="{r}" r="{size}" fill="{colour}"/></g></g>'


def tile(name, w, h, corners, inside, more="", r=12):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{name}"><title>{name}</title><style>text{{font-family:{FONT};fill:{INK}}}.turn{{animation:turn linear infinite}}@keyframes turn{{to{{transform:rotate(360deg)}}}}@media(prefers-reduced-motion:reduce){{.turn{{animation:none}}}}</style>{more}'
            f'<path d="{shape(w, h, corners, r)}" fill="{BG}"/>{inside}</svg>\n')


def links():
    out = {}
    for small in (False, True):
        end = "-small" if small else ""
        w, h, x, r, k = (154, 62, 28, 15, .62) if small else (423, 104, 78, 25, .95)
        for i, (key, (name, note, path)) in enumerate(CONTACT.items()):
            y = h / 2 + (1 if small else 4)
            inside = f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ff9d4d14" stroke="#ff9d4d59" stroke-width="1.2"/><path transform="translate({x - .5 * k:.1f} {y}) scale({k * .82:.3f})" d="{path}" fill="none" stroke="{FIRE}" stroke-width="{1.9 / k if small else 2.1:.2f}" stroke-linecap="round" stroke-linejoin="round"/>' + moon(x, y, r, FIRE, 7 + 2 * i, 200 * i - 60, 2 if small else 3)
            if small:
                inside += f'<text x="{x + 25}" y="{y + 5}" style="font-size:15px;font-weight:600">{name}</text>'
            else:
                inside += f'<text x="{x + 44}" y="{y - 2}" style="font-size:20px;font-weight:600">{name}</text><text x="{x + 44}" y="{y + 20}" style="font-size:15px;fill:{SOFT}">{note}</text>'
            if i == 0:
                inside += f'<path d="M{w} {y - r}V{y + r}" stroke="{LINE}" stroke-width="2"/>'
            out[key + end] = tile(f"{name}, {note}", w, h, (i == 0, i == 1, 0, 0), inside, r=7 if small else 12)
        w, h, r, k, low, rise = (62, 82, 17, .72, 34, 9) if small else (169, 144, 28, 1.15, 62, 24)
        arc = lambda x: low - rise * (1 - ((x - 2.5 * w) / (2.5 * w)) ** 2)  # one orbit across all five
        for i, (key, (name, colour, path)) in enumerate(PROFILES.items()):
            x, solid = w / 2, "#ff4f86" if colour.startswith("url") else colour
            y = arc(i * w + x)
            orbit = "M" + "L".join(f"{t:.1f} {arc(i * w + t):.2f}" for t in [w * n / 12 for n in range(13)])
            more = (f'<defs><radialGradient id="g"><stop offset=".3" stop-color="{solid}" stop-opacity=".26"/><stop offset="1" stop-color="{solid}" stop-opacity="0"/></radialGradient><linearGradient id="i" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#ffc857"/><stop offset=".45" stop-color="#ff4f6d"/><stop offset="1" stop-color="#b04df0"/></linearGradient></defs>')
            inside = (f'<path d="{orbit}" fill="none" stroke="{REST}" stroke-opacity=".75" stroke-width="{1 if small else 1.4}"/><circle cx="{x}" cy="{y:.1f}" r="{r * 1.75:.0f}" fill="url(#g)"/><circle cx="{x}" cy="{y:.1f}" r="{r}" fill="#0c1119" stroke="#2f3b4c" stroke-width="1.2"/>'
                      f'<path transform="translate({x - 12 * k:.2f} {y - 12 * k:.2f}) scale({k})" d="{path}" fill="{colour}"/>' + moon(x, y, r, solid, (9, 6.5, 11, 7.5, 8.5)[i], (40, 200, 120, 300, 10)[i], 1.7 if small else 2.8)
                      + f'<text x="{x}" y="{y + (r + 16 if small else r + 28):.1f}" text-anchor="middle" style="font-size:{(9.4 if len(name) > 10 else 10.4) if small else 15.5}px;font-weight:{500 if small else 600}">{name}</text>')
            out[key + end] = tile(name, w, h, (0, 0, i == 4, i == 0), inside, more, 7 if small else 12)
    return out


# ---- the strips under the pictures: what you can do there ---------------------------------------------

SIGNS = {  # line drawings, about 26 wide round the middle
    "fly": "M-6 0A6 6 0 1 0 6 0A6 6 0 1 0 -6 0M-6.4 1.2C-11.5 4.6 -14 7.8 -12.8 9.1C-11 11 -3.5 7 2.8 2.2S14 -7.8 12.8 -9.1C11.8 -10.2 8.6 -8.9 4.6 -6.4",
    "list": "M-12 -8H-11M-12 0H-11M-12 8H-11M-5 -8H12M-5 0H12M-5 8H12",
    "play": "M-7 -10L11 0L-7 10Z",
    "inside": "M-12 0A12 12 0 1 0 12 0A12 12 0 1 0 -12 0M-4 0A4 4 0 1 0 4 0A4 4 0 1 0 -4 0",
    "tour": "M-8 13V-12M-8 -11H11L6 -4.5L11 2H-8",
    "star": "M0 -12L3.6 -4.3L12 -3.3L5.8 2.5L7.4 10.8L0 6.7L-7.4 10.8L-5.8 2.5L-12 -3.3L-3.6 -4.3Z",
    "back": "M10 0H-10M-3 -7L-10 0L-3 7",
    "system": "M-12 0A12 5 -25 1 0 12 0A12 5 -25 1 0 -12 0M-3.5 0A3.5 3.5 0 1 0 3.5 0A3.5 3.5 0 1 0 -3.5 0",
}


def strip(sign, name, note, small, half="", last=True, lap=8):
    """One action: a sign with its moon, what it is, and what happens. half is "left" or "right" when two share a row."""
    w = (154 if half else 308) if small else 423 if half else W
    lines = [] if small and half else textwrap.wrap(note, 37 if small else 32 if half else 96)
    x, r, k, big, tiny, gap = (27, 15, .62, 14 if half else 15, 12.5, 17) if small else (78, 25, .95, 20, 15, 21)
    h = max(60, 40 + gap * len(lines)) if small else 82 + gap * (len(lines) - 1) + 20
    y, tx = h / 2, x + (24 if small else 44)
    top = y - gap * len(lines) / 2 + (5 if small else 6)
    edge = 17 if small else 48
    inside = f'<path d="M{0 if half == "right" else edge} .6H{w if half == "left" else w - edge}" stroke="{LINE}" stroke-width="1.2"/>'
    if half == "left":
        inside += f'<path d="M{w} {y - r}V{y + r}" stroke="{LINE}" stroke-width="2"/>'
    inside += (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ff9d4d14" stroke="#ff9d4d59" stroke-width="1.2"/><path transform="translate({x} {y}) scale({k * .82:.3f})" d="{SIGNS[sign]}" fill="none" stroke="{FIRE}" stroke-width="{1.9 / k if small else 2.1:.2f}" stroke-linecap="round" stroke-linejoin="round"/>'
               + moon(x, y, r, FIRE, lap, lap * 47 % 360, 2 if small else 3) + f'<text x="{tx}" y="{top:.1f}" style="font-size:{big}px;font-weight:600">{name}</text>'
               + "".join(f'<text x="{tx}" y="{top + gap * (i + 1) + (0 if small else 1):.1f}" style="font-size:{tiny}px;fill:{SOFT}">{line}</text>' for i, line in enumerate(lines)))
    if sign != "back" and not (small and half):
        at, s = (w - 22, .8) if small else (w - 60, 1.1)
        inside += f'<path transform="translate({at} {y}) scale({s})" d="M-7 0H7M2 -5L7 0L2 5" fill="none" stroke="{SOFT}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    corners = (0, 0, last and half != "left", last and half != "right")
    assert not half or small or len(lines) == 2, name  # the two halves must be equally tall
    return tile(f"{name}. {note}", w, h, corners, inside, r=4.5 if small else 12)


def head(title, note, small, first=True):
    """A heading as the top of its panel: a sun with one planet, then the words."""
    w, h, x, y, r, size = (308, 46, 25, 26, 7, min(19, 480 / len(title))) if small else (W, 88 if first else 78, 60, 50, 11, 29 if first else 24)
    inside = "" if first else f'<path d="M{17 if small else 48} .6H{w - (17 if small else 48)}" stroke="{LINE}" stroke-width="1.2"/>'
    inside += (f'<circle cx="{x}" cy="{y}" r="{r * .36:.1f}" fill="{FIRE}"/><circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{REST}" stroke-width="1.2"/>{moon(x, y, r, FIRE, 5 if first else 8, 300, 1.8 if small else 2.8)}'
               f'<text x="{x + r + (9 if small else 16)}" y="{y + size * .35:.1f}" style="font-size:{size:.1f}px;font-weight:600;letter-spacing:-.3px">{title}</text>')
    if note and not (small and len(title) > 16):
        inside += f'<text x="{w - (17 if small else 48)}" y="{y + (4 if small else 6)}" text-anchor="end" style="font-size:{11.5 if small else 16}px;fill:{SOFT}">{note}</text>'
    return tile(f"{title}. {note}", w, h, (first, first, 0, 0), inside, r=4.5 if small else 12)


def about(number, small):
    """How the galaxy is laid out, as text on the same panel."""
    say = "GitHub numbers accounts in the order they are opened. The first ones are in the middle, the newest are at the rim, and I'm number"
    lines = textwrap.wrap(f"{say} {number:,}.", 45 if small else 88)
    w, x, y, gap, size = (308, 17, 24, 18, 12.5) if small else (W, 48, 30, 26, 17)
    lit = lambda t: t.replace(f"{number:,}", f'<tspan fill="{INK}" font-weight="600">{number:,}</tspan>')
    return tile(f"{say} {number:,}.", w, y + gap * (len(lines) - 1) + (18 if small else 30), (0, 0, 0, 0), "".join(f'<text x="{x}" y="{y + gap * i}" style="font-size:{size}px;fill:{SOFT}">{lit(t)}</text>' for i, t in enumerate(lines)))


def strips(projects, number, newest):
    tools = sum(len(names.split()) for row in ROWS for _, _, names in row)
    each = {
        "fly": ("fly", "Fly around it live", "Spin the view, click a logo to see where I use it, or drag one into the hole.", dict(last=False)),
        "list": ("list", "See it tool by tool", f"All {tools}, and how many of my projects use each", dict(lap=9)),
        "play": ("play", "Play it yourself", "Each block is a day I committed, brighter for more commits. Empty weeks are left out.", dict(lap=7)),
        "inside": ("inside", "Go inside", "From GitHub to my system, to a project, down to its files.", dict(half="left", last=False, lap=10)),
        "tour": ("tour", "Take the tour", "Five projects in about a minute, one after another.", dict(half="right", last=False, lap=7.5)),
        "star": ("star", "Add your own star", "Press the green button on the next page. A few minutes later, you're here at your real place."),
        "system": ("system", "Open my system", f"All {len(projects)} projects, year by year", dict(last=False, lap=11)),
        "back": ("back", "Back to my profile", "The black hole, the game and the rest", dict(lap=9)),
    }
    out = {}
    for small in (False, True):
        end = "-small" if small else ""
        out["about" + end] = about(number, small)
        for key, title, note in (("stack", "Stack", f"{tools} tools"), ("game", "Commit game", "every day I committed"), ("stats", "Stats", "refreshed every Monday"),
                                 ("galaxy", "Where I am in the GitHub universe", f"{newest // 10 ** 6} million accounts"), ("tools", "My stack, tool by tool", f"{tools} tools"), ("projects", "My system", f"{len(projects)} projects")):
            out[f"head-{key}{end}"] = head(title, note, small)
        for key, (sign, name, note, *more) in each.items():
            out[key + end] = strip(sign, name, note, small, **(more[0] if more else {}))
    return out


# ---- the stack: ten columns, four rows, nothing out of line -------------------------------------

LOGOS = HERE.parent / "docs" / "logos"
ROWS = [  # group, first column, tools
    [("Code", 0, "Python Rust Bash"), ("Data", 4, "NumPy pandas MongoDB MySQL SQLite Cassandra")],
    [("Models", 0, "PyTorch TensorFlow scikit-learn"), ("Language", 4, "Transformers LangChain spaCy NLTK FAISS")],
    [("Apps", 0, "Streamlit Flask FastAPI Django React Tailwind Three.js Tkinter")],
    [("Running it", 0, "Docker Azure Linux Git"), ("Vision and design", 5, "OpenCV YOLO MediaPipe Figma Blender")],
]


def slug(name):
    return re.sub("[^a-z0-9]", "", name.lower())


def logo(name, x, y, size):
    """The tool's own logo centred here, or its first letters in a plain outline if it has none."""
    file = LOGOS / f"{slug(name)}.svg"
    if file.exists():
        return file.read_text(encoding="utf-8").strip().replace("<svg ", f'<svg x="{x - size / 2:g}" y="{y - size / 2:g}" width="{size}" height="{size}" ', 1)
    return (f'<rect x="{x - size / 2 + 1:g}" y="{y - size / 2 + 1:g}" width="{size - 2}" height="{size - 2}" rx="9" fill="none" stroke="#5b6b82" stroke-width="1.5"/>'
            f'<text class="i b m" x="{x:g}" y="{y + 6:g}" style="font-size:17px">{name[:2]}</text>')


def panel_stack():
    count = Counter(t for used in DATA["tools"].values() for t in used)
    known = {t for row in ROWS for _, _, names in row for t in names.split()}
    if set(count) - known:
        print("not in the stack yet:", ", ".join(sorted(set(count) - known)))
    out, left, step, tall = [], 28, 79, 142
    for r, row in enumerate(ROWS):
        y = 48 + r * tall
        if r:
            out.append(rule(y - 32, -3 * r))
        for group, col, names in row:
            out.append(f'<text x="{left + 20 + col * step:g}" y="{y}" style="font-size:16px">{group}</text>')
            for i, name in enumerate(names.split()):
                x = left + (col + i + .5) * step
                turn = r * .9 + (col + i) * .13  # a wave that crosses the logos row by row
                out.append(f'<g class="in" style="animation-delay:{turn * .35:.2f}s"><circle class="ping" cx="{x:g}" cy="{y + 42}" r="21" style="animation-delay:{1.7 + turn:.2f}s"/><g class="hop" style="animation-delay:{1.5 + turn:.2f}s">{logo(name, x, y + 42, 38)}</g>'
                           f'<text class="i m" x="{x:g}" y="{y + 84}" style="font-size:13.5px">{name}</text></g>')
    return panel(48 + 4 * tall - 34, "My stack. " + " ".join(f"{g}: {', '.join(n.split())}." for row in ROWS for g, _, n in row), "".join(out),
                 ".hop{transform-box:fill-box;transform-origin:center;animation:hop 9s ease-in-out infinite}.ping{fill:none;stroke:#ff9d4d;stroke-width:1.5;opacity:0;transform-box:fill-box;transform-origin:center;animation:ping 9s ease-out infinite}@keyframes ping{0%{transform:scale(.7);opacity:.75}12%,100%{transform:scale(1.75);opacity:0}}@keyframes hop{4%{transform:translateY(-5px) scale(1.14)}9%,100%{transform:none}}", corners=(0, 0, 0, 0))


def stack():
    """What the interactive page needs to know."""
    uses, tools = {}, []
    for repo, used in DATA["tools"].items():
        for t in used:
            uses.setdefault(t, []).append(repo)
    for group, _, names in (g for row in ROWS for g in row):
        for name in names.split():
            repos = sorted(uses.get(name, []), key=str.lower)
            logo = f"logos/{slug(name)}.svg" if (LOGOS / f"{slug(name)}.svg").exists() else ""
            tools.append(dict(name=name, group=group, logo=logo, ring=0 if len(repos) > 7 else 1 if len(repos) > 2 else 2 if repos else 3, repos=repos))
    return tools


# ---- stats -------------------------------------------------------------------------------------

NIGHT = {20, 21, 22, 23, 0, 1, 2, 3}


def stats():
    h, hours, days = 584, DATA["hours"], DATA["weekdays"]
    tools = len({t for used in DATA["tools"].values() for t in used})
    cells = [(DATA["commits"], "commits"), (DATA["repos"], "repos of my own"), (tools, "tools in the code"), (DATA["best_day"][1], "commits, best day")]
    out = [f'<g class="in" style="animation-delay:{i * .12:.2f}s">{rolling(n, 46 + i * 194, 80)}<text x="{48 + i * 194}" y="110">{what}</text></g>' for i, (n, what) in enumerate(cells)]
    out.append(rule(146))

    share = round(100 * sum(hours[i] for i in NIGHT) / sum(hours))
    cx, cy, r0, r1 = 212, 376, 66, 126
    out.append(f'<text class="i b" x="48" y="188">Commits by hour</text><circle cx="{cx}" cy="{cy}" r="{r0 - 6}" fill="none" stroke="{LINE}"/><circle cx="{cx}" cy="{cy}" r="{r1 + 6}" fill="none" stroke="{LINE}"/>')
    glow = lambda lit: f"--c:{FIRE if lit else REST};--l:{'#fff0dc' if lit else '#a9bbd3'}"
    for i, n in enumerate(hours):  # a clock with 24 hours, midnight at the top
        a, b, r = math.radians(i * 15 - 5.8 - 90), math.radians(i * 15 + 5.8 - 90), r0 + (r1 - r0) * n / max(hours)
        at = lambda q, t: f"{cx + q * math.cos(t):.1f} {cy + q * math.sin(t):.1f}"
        if n:
            out.append(f'<path class="f" style="{glow(i in NIGHT)};animation-delay:{i / 2 - 12:g}s" fill="{FIRE if i in NIGHT else REST}" d="M{at(r0, a)}L{at(r, a)}A{r:.1f} {r:.1f} 0 0 1 {at(r, b)}L{at(r0, b)}A{r0} {r0} 0 0 0 {at(r0, a)}Z"/>')
    trail = "".join(f'<path d="M{cx} {cy - r0 + 6}V{cy - r1 - 6}" transform="rotate({-k * 1.5} {cx} {cy})" stroke-opacity="{.34 * .84 ** k:.2f}"/>' for k in range(14))
    out.append(f'<g class="hand" style="transform-origin:{cx}px {cy}px" stroke="{INK}" stroke-width="3.5">{trail}</g>')  # once round is a day; each hour lights as it passes
    out.append(f'<circle class="ping" cx="{cx}" cy="{cy}" r="{r1}"/>')  # midnight strikes
    out.append(f'<text class="i b m" x="{cx}" y="{cy + 4}" style="font-size:34px">{share}%</text><text class="m" x="{cx}" y="{cy + 27}" style="font-size:16px">8pm to 4am</text>')
    for name, x, y, side in (("midnight", cx, cy - r1 - 15, "m"), ("6am", cx + r1 + 14, cy + 6, ""), ("noon", cx, cy + r1 + 27, "m"), ("6pm", cx - r1 - 14, cy + 6, "e")):
        out.append(f'<text class="{side}" x="{x}" y="{y}" style="font-size:16px">{name}</text>')

    left, base = 452, 336
    out.append(f'<text class="i b" x="{left}" y="188">Commits by day</text><path d="M{left} {base + .5}H798" stroke="{LINE}"/>')
    for i, (name, n) in enumerate(zip(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], days)):
        x, tall, top = left + 4 + i * 50, max(2, n / max(days) * 96), n == max(days)
        r = min(4, tall)
        out.append(f'<path class="up" style="{glow(top)};animation-delay:{i * .08:.2f}s,{2 + i * .14:.2f}s" fill="{FIRE if top else REST}" d="M{x} {base}v{r - tall:.1f}q0 {-r:g} {r:g} {-r:g}h{34 - 2 * r:g}q{r:g} 0 {r:g} {r:g}v{tall - r:.1f}z"/>'
                   f'<text class="m" x="{x + 17}" y="{base + 23}" style="font-size:16px">{name}</text><text class="m{" i b" if top else ""}" x="{x + 17}" y="{base - tall - 7:.0f}" style="font-size:16px">{n}</text>')

    rows = list(DATA["languages"].items())
    rows = rows[:4] + ([("Other", sum(n for _, n in rows[4:]))] if len(rows) > 4 else [])
    most = max(n for _, n in rows)
    out.append(f'<text class="i b" x="{left}" y="404">Repos by main language</text>')
    for i, (name, n) in enumerate(rows):
        y, w = 436 + i * 27, n / most * 158
        out.append(f'<text x="{left}" y="{y}" style="font-size:16px">{name}</text><path class="out" style="{glow(n == most)};animation-delay:{.4 + i * .08:.2f}s,{3.4 + i * .14:.2f}s" fill="{FIRE if n == most else REST}" d="M{left + 144} {y - 12}h{w - 4:.1f}q4 0 4 4v4q0 4 -4 4h{4 - w:.1f}z"/>'
                   f'<text class="{"i b" if n == most else ""}" x="{left + 153 + w:.0f}" y="{y}" style="font-size:16px">{n}</text>')
    label = (", ".join(f"{n} {what}" for n, what in cells) + f". {share} percent of commits land between 8pm and 4am, India time. Commits by day: "
             + ", ".join(f"{a} {b}" for a, b in zip(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], days))
             + ". Repos by main language: " + ", ".join(f"{a} {b}" for a, b in rows) + ".")
    return panel(h, label, "".join(out), ".v{font-size:50px;font-weight:600;font-variant-numeric:tabular-nums}.roll{animation:roll 12s cubic-bezier(.3,0,.1,1) infinite}@keyframes roll{16%,100%{transform:translateY(-600px)}}"
                 ".ping{fill:none;stroke:#ff9d4d;stroke-width:2;opacity:0;transform-box:fill-box;transform-origin:center;animation:ping 12s ease-out infinite}@keyframes ping{0%{transform:scale(.5);opacity:.8}14%,100%{transform:scale(1.12);opacity:0}}"
                 "@keyframes f{0%{fill:var(--l)}9%,100%{fill:var(--c)}}.f{animation:f 12s linear infinite}@keyframes hand{to{transform:rotate(360deg)}}.hand{animation:hand 12s linear infinite}"
                 ".up,.out{transform-box:fill-box;animation:up .9s cubic-bezier(.2,.7,.2,1) backwards,f 12s linear infinite}.up{transform-origin:bottom}.out{transform-origin:left;animation-name:out,f}"
                 "@keyframes up{from{transform:scaleY(0)}}@keyframes out{from{transform:scaleX(0)}}", corners=(0, 0, 1, 1))


# ---- the commit game: a ship clears the calendar, one day at a time --------------------------------

SHADES = ["#64391a", "#a85c26", "#ee8a3c", "#ffd3a3"]


def shade(n):
    return 0 if n == 1 else 1 if n < 4 else 2 if n < 10 else 3


def game():
    h, dates = 344, {date.fromisoformat(d): n for d, n in DATA["dates"].items()}
    sunday = lambda d: d - timedelta((d.weekday() + 1) % 7)
    weeks = sorted({sunday(d) for d in dates})  # weeks without a commit are left out
    step = min(15.6, 750 / len(weeks))
    size, x0, y0, ship = step - 3.2, 423 - len(weeks) * step / 2, 84, 296
    where = lambda d: (x0 + (weeks.index(sunday(d)) + .5) * step, y0 + ((d.weekday() + 1) % 7 + .5) * step)

    # plan the flight: the lowest day in every week first, then back for the next lowest, and so on
    columns, order = {}, []
    for d in sorted(dates, key=lambda d: -where(d)[1]):
        columns.setdefault(sunday(d), []).append(d)
    for depth in range(max(map(len, columns.values()))):
        row = [columns[w][depth] for w in weeks if len(columns[w]) > depth]
        order += row[::-1] if depth % 2 else row
    t, x, flight, hits = .8, where(order[0])[0], [], []
    flight.append((0, x))
    for d in order:
        to = where(d)[0]
        t += max(.13, abs(to - x) / 360)
        x = to
        flight.append((t, x))
        hits.append((d, t, t + .17))
    end = hits[-1][2]
    whole = end + 4.2
    pct = lambda s: f"{100 * s / whole:.2f}%"

    out, over, css, total, count = [], [], [], sum(dates.values()), 0
    years = {}
    for i, w in enumerate(weeks):
        years.setdefault(max(d for d in dates if sunday(d) == w).year, i)
        out += [f'<rect x="{x0 + i * step + 1.6:.1f}" y="{y0 + r * step + 1.6:.1f}" width="{size:.1f}" height="{size:.1f}" rx="2.5" fill="#0f141c"/>' for r in range(7)]
    out += [f'<text x="{x0 + i * step + 1.6:.1f}" y="{y0 - 8}" style="font-size:14px">{y}</text>' for y, i in years.items()]
    wheel, turns = [f'<tspan x="0" y="0">0</tspan>'], ["0%{transform:none}"]
    for k, (d, fire, hit) in enumerate(hits):
        (cx, cy), n, back = where(d), dates[d], end + 2.9 + weeks.index(sunday(d)) * .018
        big = 1 + shade(n) * .45 + (1.6 if n == max(dates.values()) else 0)
        css.append(f"@keyframes c{k}{{0%,{pct(hit)}{{opacity:1}}{pct(hit + .02)},{pct(back)}{{opacity:0}}{pct(back + .25)},100%{{opacity:1}}}}")
        out.append(f'<rect x="{cx - size / 2:.1f}" y="{cy - size / 2:.1f}" width="{size:.1f}" height="{size:.1f}" rx="2.5" fill="{SHADES[shade(n)]}" style="animation:c{k} {whole:.2f}s linear infinite"/>')
        out.append(f'<path class="z" d="M{cx:.1f} {ship - 16}v-11" style="--d:{cy - ship + 24:.0f}px;animation-delay:{fire - whole:.2f}s"/>')
        out.append(f'<circle class="x" cx="{cx:.1f}" cy="{cy:.1f}" r="{8 * big:.1f}" style="animation-delay:{hit - whole:.2f}s"/>')
        if n > 9:
            over.append(f'<text class="i b m q" x="{min(780, max(66, cx)):.1f}" y="{cy - 12:.1f}" style="font-size:{17 if n < 50 else 26}px;animation-delay:{hit - whole:.2f}s">+{n}</text>')
        count += n
        wheel.append(f'<tspan x="0" y="{(k + 1) * 40}">{count}</tspan>')
        turns.append(f"{pct(hit)}{{transform:translateY({-(k + 1) * 40}px)}}")
    moves = "".join(f"{pct(t)}{{transform:translate({x:.1f}px,{ship}px)}}" for t, x in flight)
    first = flight[0][1]
    moves += (f"{pct(end + .5)}{{transform:translate({x:.1f}px,{ship}px)}}{pct(end + 1.3)}{{transform:translate({x:.1f}px,-60px)}}"  # away over the top, and in again from below
              f"{pct(end + 1.31)}{{transform:translate({first:.1f}px,{h + 60}px)}}{pct(end + 3)}{{transform:translate({first:.1f}px,{h + 60}px)}}100%{{transform:translate({first:.1f}px,{ship}px)}}")
    css += [f"@keyframes fly{{{moves}}}.fly{{animation:fly {whole:.2f}s linear infinite}}",
            f"@keyframes sum{{{''.join(turns)}{pct(whole - .7)},100%{{transform:none}}}}.sum{{animation:sum {whole:.2f}s step-end infinite}}",
            f".z{{stroke:#cfe6ff;stroke-width:2.4;stroke-linecap:round;opacity:0;animation:z {whole:.2f}s linear infinite}}@keyframes z{{0%{{opacity:1;transform:none}}{pct(.17)}{{opacity:1;transform:translateY(var(--d))}}{pct(.18)},100%{{opacity:0;transform:translateY(var(--d))}}}}",
            f".x{{fill:#ffb066;fill-opacity:.55;stroke:#fff0dc;stroke-width:1.2;opacity:0;transform-box:fill-box;transform-origin:center;animation:x {whole:.2f}s linear infinite}}@keyframes x{{0%{{opacity:.95;transform:scale(.35)}}{pct(.12)}{{opacity:.7;transform:scale(1)}}{pct(.42)},100%{{opacity:0;transform:scale(1.7)}}}}",
            f".q{{opacity:0;animation:q {whole:.2f}s linear infinite}}@keyframes q{{0%{{opacity:1;transform:none}}{pct(.7)}{{opacity:1}}{pct(1.1)},100%{{opacity:0;transform:translateY(-22px)}}}}",
            f".done{{opacity:0;animation:done {whole:.2f}s linear infinite}}@keyframes done{{0%,{pct(end + .5)}{{opacity:0}}{pct(end + .8)},{pct(end + 2.7)}{{opacity:1}}{pct(end + 3)},100%{{opacity:0}}}}",
            "@keyframes jet{50%{transform:scaleY(.55)}}.jet{animation:jet .16s linear infinite}@keyframes dr{to{transform:translateY(344px)}}.dr{animation:dr 9s linear infinite}.dr.b{animation-duration:20s}"]
    sky = ""
    for cls, r, many in (("dr", 1.1, 16), ("dr b", .7, 30)):  # the same stars twice, one screen apart, so the drift never ends
        dots = "".join(f'<circle cx="{(i * 197 + many * 31) % 846}" cy="{(i * 83 + many * 17) % h}" r="{r}"/>' for i in range(many))
        sky += f'<g class="{cls}" fill="#cfdcf2" fill-opacity=".5">{dots}<g transform="translate(0 {-h})">{dots}</g></g>'
    craft = ('<path class="jet" d="M-4 9L0 25L4 9Z" fill="#ff9d4d"/><path d="M0 -17L5 -3L16 8L16 12L5 9L-5 9L-16 12L-16 8L-5 -3Z" fill="#c9d6ea"/>'
             '<path d="M0 -17L5 -3L5 9L-5 9L-5 -3Z" fill="#f4f8ff"/><path d="M0 -8L2.4 0H-2.4Z" fill="#2b5fa8"/>')
    body = (f'{sky}<svg x="48" y="14" width="70" height="36" viewBox="0 -27 70 36"><text class="i b sum" style="font-size:28px">{"".join(wheel)}</text></svg>'
            f'<text x="108" y="41" style="font-size:16px">of {total} commits cleared</text><text class="e" x="798" y="41" style="font-size:16px">Click to play</text>'
            f'{"".join(out + over)}<g class="fly">{craft}</g><g class="done"><text class="i b m" x="423" y="{y0 + 3.5 * step + 2:.0f}" style="font-size:34px">All {total} cleared</text></g>')
    return panel(h, f"A small spaceship clears my commit calendar, {total} commits on {len(dates)} days", body, "".join(css), corners=(0, 0, 0, 0))


# ---- the galaxy: all of GitHub, and where I am in it -------------------------------------------------

GUESTS = HERE / "visitors.json"  # GitHub name: account number, oldest request first
ROOM = 24  # how many of the newest guests are shown by name
EACH = 250_000  # account numbers per star


def galaxy(guests, chart=None):
    """Distance from the middle is the account number, so everyone sits at their real place. The view flies in to mine and back."""
    sky = json.loads((HERE / "universe.json").read_text(encoding="utf-8"))
    h, cx, cy, squash, rng = 500, 423, 252, .44, random.Random(11)
    whole, near, leave, close = 27, 9, 21.5, 12  # seconds: loop, start flying in, start flying out; and how close it gets
    arm = lambda out: 5.2 * out ** .8

    def place(number, side, off=0.):
        out = math.sqrt(min(1, number / sky["newest"]))
        r = 22 + 338 * out
        return r * math.cos(side * math.pi + arm(out) + off), r * math.sin(side * math.pi + arm(out) + off)

    stars, many = {}, sky["newest"] // EACH
    for i in range(many):
        out = math.sqrt((i + .5) / many)
        x, y = place((i + .5) * EACH, i % 2, rng.uniform(-1.6, 1.6) if rng.random() < .2 else rng.gauss(0, .2 + .2 * (1 - out)))
        x, y = x + rng.gauss(0, 7), y + rng.gauss(0, 7)
        hue = rng.choices(["#ffd9ae", "#ffb066", "#fff6ea", "#bcd3ff"], [5 - 3 * out, 3 - out, 3, 1 + 4 * out])[0]
        key = (hue, rng.choices([1.3, 1.9, 2.5, 3.3, 4.6], [5, 6, 4, 2, .8])[0], rng.randrange(3))
        stars.setdefault(key, []).append(f"M{x:.1f} {y:.1f}h0")
    line = lambda d, hue, size, more="": f'<path{more} d="{"".join(d)}" stroke="{hue}" stroke-width="{size}" vector-effect="non-scaling-stroke"/>'
    glow = "".join(line(d, hue, w, f' stroke-opacity="{o}"') for (hue, size, _), d in stars.items() if size > 4 for w, o in ((15, .04), (11, .06), (7.5, .13)))
    dots = "".join(line(d, hue, size, f' class="tw t{t}"') for (hue, size, t), d in stars.items())
    gas = ""
    for side in (0, 1):
        for o in [i / 15 for i in range(1, 16)]:
            x, y = place(o * o * sky["newest"], side)
            gas += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rng.uniform(26, 44) + 52 * o:.0f}" fill="url(#{"ga" if o < .5 else "gb"})"/>'

    # names stay upright while the galaxy turns under them
    upright = lambda x, y, inner: f'<g transform="translate({x:.2f} {y:.2f})"><g class="back"><g transform="scale(1 {1 / squash:.4f}) rotate(9)">{inner}</g></g></g>'
    names, taken = "", [place(sky["number"], 1)]

    def free(number):
        """The distance from the middle is fixed, so slide along the arms to where there is most room for a name."""
        spots = [place(number, side, off / 20) for side in (0, 1) for off in range(-9, 10)]
        best = max(spots, key=lambda a: min(min(math.dist(a, b) for b in taken), 95) - .02 * math.dist(a, spots[9]))
        taken.append(best)
        return best

    for i, (name, number) in enumerate(sky["marks"].items()):
        taken.append(place(number, (i + 1) % 2))
        names += upright(*taken[-1], f'<circle r="3" fill="#fff"/><text class="k" x="9" y="5" style="font-size:14.5px;fill:#cdd6e2">{name}</text>')
    for name, number in list(guests.items())[-ROOM:]:
        names += upright(*free(number), f'<circle r="8" fill="#79b0ff" fill-opacity=".25"/><circle r="3.2" fill="#cfe0ff"/><text class="i k" x="10" y="5" style="font-size:14px">{name}</text>')
    x, y = place(sky["number"], 1)
    names += upright(x, y, f'<circle class="you" r="11" fill="none" stroke="{FIRE}" stroke-width="2"/><circle r="4.4" fill="{FIRE}"/><path d="M0 -4V-34" stroke="{FIRE}" stroke-width="1.6"/><text class="i b m k" y="-42" style="font-size:20px">I\'m here</text>')

    if chart is not None:  # the interactive page draws the same map
        spots = iter(taken[1:])
        flat = lambda name, p: {"name": name, "u": round(p[0] / 360, 4), "v": round(p[1] / 360, 4)}
        chart |= {k: sky[k] for k in ("name", "number", "opened", "newest")} | {"me": {k: v for k, v in flat("", taken[0]).items() if k != "name"},
                  "marks": [flat(n, next(spots)) for n in sky["marks"]], "guests": [flat(n, next(spots)) for n in list(guests)[-ROOM:]]}

    # my own star, too small to see until the view is close: a ring for every year, a dot for every commit
    years, total = {}, sum(DATA["dates"].values())
    for d, n in DATA["dates"].items():
        years.setdefault(d[:4], []).extend([date.fromisoformat(d).timetuple().tm_yday / 366 * math.tau] * n)
    rings = tags = ""
    for i, (year, turns) in enumerate(years.items()):
        r = 6 + 11 * i / max(1, len(years) - 1)
        spots = {}
        for a in turns:
            q, a = r + rng.gauss(0, .3), a + rng.gauss(0, .05)
            spots.setdefault(rng.choice([("#ffd3a3", 2.6), ("#ff9d4d", 3.4), ("#fff6ea", 2.2)]), []).append(f"M{q * math.cos(a):.2f} {q * math.sin(a):.2f}h0")
        rings += (f'<circle r="{r:.2f}" stroke="#ffffff" stroke-opacity=".16" stroke-width="1" vector-effect="non-scaling-stroke"/>'
                  f'<g class="spin" style="animation-duration:{26 * (r / 6) ** 1.5:.0f}s">{"".join(line(d, hue, size) for (hue, size), d in spots.items())}</g>')
        tilt = math.radians(9)
        tags += f'<text class="k m" x="{cx + r * close * math.cos(tilt):.0f}" y="{cy - r * close * math.sin(tilt) + 5:.0f}" style="font-size:13px;fill:#cdd6e2">{year}</text>'
    mine = f'<g transform="translate({x:.2f} {y:.2f})"><g class="close" fill="none" stroke-linecap="round">{rings}</g></g>' + upright(x, y, f'<circle class="close" r="5" fill="url(#gc)"/><circle r=".34" fill="#fff6ea"/>')

    # the flight: size grows evenly to the eye while my star slides to the middle
    ease = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    size, slide, steps = [], [], 36
    for start, end, into in ((near, near + 4.5, True), (leave, leave + 4.5, False)):
        for k in range(steps + 1):
            e = ease(k / steps) if into else 1 - ease(k / steps)
            z, at = close ** e, f"{100 * (start + (end - start) * k / steps) / whole:.2f}%"
            f = 1 - (1 - e) / z
            size.append(f"{at}{{transform:scale({z:.4f})}}")
            slide.append(f"{at}{{transform:translate({-f * x:.3f}px,{-f * y:.3f}px)}}")
    at = lambda t: f"{100 * t / whole:.2f}%"
    fly = lambda name, frames: f"@keyframes {name}{{0%{{transform:none}}{''.join(frames)}100%{{transform:none}}}}.{name}{{animation:{name} {whole}s linear infinite}}"

    n = len(guests)
    grad = lambda name, stops: f'<radialGradient id="{name}">' + "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops) + "</radialGradient>"
    small = 'style="font-size:16px"'
    opened = date.fromisoformat(sky["opened"])
    body = ("<defs>" + grad("ga", [(0, "#ff9d4d", .2), (1, "#ff9d4d", 0)]) + grad("gb", [(0, "#5f8fe0", .1), (1, "#5f8fe0", 0)])
            + grad("gd", [(0, "#c79a78", .16), (.6, "#5f7fc0", .07), (1, "#5f8fe0", 0)]) + grad("gc", [(0, "#fffaf0", 1), (.12, "#ffe6c2", .85), (.4, "#ffb066", .28), (1, "#ff9d4d", 0)])
            + f'<clipPath id="edge"><rect width="{W}" height="{h}" rx="12"/></clipPath></defs>'
            f'<g clip-path="url(#edge)"><g transform="translate({cx} {cy})"><g class="size"><g transform="rotate(-9) scale(1 {squash})"><g class="spin"><g class="slide">'
            f'<circle r="410" fill="url(#gd)"/>{gas}<circle r="122" fill="url(#gc)"/><g fill="none" stroke-linecap="round">{glow}{dots}</g>{mine}<g class="far">{names}</g></g></g></g></g></g></g>'
            f'<g class="far"><text x="48" y="{h - 26}" {small}>One star for every {EACH:,} account numbers, oldest in the middle</text>'
            f'<text class="e" x="798" y="{h - 26}" {small}>{"Click to go inside" if not n else f"{n} visitor{chr(115) * (n > 1)} so far. Click to go inside"}</text></g>'
            f'<g class="close">{tags}<text class="i b" x="48" y="50" style="font-size:22px">{sky["name"]}</text><text x="48" y="76" {small}>Account number {sky["number"]:,}, opened {opened.day} {opened:%B %Y}</text>'
            f'<text x="48" y="{h - 26}" {small}>{total} commits, one dot each</text><text class="e" x="798" y="{h - 26}" {small}>Every ring is a year</text></g>')
    css = (f".k{{paint-order:stroke;stroke:{BG};stroke-width:3px;stroke-opacity:.85;stroke-linejoin:round}}@keyframes spin{{to{{transform:rotate(360deg)}}}}.spin{{animation:spin 160s linear infinite}}.back{{animation:spin 160s linear infinite reverse}}"
           "@keyframes tw{50%{opacity:.55}}.tw{animation:tw 3.4s ease-in-out infinite}.t1{animation-duration:4.7s;animation-delay:-2s}.t2{animation-duration:6.1s;animation-delay:-3s}"
           "@keyframes you{0%{transform:scale(.6);opacity:1}100%{transform:scale(2);opacity:0}}.you{animation:you 2s ease-out infinite}"
           + fly("size", size) + fly("slide", slide)
           + f"@keyframes far{{0%,{at(near)}{{opacity:1}}{at(near + 1.1)},{at(leave + 3.6)}{{opacity:0}}{at(leave + 4.6)},100%{{opacity:1}}}}.far{{animation:far {whole}s linear infinite}}"
           + f"@keyframes close{{0%,{at(near + 3)}{{opacity:0}}{at(near + 4.3)},{at(leave)}{{opacity:1}}{at(leave + 1)},100%{{opacity:0}}}}.close{{opacity:0;animation:close {whole}s linear infinite}}")
    return panel(h, f"All of GitHub as a spiral galaxy, with my place in it: account number {sky['number']:,}. My {total} commits circle my star.", body, css, corners=(0, 0, 0, 0))


# ---- my system: every project a star, folders its moons ----------------------------------------------

PROJECTS = HERE.parent / "docs" / "universe" / "projects.json"
PAGE = "https://kanha02052002.github.io/Kanha02052002/universe/"
TINT = {"Python": "#5aa0e6", "Jupyter Notebook": "#f59a4a", "HTML": "#f0714a", "JavaScript": "#f2d75c", "TypeScript": "#59d0c2", "CSS": "#a582e8", "Rust": "#d9a07c"}


def system(projects):
    h, cx, cy, ax, ay, n = 560, 423, 262, 340, 196, len(projects)
    far = lambda i: .16 + .84 * math.sqrt(i / n)
    spots = [(p, cx + ax * far(i + .6) * math.cos(i * 2.39996), cy + ay * far(i + .6) * math.sin(i * 2.39996), 2.4 + math.sqrt(p["commits"]) * .95) for i, p in enumerate(projects)]
    used = {p["language"] for p in projects}
    glows = "".join(f'<radialGradient id="g{slug(k) or "none"}"><stop stop-color="#fff"/><stop offset=".14" stop-color="#fff"/><stop offset=".2" stop-color="{c}"/><stop offset=".36" stop-color="{c}" stop-opacity=".4"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'
                    for k, c in {**TINT, "": "#aeb9c9", "me": FIRE}.items() if k in used or k in ("", "me"))
    out, taken = [], [(cx - 40, cy - 22, cx + 40, cy + 40)]
    for i in range(1, n):
        if projects[i]["first"][:4] != projects[i - 1]["first"][:4]:
            r = far(i + .1)
            out.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{ax * r:.0f}" ry="{ay * r:.0f}" fill="none" stroke="#fff" stroke-opacity=".12"/>')
            a = max((k * math.tau / 60 for k in range(60)), key=lambda a: min(math.dist((cx + ax * r * math.cos(a), cy + ay * r * math.sin(a)), q[1:3]) for q in spots))  # the emptiest stretch of the ring
            tx, ty = cx + ax * r * math.cos(a), cy + ay * r * math.sin(a)
            out.append(f'<text class="k m" x="{tx:.0f}" y="{ty + 5:.0f}" style="font-size:13px">{projects[i]["first"][:4]}</text>')
            taken.append((tx - 18, ty - 8, tx + 18, ty + 8))
    labels = []
    for k, (p, x, y, r) in enumerate(spots):
        moons = len(p["files"].get("d", {}))
        orbit = "".join(f'<circle cx="{(r + 6) * math.cos(m * math.tau / min(moons, 8)):.1f}" cy="{(r + 6) * math.sin(m * math.tau / min(moons, 8)):.1f}" r="1.1"/>' for m in range(min(moons, 8)))
        out.append(f'<g transform="translate({x:.1f} {y:.1f})"><circle class="tw t{k % 3}" r="{r * 3.2:.1f}" fill="url(#g{slug(p["language"]) if p["language"] in TINT else "none"})"/>' + (f'<g class="moons" fill="#dfe8f5" style="animation-duration:{7 + r:.0f}s">{orbit}</g>' if moons else "") + "</g>")
    for p, x, y, r in sorted(spots, key=lambda s: -s[3]):  # the busiest projects get their name first
        w = len(p["name"]) * 6.7 / 2 + 3
        for dx, top in ((0, y + r + 5), (0, y - r - 20), (w + r + 4, y - 8), (-w - r - 4, y - 8)):  # below, above, right, left
            box = (x + dx - w, top, x + dx + w, top + 15)
            clear = lambda o: box[2] <= o[0] or box[0] >= o[2] or box[3] <= o[1] or box[1] >= o[3]
            if box[0] > 8 and box[2] < W - 8 and all(map(clear, taken)) and all(clear((a - q, b - q, a + q, b + q)) for o, a, b, q in spots if o is not p):
                taken.append(box)
                labels.append(f'<text class="k m" x="{x + dx:.1f}" y="{top + 11:.1f}" style="font-size:13px;fill:#dbe3ee">{p["name"]}</text>')
                break
    body = (f'<defs>{glows}</defs>{"".join(out)}<circle cx="{cx}" cy="{cy}" r="44" fill="url(#gme)"/>{"".join(labels)}<text class="k i b m" x="{cx}" y="{cy + 34}" style="font-size:16px">Me</text>'
            f'<text x="48" y="{h - 26}" style="font-size:16px">Every star is a project, the first ones closest to me</text><text class="e" x="798" y="{h - 26}" style="font-size:16px">Click to go inside</text>')
    css = (f".k{{paint-order:stroke;stroke:{BG};stroke-width:3px;stroke-linejoin:round}}@keyframes tw{{50%{{opacity:.7}}}}.tw{{animation:tw 3.4s ease-in-out infinite}}.t1{{animation-duration:4.7s;animation-delay:-2s}}.t2{{animation-duration:6.1s;animation-delay:-3s}}"
           "@keyframes moons{to{transform:rotate(360deg)}}.moons{animation:moons 9s linear infinite}")
    return panel(h, f"My {n} projects as stars around me, the oldest closest", body, css, corners=(0, 0, 0, 0))


def shown(key, alt, width="100%", where="../art/"):
    """A drawing with its own version for phones."""
    return f'<picture><source media="(max-width: 600px)" srcset="{where}{key}-small.svg"><img src="{where}{key}.svg" width="{width}" align="top" alt="{alt}"></picture>'


def tools_panel(small):
    """The stack once more, now with how many projects use each tool. One scale for every bar."""
    count, groups = Counter(t for used in DATA["tools"].values() for t in used), [(g, n.split()) for row in ROWS for g, _, n in row]
    most, each = max(count.values()), 2 if small else 4
    w, left, top, step, line, bar = (308, 17, 8, 141, 40, 96) if small else (W, 206, 34, 151, 50, 84)
    out, y = [], top
    for g, (group, names) in enumerate(groups):
        if g:
            out.append(f'<path d="M{17 if small else 48} {y - (6 if small else 17)}H{w - (17 if small else 48)}" stroke="{LINE}"/>')
        if small:
            y += 14
        out.append(f'<text x="{17 if small else 48}" y="{y + (2 if small else 14)}" style="font-size:{12.5 if small else 16}px;fill:{SOFT}">{group}</text>')
        if small:
            y += 14
        for i, name in enumerate(sorted(names, key=lambda n: -count[n])):
            x, at, n = left + i % each * step, y + i // each * line, count[name]
            size = 18 if small else 22
            badge = (f'<rect x="{x + 11 - size / 2}" y="{at + 11 - size / 2}" width="{size}" height="{size}" rx="{size * .24:.1f}" fill="none" stroke="#7f90a8" stroke-width="1.2"/><text x="{x + 11}" y="{at + 11 + size * .17:.1f}" text-anchor="middle" style="font-size:{size * .48:.1f}px;font-weight:600">{name[:2]}</text>'
                     if not (LOGOS / f"{slug(name)}.svg").exists() else logo(name, x + 11, at + 11, size))
            out.append(badge + f'<text x="{x + (26 if small else 32)}" y="{at + 8}" style="font-size:{12 if small else 14.5}px">{name}</text>'
                       + (f'<rect x="{x + (26 if small else 32)}" y="{at + 15}" width="{max(3, bar * .8 * n / most):.1f}" height="5" rx="2" fill="{FIRE}"/><text x="{x + (26 if small else 32) + max(3, bar * .8 * n / most) + 6:.1f}" y="{at + 21.5}" style="font-size:{11 if small else 12.5}px;fill:{SOFT}">{n}</text>' if n else ""))
        y += -(-len(names) // each) * line + (2 if small else 18)
    notes = ["The number is how many of my projects use it.", "Tools without one don't show up in code."]
    out.append(f'<path d="M{17 if small else 48} {y - (6 if small else 17)}H{w - (17 if small else 48)}" stroke="{LINE}"/>' + (f'<text x="17" y="{y + 14}" style="font-size:11.5px;fill:{SOFT}">{notes[0]}</text><text x="17" y="{y + 30}" style="font-size:11.5px;fill:{SOFT}">{notes[1]}</text>' if small else f'<text x="48" y="{y + 12}" style="font-size:15px;fill:{SOFT}">{" ".join(notes)}</text>'))
    say = " ".join(f"{g}: " + ", ".join(f"{n} ({count[n]})" if count[n] else n for n in names) + "." for g, names in groups)
    return tile(f"{say} {' '.join(notes)}", w, y + (42 if small else 34), (0, 0, 0, 0), "".join(out)), say


def project_row(p, line, small):
    """One project: a star in the colour of its language, what it is, and how much went into it."""
    colour, n = TINT.get(p["language"], "#9aa7b8"), p["commits"]
    text = textwrap.wrap(line, 42 if small else 78)
    w, x, tx, h = (308, 27, 48, 34 + 15.5 * len(text) + 6) if small else (W, 72, 112, 50 + 19 * len(text) + 8)
    r, y = min(9, 2.6 + math.sqrt(n) * .6) * (.72 if small else 1), h / 2
    inside = (f'<defs><radialGradient id="g"><stop stop-color="{colour}" stop-opacity=".75"/><stop offset="1" stop-color="{colour}" stop-opacity="0"/></radialGradient></defs><path d="M{tx} .5H{w - (17 if small else 48)}" stroke="{LINE}" stroke-opacity=".7"/><circle cx="{x}" cy="{y}" r="{r * 2.9:.1f}" fill="url(#g)"/><circle cx="{x}" cy="{y}" r="{r:.1f}" fill="{colour}"/><circle cx="{x}" cy="{y}" r="{r * .5:.1f}" fill="#fff"/>'
              f'<text x="{tx}" y="{23 if small else 32}" style="font-size:{13.5 if small else 17}px;font-weight:600">{p["name"]}</text><text x="{w - (17 if small else 48)}" y="{23 if small else 32}" text-anchor="end" style="font-size:{11 if small else 14.5}px;fill:{SOFT}">{n} commit{"s" * (n != 1)}</text>'
              + "".join(f'<text x="{tx}" y="{(39 if small else 54) + (15.5 if small else 19) * i}" style="font-size:{12 if small else 14.5}px;fill:{SOFT}">{html.escape(t, quote=False)}</text>' for i, t in enumerate(text)))
    return tile(html.escape(f"{p['name']}. {line}"), w, h, (0, 0, 0, 0), inside)


def pages(projects):
    """Two pages the README opens: the stack tool by tool, and every project by year."""
    more, rows = HERE.parent / "more", HERE / "projects"
    more.mkdir(exist_ok=True), rows.mkdir(exist_ok=True)
    back = f'<a href="https://github.com/Kanha02052002">{shown("do-back", "Back to my profile")}</a>'
    for small in (False, True):
        picture, say = tools_panel(small)
        save(HERE / f"tools{'-small' * small}.svg", picture)
    live = PAGE.removesuffix("universe/")
    (more / "stack.md").write_text(f'<a href="{live}">{shown("do-head-tools", "My stack, tool by tool")}{shown("tools", say)}</a>{back}\n', encoding="utf-8", newline="\n")
    lines, years, keep = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))["lines"], {}, set()
    for p in projects:
        years.setdefault(p["first"][:4], []).append(p)
    out = f'<a href="{PAGE}#me">{shown("do-head-projects", "My system")}<img src="../art/system.svg" width="100%" align="top" alt="My {len(projects)} projects as stars around me, the oldest closest"></a>'
    for year, ps in sorted(years.items(), reverse=True):
        for small in (False, True):
            keep.add(f"{year}{'-small' * small}.svg")
            save(rows / f"{year}{'-small' * small}.svg", head(year, f"{len(ps)} project{'s' * (len(ps) > 1)}", small, first=False))
        out += shown(f"projects/{year}", f"{year}, {len(ps)} projects")
        for p in sorted(ps, key=lambda p: -p["commits"]):
            line = lines.get(p["name"]) or p["about"] or "No description yet."
            for small in (False, True):
                keep.add(f"{p['name']}{'-small' * small}.svg")
                save(rows / f"{p['name']}{'-small' * small}.svg", project_row(p, line, small))
            out += f'<a href="{PAGE}#{p["name"]}">{shown("projects/" + p["name"], html.escape(p["name"] + ". " + line))}</a>'
    (more / "projects.md").write_text(out + back + "\n", encoding="utf-8", newline="\n")
    for old in rows.glob("*.svg"):  # a project that is gone takes its row with it
        if old.name not in keep:
            old.unlink()


if __name__ == "__main__":
    projects, chart, place = json.loads(PROJECTS.read_text(encoding="utf-8")), {}, json.loads((HERE / "universe.json").read_text(encoding="utf-8"))
    for name, picture in {"stack": panel_stack(), "game": game(), "stats": stats(), "galaxy": galaxy(json.loads(GUESTS.read_text(encoding="utf-8")), chart), "system": system(projects),
                "intro": intro(), "intro-small": intro(small=True), **{f"link-{k}": v for k, v in links().items()},
                **{f"do-{k}": v for k, v in strips(projects, place["number"], place["newest"]).items()}}.items():
        save(HERE / f"{name}.svg", picture)
    (HERE.parent / "docs" / "stack.json").write_text(json.dumps(stack(), separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    (HERE.parent / "docs" / "game" / "commits.json").write_text(json.dumps(DATA["dates"], separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    chart["tour"] = [name for name in json.loads((HERE / "lines.json").read_text(encoding="utf-8"))["tour"] if any(p["name"] == name for p in projects)]
    PROJECTS.with_name("sky.json").write_text(json.dumps(chart, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    pages(projects)
