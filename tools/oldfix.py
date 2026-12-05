"""Make a built page work on older browsers (iPads/Chromebooks from before 2024).
- light-dark(a, b) in CSS -> a, plus the same rule with b inside @media (prefers-color-scheme: dark)
- x.at(-1) -> x[x.length-1]
Safe to run more than once."""
import re, sys

def split_args(v):
    depth, cur, out = 0, '', []
    for ch in v:
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ',' and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    out.append(cur)
    return [x.strip() for x in out]

def pick(val, which):
    while 'light-dark(' in val:
        i = val.index('light-dark(') + len('light-dark(')
        depth, j = 1, i
        while depth:
            if val[j] == '(':
                depth += 1
            elif val[j] == ')':
                depth -= 1
            j += 1
        a, b = split_args(val[i:j - 1])[:2]
        val = val[:i - len('light-dark(')] + (a if which == 0 else b) + val[j:]
    return val

def split_decls(body):
    depth, cur, out = 0, '', []
    for ch in body:
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ';' and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    if cur.strip():
        out.append(cur)
    return out

def parse(css):
    """returns list of (prelude, body) where body is str (declarations) or list (nested block)"""
    items, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        pre = css[i:j].strip()
        depth, k = 1, j + 1
        while depth and k < n:
            if css[k] == '{':
                depth += 1
            elif css[k] == '}':
                depth -= 1
            k += 1
        inner = css[j + 1:k - 1]
        if pre.startswith('@media') or pre.startswith('@supports'):
            items.append((pre, parse(inner)))
        else:
            items.append((pre, inner))
        i = k
    return items

def fix_css(css):
    if 'light-dark(' not in css:
        return css
    dark = []
    def walk(items, wrap):
        out = []
        for pre, body in items:
            if isinstance(body, list):
                out.append(pre + '{' + walk(body, wrap + [pre]) + '}')
                continue
            if 'light-dark(' not in body or pre.startswith('@'):
                out.append(pre + '{' + body + '}'); continue
            decls = split_decls(body)
            light = [pick(d, 0) for d in decls]
            dk = [pick(d, 1) for d in decls if 'light-dark(' in d]
            out.append(pre + '{' + ';'.join(light) + '}')
            rule = pre + '{' + ';'.join(dk) + '}'
            for w in reversed(wrap):
                rule = w + '{' + rule + '}'
            dark.append(rule)
        return ''.join(out)
    # keep @import/@charset-free text before the first rule as is
    res = walk(parse(css), [])
    return res + '\n@media (prefers-color-scheme: dark){' + ''.join(dark) + '}\n'

def fix_html(s):
    s = re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m.group(1) + fix_css(m.group(2)) + m.group(3), s, flags=re.S)
    s = re.sub(r'([A-Za-z_$][\w$.]*)\.at\(-1\)', r'\1[\1.length-1]', s)
    # inset:X (iOS 14.5+) -> top/right/bottom/left
    s = re.sub(r'([;{])inset:(-?[\d.]+(?:px|%)?)(?=[;}])', r'\1top:\2;right:\2;bottom:\2;left:\2', s)
    return s

if __name__ == '__main__':
    for p in sys.argv[1:]:
        s = open(p).read()
        t = fix_html(s)
        open(p, 'w').write(t)
        print(p, 'light-dark left:', t.count('light-dark('), '.at( left:', t.count('.at('))
