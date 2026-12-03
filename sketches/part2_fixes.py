"""Consistency fixes to Part 2 + report-wide formatting (Arial 11, line spacing 1.5).

Applied by write_part3.py on top of the original Project docx, so the build stays reproducible.
"""
import copy

from docx.oxml.ns import qn
from docx.shared import Pt

BODY_PT = 11
LINE_SPACING = 1.5

# (exact old substring, new substring) inside body paragraphs
PARAGRAPH_REPLACEMENTS = [
    ("לאורך מערכות הבחירות בשנים 2003–2022?", "לאורך מערכות הבחירות בשנים 2009–2022?"),
    ("הטבלאות המעובדות הקיימות מכסות את 2013-2022.",
     "הטבלאות המעובדות הקיימות מכסות את 2013-2022. בדשבורד נכללות בסופו של דבר מערכות 2009-2022: "
     "ב-2003 וב-2006 אי אפשר לחשב שיעור הצבעה, ובקובץ 2006 חסר גם קוד יישוב."),
    ("ברמת גוש (ימין, שמאל, חרדים, ערביות), ולא ברמת רשימה בודדת",
     "ברמת גוש (ימין, מרכז, שמאל, חרדים, ערביות ואחר), ולא ברמת רשימה בודדת"),
    ("נקבע גוש — ימין, שמאל, חרדים או ערביות — לפי טבלת התאמה מתועדת מטעמנו.",
     "נקבע גוש: ימין, מרכז, שמאל, חרדים, ערביות או אחר, לפי טבלת התאמה מתועדת מטעמנו. "
     "״מרכז״ נוסף לרשימות כמו יש עתיד, כחול לבן והמחנה הממלכתי, ו״אחר״ לרשימות שלא שויכו לאף גוש."),
    ("והוא מאפשר להשוות מגמות בין מערכות שבהן הרשימות עצמן השתנו.",
     "והוא מאפשר להשוות מגמות בין מערכות שבהן הרשימות עצמן השתנו. הטבלה המלאה נמצאת בקובץ data/bloc_mapping.csv במאגר הקוד של הפרויקט. "
     "רשימות שלא סווגו נכללות ב״אחר״, וחלקן מהקולות הכשרים הוא {OTHER_SHARES}. "
     "חשוב לזכור שגוש אינו הרכב קבוע של מפלגות: המחנה הציוני (2015) מסווג שמאל וכחול לבן (2019) מסווג מרכז, "
     "ולכן חלק משינוי במגמת גוש יכול לנבוע מהסיווג עצמו ולא משינוי בהצבעה."),
]

# (old substring, new substring) inside table cells
TABLE_REPLACEMENTS = [
    ("(ימין, שמאל, חרדים, ערביות)", "(ימין, מרכז, שמאל, חרדים, ערביות, אחר)"),
]

# new paragraph inserted right after the paragraph that contains ANCHOR
CLUSTER_ANCHOR = "המספרים 255 ו-403 מתארים את הטבלאות לפני החיבור"
CLUSTER_TEXT = (
    "בנוסף השתמשנו בשכבת האשכול החברתי-כלכלי של הלמ״ס ברמת יישוב (1,195 רשומות, 2021). "
    "בשכבה זו לכל יישוב יש אשכול משלו, גם ביישובים שבמועצות אזוריות, ולכן האשכול זמין ל-1,180 יישובים בבחירות 2022. "
    "ההכנסה ושיעור בעלי התואר קיימים רק ברמת רשות, ולכן הם זמינים ל-201 יישובים בלבד."
)


def _replace_in_paragraph(paragraph, old, new):
    if old not in paragraph.text:
        return False
    text = paragraph.text.replace(old, new)
    runs = paragraph.runs
    runs[0].text = text
    for run in runs[1:]:
        run._r.getparent().remove(run._r)
    return True


def _iter_table_paragraphs(doc):
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                yield from cell.paragraphs


ELECTION_NAMES = {19: "2013", 20: "2015", 21: "אפריל 2019", 22: "ספטמבר 2019", 23: "2020", 24: "2021", 25: "2022"}


def other_shares_text(data_csv):
    """'Other' bloc share of valid votes per election, computed from the data (no hand-typed numbers)."""
    import pandas as pd

    d = pd.read_csv(data_csv)
    d = d[d.record_type == "locality"]
    g = d.groupby("knesset")[["bloc_אחר_votes", "valid"]].sum()
    pct = (100 * g["bloc_אחר_votes"] / g["valid"]).round(1)
    # Hebrew: "ב-2013" for digits, "באפריל 2019" for words
    parts = [f"{pct[k]:.1f}% {'ב-' if name[0].isdigit() else 'ב'}{name}" for k, name in ELECTION_NAMES.items()]
    return ", ".join(parts[:-1]) + " ו-" + parts[-1]


