"""Checks for the lecturer's 16.12 requirements, run against a URL (local or live) in real Chrome.

1 rows limited to their frame | 2 consistent defaults | 3 single-choice = radio; colour-blind
4 menus: alphabetical, All, manual filter, deselect all | 5 no duplicates | slide: nav, shared filter, intro
Usage: python site_build/lecturer_checks.py <url>
"""
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
results = []


def check(name, ok, detail=""):
    results.append((ok, name, detail))


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.goto(URL)
    pg.wait_for_selector("body[data-ready='1']", timeout=30000)

    # 1. rows limited to a frame
    pg.locator(".filter summary").click()
    fl = pg.evaluate("(() => { const e = document.querySelector('.filter-list'); const s = getComputedStyle(e); return [s.maxHeight, s.overflowY]; })()")
    check("1a filter list has fixed max height + scroll", fl[0] != "none" and fl[1] == "auto", str(fl))
    pg.locator(".filter summary").click()
    check("1b max 3 locality chips", pg.locator("#chips .chip").count() <= 3, str(pg.locator("#chips .chip").count()))
    pg.goto(URL.split("?")[0] + "?e=25&sel=4000,6100,2710&bloc=5&drill=5")
    pg.wait_for_selector("body[data-ready='1']")
    rows = pg.locator("#dot-lists-chart .direct-label").count()
    check("1c bloc list drill-down capped at 12 rows", rows <= 12, f"{rows} rows")

    # 2. consistent defaults
    pg.goto(URL.split("?")[0])
    pg.wait_for_selector("body[data-ready='1']")
    top, se = pg.locator("#election").input_value(), pg.locator("#se").input_value()
    check("2a default election identical in top bar and scatter", top == se, f"top={top} scatter={se}")
    check("2b default cluster filter = all, 'הכל' ticked", pg.locator("#cluster-all").is_checked()
          and pg.locator("#cluster-options input:checked").count() == pg.locator("#cluster-options input").count())
    checked_bloc = pg.locator("#bloc-picker input:checked")
    legend = pg.locator("#map-legend").inner_text()
    check("2c default bloc: exactly one selected and the map legend names it", checked_bloc.count() == 1
          and pg.locator("#bloc-picker label:has(input:checked)").inner_text().strip() in legend, legend[:40])
    pg.select_option("#election", "24")
    check("2d changing top election moves scatter election", pg.locator("#se").input_value() == "24")
    pg.select_option("#election", "21")
    note = pg.locator("#scatter-note").inner_text()
    check("2e when scatter cannot follow, it says so", "נבחרת בנפרד" in note, note[:50])

    # 3. single choice = radio buttons; colour-blind note
    pg.select_option("#election", "25")
    radios = pg.locator("#bloc-picker input[type=radio][name=bloc]")
    radios.nth(3).check()
    check("3a bloc picker = real radio buttons, one checked", radios.count() == 6
          and pg.locator("#bloc-picker input:checked").count() == 1)
    check("3b colour-blind statement on page", "עיוורי צבעים" in pg.locator("footer").inner_text())

    # 4. menus: alphabetical, All, manual filter, deselect all
    opts = pg.eval_on_selector_all("#loc-list option", "o => o.map(x => x.value)")
    check("4a locality list sorted alphabetically (he)", opts == sorted(opts, key=lambda s: s) or
          pg.evaluate("(a) => a.every((v,i) => i === 0 || a[i-1].localeCompare(v, 'he') <= 0)", opts), f"{len(opts)} names")
    pg.locator(".filter summary").click()
    pg.locator("#cluster-none").click()
    check("4b 'נקה הכל' deselects every cluster", pg.locator("#cluster-options input:checked").count() == 0)
    pg.locator("#cluster-options input[value='7']").check()
    check("4c manual selection + 'הכל' shows partial", pg.evaluate("document.getElementById('cluster-all').indeterminate"))
    pg.locator("#cluster-all").check()
    check("4d 'הכל' selects all", pg.locator("#cluster-options input:checked").count() == 11)
    pg.locator(".filter summary").click()
    pg.locator("#reset").click()
    check("4e 'איפוס כל הבחירות' clears localities", pg.locator("#chips .chip").count() == 0)
    pg.fill("#loc-input", "חיפה")
    pg.locator("#loc-input").dispatch_event("change")
    check("4f manual add by typing a name", pg.locator("#chips .chip").count() == 1)

    # 5. no duplicates
    check("5a no duplicate names in locality list", len(opts) == len(set(opts)))
    pg.fill("#loc-input", "חיפה")
    pg.locator("#loc-input").dispatch_event("change")
    check("5b same locality cannot be added twice", pg.locator("#chips .chip").count() == 1)
    for sel in ("#election", "#sx", "#sy", "#se"):
        v = pg.eval_on_selector_all(f"{sel} option", "o => o.map(x => x.textContent)")
        check(f"5c no duplicate options in {sel}", len(v) == len(set(v)))

    # slide: navigation, shared filter, intro/how-to
    check("S1 navigation bar with a link per section", pg.locator(".section-nav a").count() == 5)
    check("S2 intro + how-to present", pg.locator(".lead").count() == 1 and pg.locator(".howto li").count() >= 3)
    check("S3 shared filter states which charts it affects", "המפה" in (pg.locator(".filter-panel .note").text_content() or ""))
    check("console errors", not errors, "; ".join(errors[:3]))
    b.close()

fails = [r for r in results if not r[0]]
for ok, name, detail in results:
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))
print(f"\n{len(results) - len(fails)}/{len(results)} passed")
sys.exit(1 if fails else 0)
