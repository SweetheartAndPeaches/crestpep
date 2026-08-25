#!/usr/bin/env python3
"""Mirror crestpep.com pages with local assets for a multi-page static clone."""

from __future__ import annotations

import os
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
PAGES_DIR = ROOT / "_source_pages"
BASE = "https://crestpep.com"
BASE_HOST = "crestpep.com"

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

SEED_PATHS = [
    "/",
    "/products/",
    "/about/",
    "/contact/",
    "/coa-library/",
    "/blog/",
    "/verify/",
    "/legal/",
    "/calculator/",
]

# Only crawl these URL path prefixes as HTML pages
PAGE_PREFIXES = (
    "/",
    "/products/",
    "/product/",
    "/about/",
    "/contact/",
    "/coa-library/",
    "/blog/",
    "/verify/",
    "/legal/",
    "/calculator/",
    "/beyond-",
    "/regulatory-",
    "/the-",
)

ASSET_EXTS = (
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
    ".ttf",
    ".otf",
    ".pdf",
)

SKIP_PATH_PREFIXES = (
    "/wp-admin",
    "/wp-json",
    "/wp-content",
    "/wp-includes",
    "/feed",
    "/comments",
    "/xmlrpc",
    "/cdn-cgi",
)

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


def fetch(url: str) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,*/*"},
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        return resp.read()


def absolutize(url: str, page_url: str = BASE + "/") -> str | None:
    """Turn any href/src into an absolute https URL, or None if external/junk."""
    url = (url or "").strip()
    if not url or url.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
        return None
    url = url.split("#")[0].split("?")[0]
    if not url:
        return None

    if url.startswith("//"):
        url = "https:" + url
    elif url.startswith("/"):
        url = BASE + url
    elif url.startswith("http://") or url.startswith("https://"):
        pass
    else:
        url = urllib.parse.urljoin(page_url, url)

    parsed = urllib.parse.urlparse(url)
    host = (parsed.netloc or "").lower().replace("www.", "")
    if host != BASE_HOST:
        return None
    # collapse accidental double host: https://crestpep.com//crestpep.com/...
    path = parsed.path or "/"
    if path.startswith("//crestpep.com/") or path.startswith("/crestpep.com/"):
        path = path.split("crestpep.com", 1)[-1]
        if not path.startswith("/"):
            path = "/" + path
    return f"https://{BASE_HOST}{path}"


def is_skip_path(path: str) -> bool:
    return any(path.startswith(p) for p in SKIP_PATH_PREFIXES)


def is_html_page_path(path: str) -> bool:
    if is_skip_path(path):
        return False
    name = Path(path.rstrip("/")).name
    if "." in name and not name.endswith(".html"):
        return False
    if path == "/":
        return True
    # product/blog detail + seed sections
    if path.startswith("/product/") or path.startswith("/products/"):
        return True
    if path.startswith(
        ("/about", "/contact", "/coa-library", "/blog", "/verify", "/legal", "/calculator")
    ):
        return True
    # blog posts are often at root slug
    if path.count("/") == 1 or (path.count("/") == 2 and path.endswith("/")):
        # root-level slug like /beyond-skin-remodeling/
        slug = path.strip("/")
        if slug and not slug.startswith("wp-"):
            return True
    return False


def normalize_page_url(url: str, page_url: str = BASE + "/") -> str | None:
    abs_url = absolutize(url, page_url)
    if not abs_url:
        return None
    path = urllib.parse.urlparse(abs_url).path or "/"
    if not is_html_page_path(path):
        return None
    if not path.endswith("/") and "." not in Path(path).name:
        path += "/"
    return f"https://{BASE_HOST}{path}"


def page_local_path(url: str) -> Path:
    path = urllib.parse.urlparse(url).path or "/"
    if path in ("/", ""):
        return ROOT / "index.html"
    if path.endswith("/"):
        return ROOT / path.strip("/") / "index.html"
    return ROOT / path.lstrip("/")


def asset_local_path(url: str) -> Path:
    path = urllib.parse.urlparse(url).path.lstrip("/")
    return ASSETS / path


def rel_href(from_file: Path, to_file: Path) -> str:
    return Path(os.path.relpath(to_file, from_file.parent)).as_posix()


def is_asset_url(url: str) -> bool:
    path = urllib.parse.urlparse(url).path.lower()
    if "/wp-content/" in path or "/wp-includes/" in path:
        return True
    return any(path.endswith(ext) for ext in ASSET_EXTS)


def download_asset(url: str, cache: dict) -> str:
    if url in cache:
        return cache[url]
    abs_url = absolutize(url) or url
    if not abs_url.startswith(BASE):
        cache[url] = url
        return url

    local = asset_local_path(abs_url)
    local.parent.mkdir(parents=True, exist_ok=True)
    if not local.exists():
        try:
            data = fetch(abs_url)
            local.write_bytes(data)
            print(f"  asset OK {abs_url}")
        except Exception as e:
            print(f"  asset FAIL {abs_url}: {e}")
            cache[url] = abs_url
            cache[abs_url] = abs_url
            return abs_url

    rel = local.relative_to(ROOT).as_posix()
    cache[url] = rel
    cache[abs_url] = rel
    # also cache with query-stripped variants commonly seen in HTML
    return rel


def extract_raw_refs(html: str) -> list[str]:
    refs: list[str] = []
    patterns = [
        r'''href=["']([^"']+)["']''',
        r'''src=["']([^"']+)["']''',
        r'''action=["']([^"']+)["']''',
        r'''content=["'](https?://crestpep\.com[^"']+)["']''',
    ]
    for pat in patterns:
        refs.extend(re.findall(pat, html, flags=re.IGNORECASE))

    for m in re.findall(r'''srcset=["']([^"']+)["']''', html, flags=re.IGNORECASE):
        for part in m.split(","):
            u = part.strip().split(" ")[0]
            if u:
                refs.append(u)
    return refs


def strip_tracking(html: str) -> str:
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


def rewrite_page(html: str, out_file: Path, asset_cache: dict, page_map: dict[str, Path]) -> str:
    html = strip_tracking(html)

    # Replace absolute asset URLs (longest first)
    for orig, root_rel in sorted(asset_cache.items(), key=lambda x: len(x[0]), reverse=True):
        if not isinstance(root_rel, str) or root_rel.startswith("http"):
            continue
        if not (orig.startswith("http") or orig.startswith("//") or orig.startswith("/wp-")):
            continue
        target = ROOT / root_rel
        if not target.exists():
            continue
        local_rel = rel_href(out_file, target)
        html = html.replace(orig, local_rel)
        if "&" in orig:
            html = html.replace(orig.replace("&", "&#038;"), local_rel)

    # Rewrite page links
    for abs_url, local_path in sorted(page_map.items(), key=lambda x: len(x[0]), reverse=True):
        local_rel = rel_href(out_file, local_path)
        path = urllib.parse.urlparse(abs_url).path or "/"
        variants = {
            abs_url,
            abs_url.rstrip("/"),
            abs_url if abs_url.endswith("/") else abs_url + "/",
            path,
            path.rstrip("/") or "/",
        }
        if path != "/" and not path.endswith("/"):
            variants.add(path + "/")
        for v in variants:
            if not v:
                continue
            html = html.replace(f'href="{v}"', f'href="{local_rel}"')
            html = html.replace(f"href='{v}'", f"href='{local_rel}'")
            html = html.replace(f'action="{v}"', f'action="{local_rel}"')

    html = re.sub(
        r"var innAjax = \{[^}]+\}",
        'var innAjax = {"url":"/api/quote","nonce":"local","formSettings":[]}',
        html,
        count=1,
    )

    if LOCAL_API_STUB.strip() not in html:
        html = html.replace("</body>", LOCAL_API_STUB + "\n</body>")

    # leftover root-relative wp-content
    depth = len(out_file.relative_to(ROOT).parts) - 1
    prefix = "../" * depth
    html = re.sub(
        r'((?:src|href)=["\'])(/wp-content/[^"\']+)(["\'])',
        lambda m: f"{m.group(1)}{prefix}assets{m.group(2)}{m.group(3)}",
        html,
    )

    return html


def crawl_pages() -> dict[str, str]:
    PAGES_DIR.mkdir(parents=True, exist_ok=True)
    queue = [BASE + p for p in SEED_PATHS]
    seen: set[str] = set()
    pages: dict[str, str] = {}

    while queue:
        raw_url = queue.pop(0)
        n = normalize_page_url(raw_url)
        if not n or n in seen:
            continue
        seen.add(n)
        print(f"FETCH {n}")
        try:
            html = fetch(n).decode("utf-8", errors="replace")
        except urllib.error.HTTPError as e:
            print(f"  skip HTTP {e.code}")
            continue
        except Exception as e:
            print(f"  skip {e}")
            continue

        pages[n] = html
        slug = urllib.parse.urlparse(n).path.strip("/").replace("/", "_") or "home"
        (PAGES_DIR / f"{slug}.html").write_text(html, encoding="utf-8")

        for ref in extract_raw_refs(html):
            link = normalize_page_url(ref, n)
            if link and link not in seen:
                queue.append(link)

    return pages


def main() -> None:
    print("=== Crawling pages ===")
    pages = crawl_pages()
    print(f"\nCollected {len(pages)} pages")

    page_map = {url: page_local_path(url) for url in pages}

    asset_urls: set[str] = set()
    explicit = [
        f"{BASE}/wp-content/themes/innopeptide/assets/css/tailwind.min.css",
        f"{BASE}/wp-content/themes/innopeptide/style.css",
        f"{BASE}/wp-content/themes/innopeptide/assets/css/front-page.css",
        f"{BASE}/wp-content/themes/innopeptide/assets/js/global.js",
        f"{BASE}/wp-content/plugins/hostinger-reach/frontend/dist/blocks/subscription.css",
    ]
    asset_urls.update(explicit)

    # Discover page-specific CSS from link tags
    for page_url, html in pages.items():
        for ref in extract_raw_refs(html):
            abs_url = absolutize(ref, page_url)
            if abs_url and is_asset_url(abs_url):
                asset_urls.add(abs_url)

    print(f"\n=== Downloading {len(asset_urls)} assets ===")
    asset_cache: dict[str, str] = {}
    for url in sorted(asset_urls):
        download_asset(url, asset_cache)

    # CSS url() second pass
    extra: set[str] = set()
    for css in ASSETS.rglob("*.css"):
        try:
            text = css.read_text(encoding="utf-8", errors="replace")
        except Exception:
            continue
        for m in re.findall(r"url\(\s*['\"]?([^)'\"]+)['\"]?\s*\)", text):
            u = m.strip()
            if u.startswith("data:"):
                continue
            abs_url = absolutize(u)
            if abs_url and is_asset_url(abs_url):
                extra.add(abs_url)
    if extra:
        print(f"\n=== Extra CSS assets {len(extra)} ===")
        for url in sorted(extra):
            download_asset(url, asset_cache)

    print("\n=== Writing local pages ===")
    for url, html in pages.items():
        out = page_map[url]
        out.parent.mkdir(parents=True, exist_ok=True)
        rewritten = rewrite_page(html, out, asset_cache, page_map)
        out.write_text(rewritten, encoding="utf-8")
        print(f"  wrote {out.relative_to(ROOT)}")

    print(f"\nDone. {len(pages)} pages, assets cached: {len(asset_cache)}")


if __name__ == "__main__":
    main()
