"""Append chapter 3 (alternative designs) to Project.docx.

Backs up Project.docx first, then appends RTL Hebrew text (Arial 11, 1.5 spacing)
with the sketches from sketches/*.png. Text uses **bold** markup.
"""
import re
import shutil
import sys
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

from part2_fixes import apply_part2_fixes, normalize_format
from part3_text import CONTENT
from part4_text import CONTENT4, SITE_URL

REPO_URL = "https://github.com/noam1avizmil/israel-elections-dashboard"
TITLE_LINES = [
    ("ויזואליזציה של מידע, סמסטר א׳ תשפ״ז", 14, True),
    ("דו״ח מסכם: דפוסי הצבעה ביישובי ישראל, 2009-2022", 16, True),
    ("", 11, False),
    ("מגישים:", 12, True),
    ("[שם מלא]  |  ת״ז: [מספר]", 12, False),
    ("[שם מלא]  |  ת״ז: [מספר]", 12, False),
    ("[שם מלא]  |  ת״ז: [מספר]", 12, False),
    ("[שם מלא]  |  ת״ז: [מספר]", 12, False),
    ("", 11, False),
    ("תאריך הגשה: [תאריך]", 12, False),
    (f"קישור לוויזואליזציה: {SITE_URL}", 12, False),
    (f"קוד ונתונים: {REPO_URL}", 12, False),
]
AI_APPENDIX = [
    "הנספח ימולא לפני ההגשה. לפי סעיף 1.1 בהנחיות יש לפרט:",
    "1. לאילו חלקים בפרויקט השתמשנו ב-AI.",
    "2. באיזה מודל השתמשנו.",
    "3. הפרומפטים שהוצגו למודל.",
    "4. איך בדקנו את תקינות הפלט, ומה התקבל כמו שהוא, מה שונה ומה נדחה.",
    "5. דיון קצר (עד עמוד): מה הרשים, מה אכזב והמלצות לשימוש ב-AI בקורס.",
]

ROOT = Path(__file__).resolve().parent.parent
DOC = ROOT / "Project.docx"
BACKUP = ROOT / "Project_backup_before_part3.docx"
SK = ROOT / "sketches"
SHOTS = ROOT / "screenshots"

WIDE, NARROW = Cm(14), Cm(6.5)

WIDTHS = {"wide": WIDE, "narrow": NARROW}


def set_rtl(paragraph):
    ppr = paragraph._p.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    ppr.append(bidi)
    paragraph.paragraph_format.line_spacing = 1.5


def add_run(paragraph, text, bold=False, size=11):
    run = paragraph.add_run(text)
    run.bold = bold
    run.font.name = "Arial"
    run.font.size = Pt(size)
    rpr = run._r.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    for attr in ("w:ascii", "w:hAnsi", "w:cs"):
        fonts.set(qn(attr), "Arial")
    rtl = OxmlElement("w:rtl")
    rpr.append(rtl)
    szcs = OxmlElement("w:szCs")
    szcs.set(qn("w:val"), str(size * 2))
    rpr.append(szcs)
    if bold:
        rpr.append(OxmlElement("w:bCs"))
    return run


def add_text(doc, text, size=11, bold_all=False):
    p = doc.add_paragraph()
    set_rtl(p)
    for i, part in enumerate(re.split(r"\*\*", text)):
        if part:
            add_run(p, part, bold=bold_all or i % 2 == 1, size=size)
    return p


MAPPING = ROOT / "data" / "bloc_mapping.csv"
DATA_CSV = ROOT / "data" / "viz_ready_master_v5.csv"
KNESSET_LABEL = {19: "2013", 20: "2015", 21: "אפריל 2019", 22: "ספטמבר 2019", 23: "2020", 24: "2021", 25: "2022"}
BLOC_ORDER = ["ימין", "מרכז", "שמאל", "חרדים", "ערביות", "אחר"]


