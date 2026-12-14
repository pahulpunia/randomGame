def pack(words):
    words = sorted(set(words)); out = []; prev = ''
    for w in words:
        n = 0
        while n < min(len(w), len(prev), 9) and w[n] == prev[n]: n += 1
        out.append(str(n) + w[n:]); prev = w
    return ''.join(out)
def unpack(s):
    import re
    res = []; prev = ''
    for n, suf in re.findall(r'(\d)([a-z]+)', s):
        w = prev[:int(n)] + suf; res.append(w); prev = w
    return res
