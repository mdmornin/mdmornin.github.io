"""Make projects/dots.json: one cloud of dots, about 3,140, with a position and color for each hobby project.

Reads the data embedded in the four live reports, so run it again after a report changes.
Every project gets one dot per mapped county, paired up by position so they glide between maps
rather than scatter.   python scripts/build_project_dots.py   (standard library only)
"""
import json
import random
import re
from pathlib import Path
from urllib.request import urlopen

SITE = "https://mdmornin.github.io/"
OUT = Path(__file__).resolve().parent.parent / "projects" / "dots.json"


def embedded(path, name):
    s = urlopen(SITE + path, timeout=120).read().decode("utf-8")
    at = re.search(r"(?:const|let|var)\s+" + name + r"\s*=\s*(?=\{)", s).end()
    return json.JSONDecoder().raw_decode(s, at)[0]


def counties():
    """Middle of each county's outline, with color for its fifth of the overdose death rate (5 = no data)."""
    D = embedded("gisBuilder/report.html", "D"); arcs = []
    for a in D["geo"]["arcs"]:
        x, y = a[:2]; p = [(x, y)]
        for i in range(2, len(a), 2):
            x += a[i]; y += a[i + 1]; p.append((x, y))
        arcs.append(p)
    xy = []
    for rings in D["geo"]["counties"]:
        best = (0, 0, 0)
        for r in rings:
            p = [q for i in r for q in (arcs[i] if i >= 0 else arcs[~i][::-1])]
            c = [a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])]; area = sum(c) / 2
            if abs(area) > best[0]:
                cx = sum((a[0] + b[0]) * k for a, b, k in zip(p, p[1:] + p[:1], c)) / (6 * area)
                cy = sum((a[1] + b[1]) * k for a, b, k in zip(p, p[1:] + p[:1], c)) / (6 * area)
                best = (abs(area), cx, cy)
        xy.append(best[1:] if best[0] else None)
    layer = next(l for l in D["layers"] if l["id"] == "oddeath"); print("counties colored by:", layer["label"], layer["years"])
    v = layer["v"]; known = sorted(x for x in v if x is not None)
    cut = [known[len(known) * k // 5] for k in (1, 2, 3, 4)]
    print("no outline, left out:", [D["names"][i] for i, p in enumerate(xy) if p is None])
    keep = [i for i, p in enumerate(xy) if p]
    return [xy[i] for i in keep], [5 if v[i] is None else sum(v[i] >= c for c in cut) for i in keep]


def cloud(M, color):
    f = M["layouts"]["clustered"]["xy"]
    return [(f[i], 1000 - f[i + 1]) for i in range(0, len(f), 2)], color


def erowid():
    D = embedded("erowid-sentiment-analysis/report.html", "DATA"); M = D["map"]
    of = [D["drugs"][D["points"][i]["drug"]]["class"] for i in M["i"]]
    rank = sorted(set(of), key=lambda c: (-of.count(c), c)); print("drug classes:", [(c, of.count(c)) for c in rank])
    return cloud(M, [min(rank.index(c), 8) for c in of])


def main():
    dreams, neuro = embedded("dream-reports/", "D")["map"], embedded("neuro-history/", "D")["map"]
    shapes = {"atlas": counties(), "erowid": erowid(), "dreams": cloud(dreams, dreams["cat"]), "neuro": cloud(neuro, neuro["region"])}
    n = len(shapes["atlas"][0]); rnd = random.Random(20261230); out = {}
    for k, (xy, c) in shapes.items():
        assert len(xy) == len(c) >= n, (k, len(xy), len(c))
        pick = sorted(rnd.sample(range(len(xy)), n), key=lambda i: xy[i][0]); strip = 56
        pick = [i for s in range(0, n, strip) for i in sorted(pick[s:s + strip], key=lambda i: xy[i][1])]
        xs, ys = [xy[i][0] for i in pick], [xy[i][1] for i in pick]; x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
        out[k] = {"aspect": round(w / h, 3) if k == "atlas" else 1.25, "x": [round((x - x0) / w * 1000) for x in xs],
                  "y": [round((y - y0) / h * 1000) for y in ys], "c": "".join(str(c[i]) for i in pick)}
        print(k, len(xy), "->", n, "colors", sorted(set(out[k]["c"])))
    OUT.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8"); print(OUT.name, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
