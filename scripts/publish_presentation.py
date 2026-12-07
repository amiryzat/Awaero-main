"""Make the public copy of the presentation from web-dashboard/dist and deploy it to Vercel.

Run `npm run build` in web-dashboard first. The public copy drops the dashboard links
(the dashboard only runs on the Mac) and the speaker scripts.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / "web-dashboard" / "dist"
OUT = Path.home() / "Documents" / "awaero-presentation"


def public_html(h):
    def cut(pattern, repl="", count=1):
        nonlocal h
        h, n = re.subn(pattern, repl, h, flags=re.S)
        assert n == count, f"presentation changed: expected {count} of {pattern!r}, found {n}"

    cut(r'\s*<a class="live-link" href="/\?tab=live">.*?</a>')
    cut(r'\s*<a class="action" href="/\?tab=live">.*?</a>')
    cut(r'<a class="app-preview" href="/\?tab=live"[^>]*>(.*?)</a>', r'<div class="app-preview">\1</div>')
    cut(r'\s*<a class="text-link mt-3 inline-block" href="/\?tab=live">.*?</a>')
    cut(r'\s*<details class="notes"><summary>(Opening cue|Speaker notes|What to show|What to say)</summary>.*?</details>', count=7)
    return h


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for sub in ("assets", "presentation-media"):
        shutil.rmtree(OUT / sub, ignore_errors=True)
    (OUT / "assets").mkdir()
    built = (DIST / "presentation.html").read_text()
    (OUT / "index.html").write_text(public_html(built))
    results = (DIST / "data.html").read_text()   # "All results": nothing to strip
    (OUT / "data.html").write_text(results)
    shutil.copytree(DIST / "presentation-media", OUT / "presentation-media")
    shutil.copy(DIST / "favicon.png", OUT)
    # only the files the presentation uses, never the dashboard bundle
    todo, seen = re.findall(r"/assets/([\w.-]+)", built + results), set()
    while todo:
        name = todo.pop()
        if name in seen:
            continue
        seen.add(name)
        shutil.copy(DIST / "assets" / name, OUT / "assets")
        if name.endswith((".js", ".css")):
            body = (OUT / "assets" / name).read_text()
            todo += [n for n in re.findall(r"[\w-]+\.(?:js|css|webp|woff2|png)", body) if (DIST / "assets" / n).is_file()]
    print(f"public copy: {OUT} ({len(seen)} assets)")
    if "--no-deploy" not in sys.argv:
        subprocess.run(["npx", "--yes", "vercel", "deploy", "--prod", "--yes"], cwd=OUT, check=True)


if __name__ == "__main__":
    main()
