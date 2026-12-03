"""Serve docs/ locally, open the dashboard in real Chrome, fail on console errors, save screenshots.

Usage: python site_build/screenshots.py            -> screenshots/*.png (report chapter 4c)
Each view is a URL state, so every screenshot is reproducible.
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
OUT = ROOT / "screenshots"
PORT = 8765

# (file name, url query, element to capture or None for full page, optional action)
VIEWS = [
    ("00_full_default", "", None, None),
    ("01_map_dot", "?e=25&sel=4000,6100,2710&bloc=0", "#sec-map", None),
    ("02_map_haredi", "?e=25&sel=4000,6100,2710&bloc=3", "#sec-map", None),
    ("03_drill_lists", "?e=25&sel=4000,6100,2710&bloc=0&drill=0", "#sec-map", None),
    ("04_turnout", "?e=25&sel=4000,6100,2710", "#sec-turnout", None),
    ("05_blocs", "?e=25&sel=4000,6100,2710", "#sec-blocs", "hover_bloc"),
    ("06_invalid", "?e=25&sel=4000,6100,2710", "#sec-invalid", None),
    ("07_scatter_income", "?e=25&sel=4000,6100,2710&x=inc&y=t&se=24", "#sec-scatter", None),
    ("08_scatter_cluster", "?e=25&sel=4000,6100,2710&x=c&y=t&se=25", "#sec-scatter", None),
    ("09_brush_link", "?e=25&sel=4000,6100,2710&x=inc&y=t&se=24&bloc=0", "#sec-scatter", "brush"),
    ("10_tooltip_map", "?e=25&sel=4000,6100,2710&bloc=0", "#sec-map", "hover_map"),
    ("11_year_2009", "?e=18&sel=4000,6100,2710", None, None),
    ("12_mobile", "?e=25&sel=4000,6100,2710", None, "mobile"),
]


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DOCS))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    OUT.mkdir(exist_ok=True)
    httpd = serve()
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        for name, query, selector, action in VIEWS:
            vp = {"width": 390, "height": 844} if action == "mobile" else {"width": 1280, "height": 900}
            page = browser.new_page(viewport=vp, device_scale_factor=2 if action != "mobile" else 2)
            page.on("console", lambda m, n=name: errors.append(f"{n}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e, n=name: errors.append(f"{n}: {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/index.html{query}")
            page.wait_for_selector("body[data-ready='1']", timeout=20000)
            # sticky control bar would cover element screenshots; static only for capture
            page.add_style_tag(content=".controls{position:static !important}")
            page.wait_for_timeout(300)
            if action == "hover_map":
                page.locator("#map circle").nth(-40).hover(force=True)
            elif action == "hover_bloc":
                page.locator("#blocs .pt").nth(3).hover(force=True)
            elif action == "brush":
                page.locator("#scatter svg").scroll_into_view_if_needed()
                page.mouse.wheel(0, 250)
                page.wait_for_timeout(200)
                box = page.locator("#scatter svg").bounding_box()
                page.mouse.move(box["x"] + box["width"] * 0.55, box["y"] + box["height"] * 0.1)
                page.mouse.down()
                page.mouse.move(box["x"] + box["width"] * 0.97, box["y"] + box["height"] * 0.4, steps=8)
                page.mouse.up()
                page.wait_for_timeout(300)
            if action == "brush":  # linking: capture the map after brushing the scatter
                page.locator("#sec-map").screenshot(path=str(OUT / "09b_brush_map.png"))
            target = page.locator(selector) if selector else page
            kwargs = {} if selector else {"full_page": True}
            target.screenshot(path=str(OUT / f"{name}.png"), **kwargs)
            page.close()
        browser.close()
    httpd.shutdown()
    print(f"screenshots: {len(VIEWS)} -> {OUT}")
    if errors:
        print("CONSOLE ERRORS:")
        print("\n".join(errors))
        sys.exit(1)
    print("no console errors")


if __name__ == "__main__":
    main()