def add_bloc_appendix(doc):
    """Appendix A: the documented list->bloc mapping, generated from data/bloc_mapping.csv (SSoT)."""
    import csv

    with open(MAPPING, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    rows.sort(key=lambda r: (int(r["knesset"]), BLOC_ORDER.index(r["bloc"]), r["party_name_he"]))

    doc.add_page_break()
    add_text(doc, "נספח א: סיווג הרשימות לגושים", size=12, bold_all=True)
    add_text(doc, "הטבלה נבנתה בעיבוד המקדים והיא סיווג פרשני שלנו, לא סיווג רשמי. "
                  "כל רשימה שלא מופיעה כאן נכללת בגוש ״אחר״.")
    headers = ["מערכת בחירות", "סימול", "שם הרשימה", "גוש"]
    table = doc.add_table(rows=1, cols=len(headers))
    tbl_pr = table._tbl.tblPr
    tbl_pr.append(OxmlElement("w:bidiVisual"))  # right-to-left column order
    borders = OxmlElement("w:tblBorders")  # doc has no "Table Grid" style (Google Docs export)
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        b = OxmlElement(f"w:{side}")
        for attr, val in (("w:val", "single"), ("w:sz", "4"), ("w:space", "0"), ("w:color", "000000")):
            b.set(qn(attr), val)
        borders.append(b)
    tbl_pr.append(borders)
    for cell, text in zip(table.rows[0].cells, headers):
        cell.paragraphs[0]._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
        add_run(cell.paragraphs[0], text, bold=True)
    for r in rows:
        cells = table.add_row().cells
        values = [KNESSET_LABEL[int(r["knesset"])], r["list_symbol"], r["party_name_he"], r["bloc"]]
        for cell, text in zip(cells, values):
            cell.paragraphs[0]._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
            add_run(cell.paragraphs[0], text)


def main():
    # Always build from the untouched original (Part 1-2 as the team wrote them).
    # NOTE: manual edits made directly in Project.docx are overwritten by a rebuild.
    if not BACKUP.exists():
        shutil.copy2(DOC, BACKUP)
    doc = Document(BACKUP)
    apply_part2_fixes(doc, DATA_CSV)
    add_title_page(doc)

    for chapter in (CONTENT, CONTENT4):
        doc.add_page_break()
        add_chapter(doc, chapter)
    add_ai_appendix(doc)
    normalize_format(doc)
    try:
        doc.save(DOC)
    except PermissionError:
        sys.exit("Project.docx is open in Word - close it and run again.")

    def words(content):
        return sum(len(t.replace("**", "").split()) for k, t in content if k in ("p", "h1", "h2"))
    print(f"saved. chapter-3 words: {words(CONTENT)}, chapter-4 words: {words(CONTENT4)}")


PAIR_HEIGHT = Cm(6.2)  # both alternatives at the same height, side by side


def add_image_pair(doc, paths):
    """Two sketches in one row; first (alternative A) on the right - Hebrew reading order."""
    table = doc.add_table(rows=1, cols=2)
    table._tbl.tblPr.append(OxmlElement("w:bidiVisual"))
    for cell, path in zip(table.rows[0].cells, paths):
        p = cell.paragraphs[0]
        p.alignment = 1
        p.add_run().add_picture(str(path), height=PAIR_HEIGHT)
    # keep each picture inside its half of the 16 cm text width
    from docx.shared import Cm as _Cm
    for cell in table.rows[0].cells:
        for shape in cell._tc.iter(qn("wp:extent")):
            cx, cy = int(shape.get("cx")), int(shape.get("cy"))
            max_cx = _Cm(7.9)
            if cx > max_cx:
                shape.set("cx", str(max_cx)); shape.set("cy", str(int(cy * max_cx / cx)))
        for ext in cell._tc.iter(qn("a:ext")):
            cx, cy = int(ext.get("cx")), int(ext.get("cy"))
            if cx > _Cm(7.9):
                ext.set("cx", str(_Cm(7.9))); ext.set("cy", str(int(cy * _Cm(7.9) / cx)))


def add_title_page(doc):
    """Brief section 3, item 0: course, topic, members + IDs, date, link. Inserted before Part 1."""
    from docx.enum.text import WD_BREAK
    first = doc.paragraphs[0]
    for text, size, bold in TITLE_LINES:
        p = first.insert_paragraph_before()
        set_rtl(p)
        p.alignment = 1
        if text:
            add_run(p, text, bold=bold, size=size)
    first.insert_paragraph_before().add_run().add_break(WD_BREAK.PAGE)


def add_ai_appendix(doc):
    doc.add_page_break()
    add_text(doc, "נספח: שימוש ב-AI", size=12, bold_all=True)
    for line in AI_APPENDIX:
        add_text(doc, line)


def add_chapter(doc, content):
    for kind, payload in content:
        if kind == "h1":
            add_text(doc, payload, size=12, bold_all=True)
        elif kind == "h2":
            add_text(doc, payload, size=11, bold_all=True)
        elif kind == "p":
            add_text(doc, payload)
        elif kind == "img":
            name, width = payload
            path = SHOTS / name[5:] if name.startswith("shot:") else SK / name
            p = doc.add_paragraph()
            p.alignment = 1
            p.add_run().add_picture(str(path), width=WIDTHS[width])
        elif kind == "imgpair":
            add_image_pair(doc, [SK / f for f in payload])
        elif kind == "cap":
            p = add_text(doc, payload, size=11)
            p.alignment = 1


if __name__ == "__main__":
    main()
