#!/usr/bin/env python3
from pathlib import Path
import re

root = Path(__file__).resolve().parent.parent
stub_re = re.compile(
    r"\n?<script>\s*/\* Local static clone: mock quote/form API \*/[\s\S]*?</script>\n?",
    re.M,
)
n = 0
for p in root.rglob("*.html"):
    if "_source_pages" in p.parts:
        continue
    t = p.read_text(encoding="utf-8")
    nt, c = stub_re.subn("\n", t)
    if c:
        p.write_text(nt, encoding="utf-8")
        n += 1
        print("cleaned", p.relative_to(root))
print("done", n)