# Report structure required by the brief (section 3): numbered chapters, AI note moved to an appendix.
DELETE_PARAGRAPHS = ["שימוש ב- AI", "(למלא בסוף)"]
HEADING_RENAMES = [("מבוא:", "1. מבוא"), ("תיאור נתונים:", "2. נתונים ומטלות"), ("מטלות:", "2.2 מטלות")]
INSERT_AFTER_HEADING = ("2. נתונים ומטלות", "2.1 נתונים")


def restructure(doc):
    paragraphs = list(doc.paragraphs)
    for text in DELETE_PARAGRAPHS:
        p = next(p for p in paragraphs if p.text.strip() == text)
        p._p.getparent().remove(p._p)
    # drop leading empty paragraphs left at the top
    while not doc.paragraphs[0].text.strip():
        doc.paragraphs[0]._p.getparent().remove(doc.paragraphs[0]._p)
    for old, new in HEADING_RENAMES:
        p = next(p for p in doc.paragraphs if p.text.strip() == old)
        _replace_in_paragraph(p, p.text, new)
    anchor_text, new_text = INSERT_AFTER_HEADING
    anchor = next(p for p in doc.paragraphs if p.text.strip() == anchor_text)
    new_p = copy.deepcopy(anchor._p)
    anchor._p.addnext(new_p)
    from docx.text.paragraph import Paragraph
    _replace_in_paragraph(Paragraph(new_p, anchor._parent), anchor_text, new_text)


# Table 1: the 2009 locality totals used by the dashboard (bot review, 3.12)
TABLE1_NEW_ROW_AFTER = "קלפיות 2009"
TABLE1_NEW_ROW = ["סיכומי 2009 ברמת יישוב (צבירה של הקלפיות)", "יישוב במערכת בחירות",
                  "מערכת הבחירות + קוד יישוב", "1,156"]
LIST_ITEM_PUNCT = ("כמה קולות קיבלה כל רשימה באותו יישוב ובאותן בחירות, ",
                   "כמה קולות קיבלה כל רשימה באותו יישוב ובאותן בחירות.")


def add_table1_row(doc):
    table = doc.tables[0]
    anchor = next(r for r in table.rows if r.cells[0].text.strip() == TABLE1_NEW_ROW_AFTER)
    new_tr = copy.deepcopy(anchor._tr)
    anchor._tr.addnext(new_tr)
    from docx.table import _Row
    row = _Row(new_tr, table)
    for cell, text in zip(row.cells, TABLE1_NEW_ROW):
        _replace_in_paragraph(cell.paragraphs[0], cell.paragraphs[0].text, text)


def apply_part2_fixes(doc, data_csv):
    restructure(doc)
    add_table1_row(doc)
    old, new = LIST_ITEM_PUNCT
    if not any(_replace_in_paragraph(p, old, new) for p in doc.paragraphs):
        raise ValueError("list item not found")
    shares = other_shares_text(data_csv)
    for old, new in PARAGRAPH_REPLACEMENTS:
        new = new.replace("{OTHER_SHARES}", shares)
        if not any(_replace_in_paragraph(p, old, new) for p in doc.paragraphs):
            raise ValueError(f"Part 2 text not found: {old[:40]}")
    for old, new in TABLE_REPLACEMENTS:
        if not any(_replace_in_paragraph(p, old, new) for p in _iter_table_paragraphs(doc)):
            raise ValueError(f"Part 2 table text not found: {old[:40]}")

    anchor = next(p for p in doc.paragraphs if CLUSTER_ANCHOR in p.text)
    new_p = copy.deepcopy(anchor._p)
    anchor._p.addnext(new_p)
    from docx.text.paragraph import Paragraph
    para = Paragraph(new_p, anchor._parent)
    para.runs[0].text = CLUSTER_TEXT
    for run in para.runs[1:]:
        run._r.getparent().remove(run._r)


def remove_blank_paragraphs(doc):
    """Empty spacer lines (no text, no image, no page break) - layout only, content untouched."""
    removed = 0
    for p in list(doc.paragraphs):
        el = p._p
        if p.text.strip() or el.findall(".//" + qn("w:drawing")) or el.findall(".//" + qn("w:br")):
            continue
        if el.findall(".//" + qn("w:sectPr")):
            continue  # paragraph carrying section settings (margins) must stay
        el.getparent().remove(el)
        removed += 1
    return removed


def normalize_format(doc):
    """Course rule: Arial 11, line spacing 1.5. Headings bigger than 11 are kept."""
    remove_blank_paragraphs(doc)
    spacing = doc.styles.element.find(qn("w:docDefaults")).find(".//" + qn("w:spacing"))
    spacing.set(qn("w:line"), "360")
    for p in list(doc.paragraphs) + list(_iter_table_paragraphs(doc)):
        if p.text.strip():
            p.paragraph_format.line_spacing = LINE_SPACING
        for run in p.runs:
            if run.font.size is not None and run.font.size.pt < BODY_PT:
                run.font.size = Pt(BODY_PT)
                szcs = run._r.get_or_add_rPr().find(qn("w:szCs"))
                if szcs is not None:
                    szcs.set(qn("w:val"), str(BODY_PT * 2))
