"""Colour each book like its Student Book cover (same colours as the English Time Audio site).
Usage: python3 cover.py level1/index.html ...   (level number is read from the path)
Inserts/replaces <style id="cover"> just before <style id="phonefit"> so it wins over the theme colours."""
import sys, re

# Cover colours, copied from English-Time-Audio/player.js PALETTE
COVER = {1: '#2563a8', 2: '#c22a45', 3: '#2e8540', 4: '#5b3fa8', 5: '#c84f14', 6: '#0f7c80'}
HEADDARK = {1: '#7fb3ec', 2: '#f28d9b', 3: '#7fd08b', 4: '#a996ea', 5: '#f5a06a', 6: '#6fd0d3'}

def rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def hx(c): return '#' + ''.join(f'{max(0, min(255, round(v))):02x}' for v in c)
def mix(a, b, t):  # t = share of b
    a, b = rgb(a), rgb(b); return hx([a[i] * (1 - t) + b[i] * t for i in range(3)])

def css(n):
    c = COVER[n]
    deep = mix(c, '#000000', .28)
    L = dict(sky=c, sky2=mix(c, '#ffffff', .38), bg=mix(c, '#ffffff', .91), line=mix(c, '#ffffff', .78),
             grass=mix(c, '#ffffff', .55), grass2=mix(c, '#ffffff', .42), coral=c, tint=mix(c, '#ffffff', .86))
    D = dict(sky=mix(c, '#000000', .55), sky2=mix(c, '#000000', .72), bg=mix(c, '#0b0b0b', .9), card=mix(c, '#161616', .82),
             line=mix(c, '#111111', .68), grass=mix(c, '#000000', .6), grass2=mix(c, '#000000', .68), coral=mix(c, '#ffffff', .12),
             tint=mix(c, '#111111', .7), mute=mix(HEADDARK[n], '#bbbbbb', .55))
    v = lambda d: ';'.join(f'--{k}:{x}' for k, x in d.items())
    return (f'<style id="cover">/* Level {n} = cover colour {c} */'
            f':root{{{v(L)}}}'
            f'.hero h1{{color:#fff!important;text-shadow:0 3px 0 {deep}}}.hero p{{color:#fffffff0!important}}'
            f'.trail::before{{border-left-color:{mix(c, "#ffffff", .45)}!important}}'
            f'.ochip.on,.pad.sel,.mo.on{{background:var(--tint)!important}}'
            f'@media (prefers-color-scheme: dark){{:root{{{v(D)}}}.trail::before{{border-left-color:{mix(c, "#000000", .3)}!important}}}}'
            f'</style>')

for f in sys.argv[1:]:
    n = int(re.search(r'level(\d)', f).group(1))
    s = open(f).read()
    s = re.sub(r'<style id="cover">.*?</style>', '', s, flags=re.S)
    i = s.find('<style id="phonefit">')
    s = s[:i] + css(n) + s[i:]
    s = re.sub(r'<meta name="theme-color" content="[^"]*">', f'<meta name="theme-color" content="{COVER[n]}">', s)
    open(f, 'w').write(s)
    print(f, COVER[n])
