#!/usr/bin/env python3
"""Mirror crestpep.com homepage with local assets for 1:1 static clone."""

import hashlib
import os
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_HTML = ROOT / "crestpep_source.html"
OUT_HTML = ROOT / "index.html"
ASSETS = ROOT / "assets"
BASE = "https://crestpep.com"

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def local_path_for_url(url: str) -> Path:
    parsed = urllib.parse.urlparse(url)
    path = parsed.path.lstrip("/")
    if not path:
        path = "index.html"
    # strip query from filename
    if "?" in path:
        path = path.split("?")[0]
    return ASSETS / path


def download_asset(url: str, cache: dict) -> str:
    if url in cache:
        return cache[url]

    if url.startswith("//"):
        url = "https:" + url

    if not url.startswith(BASE):
        cache[url] = url
        return url

    local = local_path_for_url(url)
    local.parent.mkdir(parents=True, exist_ok=True)

    if not local.exists():
        try:
            data = fetch(url)
            local.write_bytes(data)
            print(f"  OK {url} -> {local.relative_to(ROOT)}")
        except Exception as e:
            print(f"  FAIL {url}: {e}")
            cache[url] = url
            return url

    rel = local.relative_to(ROOT).as_posix()
    cache[url] = rel
    return rel


def extract_urls(html: str) -> set:
    patterns = [
        r'https?://crestpep\.com[^"\')\s>]+',
        r'//crestpep\.com[^"\')\s>]+',
    ]
    urls = set()
    for pat in patterns:
        for m in re.findall(pat, html):
            url = m.rstrip("'\"),;")
            urls.add(url)
    return urls


def strip_tracking(html: str) -> str:
    """Remove analytics / tracking that breaks offline or is unnecessary."""
    blocks = [
        r"<script>\s*window\.innAnalyticsReady[\s\S]*?</script>\s*",
        r"<!-- Google Ads Conversion Tracking[\s\S]*?</script>\s*",
        r"<!-- Google tag \(gtag\.js\)[\s\S]*?</script>\s*",
        r'<script src="https://www\.googletagmanager\.com/gtag/js[^"]*"[^>]*></script>\s*',
        r'<script id="google_gtagjs-js-after">[\s\S]*?</script>\s*',
        r"<script>\s*\(function \(\) \{[\s\S]*?inn_track_hit[\s\S]*?</script>\s*",
        r"<script>\s*\(function \(\) \{[\s\S]*?inn_track_dwell[\s\S]*?</script>\s*",
        r"<script>\s*\(function \(\) \{[\s\S]*?inn_track_event[\s\S]*?</script>\s*",
        r"<script>\s*\(function \(\) \{[\s\S]*?inn_track_cta[\s\S]*?</script>\s*",
        r'<script type="speculationrules">[\s\S]*?</script>\s*',
        r'<script src="[^"]*hostinger-reach[^"]*"[^>]*></script>\s*',
        r'<script id="hostinger-reach-subscription-block-view-js-extra">[\s\S]*?</script>\s*',
        r"<link rel='dns-prefetch' href='//www\.googletagmanager\.com' />\s*",
        r'<link rel="alternate" type="application/rss\+xml"[^>]+/>\s*',
        r'<link rel="alternate" title="oEmbed[^>]+/>\s*',
        r'<link rel="https://api\.w\.org/"[^>]*/>\s*',
        r"<link rel='shortlink'[^>]*/>\s*",
    ]
    for pat in blocks:
        html = re.sub(pat, "", html, flags=re.IGNORECASE)
    return html


LOCAL_API_STUB = """
<script>
/* Local static clone: mock quote/form API */
(function () {
  var mock = function () {
    return Promise.resolve({ ok: true, json: function () { return Promise.resolve({ success: true, data: {} }); } });
  };
  var orig = window.fetch;
  window.fetch = function (url, opts) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    if (u.indexOf('/api/quote') !== -1 || u.indexOf('admin-ajax.php') !== -1) {
      return mock();
    }
    return orig.apply(this, arguments);
  };
})();
</script>
"""


def rewrite_html(html: str, cache: dict) -> str:
    # Sort by length desc to avoid partial replacements
    pairs = sorted(cache.items(), key=lambda x: len(x[0]), reverse=True)
    for orig, local in pairs:
        if orig.startswith(BASE) or orig.startswith("//crestpep.com"):
            html = html.replace(orig, local)
            # also handle HTML-encoded ampersands in URLs
            enc = orig.replace("&", "&#038;").replace("&", "&amp;")
            if enc != orig:
                html = html.replace(enc, local)

    # Internal page links -> hash anchors on same page where applicable
    html = re.sub(r'href="https://crestpep\.com/"', 'href="/"', html)
    html = re.sub(r'href="https://crestpep\.com/#([^"]*)"', r'href="#\1"', html)

    return html


def main():
    if not SOURCE_HTML.exists():
        print("Downloading source HTML...")
        data = fetch(BASE + "/")
        SOURCE_HTML.write_bytes(data)

    html = SOURCE_HTML.read_text(encoding="utf-8", errors="replace")
    urls = extract_urls(html)

    # Always fetch theme assets explicitly
    explicit = [
        f"{BASE}/wp-content/themes/innopeptide/assets/css/tailwind.min.css",
        f"{BASE}/wp-content/themes/innopeptide/style.css",
        f"{BASE}/wp-content/themes/innopeptide/assets/css/front-page.css",
        f"{BASE}/wp-content/themes/innopeptide/assets/js/global.js",
        f"{BASE}/wp-content/plugins/hostinger-reach/frontend/dist/blocks/subscription.css",
    ]
    urls.update(explicit)

    cache = {}
    print(f"Downloading {len(urls)} assets...")
    for url in sorted(urls):
        if any(
            url.endswith(ext)
            for ext in (
                ".css",
                ".js",
                ".png",
                ".jpg",
                ".jpeg",
                ".webp",
                ".gif",
                ".svg",
                ".ico",
                ".woff",
                ".woff2",
            )
        ) or "/wp-content/" in url:
            download_asset(url, cache)

    html = strip_tracking(html)
    html = rewrite_html(html, cache)

    # Fix innAjax for local demo (form shows success UI without backend)
    html = re.sub(
        r'var innAjax = \{[^}]+\}',
        'var innAjax = {"url":"/api/quote","nonce":"local","formSettings":[]}',
        html,
        count=1,
    )

    # Inject local API stub before </body>
    if LOCAL_API_STUB.strip() not in html:
        html = html.replace("</body>", LOCAL_API_STUB + "\n</body>")

    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"\nDone -> {OUT_HTML}")
    print(f"Assets -> {ASSETS}")


if __name__ == "__main__":
    main()
