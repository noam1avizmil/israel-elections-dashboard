"""Checklist docx for the team's Google Doc: only the items still open (from the 3.12 review)."""
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt

OUT = Path(__file__).resolve().parent.parent / "Fix_List.docx"

SITE = "https://noam1avizmil.github.io/israel-elections-dashboard/"
REPO = "https://github.com/noam1avizmil/israel-elections-dashboard"

# (#, where, current text / what to find, what to change it to)
ROWS = [
    ("1", "עמוד 1, השורות הראשונות במסמך",
     "שימוש ב- AI\n(למלא בסוף)",
     "למחוק את שתי השורות האלה."),
    ("2", "ראש המסמך, לפני כל הטקסט",
     "(אין עמוד שער)",
     "להוסיף את 12 השורות הבאות, ואחריהן מעבר עמוד (Ctrl+Enter):\n"
     "ויזואליזציה של מידע, סמסטר א׳ תשפ״ז\n"
     "דו״ח מסכם: דפוסי הצבעה ביישובי ישראל, 2009-2022\n\n"
     "מגישים:\n"
     "[שם מלא]  |  ת״ז: [מספר]\n[שם מלא]  |  ת״ז: [מספר]\n[שם מלא]  |  ת״ז: [מספר]\n[שם מלא]  |  ת״ז: [מספר]\n\n"
     "תאריך הגשה: [תאריך]\n"
     f"קישור לוויזואליזציה: {SITE}\n"
     f"קוד ונתונים: {REPO}"),
    ("3", "כותרת לפני ״השאלה המרכזית״", "מבוא:", "1. מבוא"),
    ("4", "כותרת לפני ״א. מבנה הנתונים, הרשומות והמפתחות״", "תיאור נתונים:",
     "2. נתונים ומטלות\n(ובשורה חדשה מתחתיה, מודגש:)\n2.1 נתונים"),
    ("5", "כותרת לפני טבלת המטלות", "מטלות:", "2.2 מטלות"),
    ("6", "כותרת פרק 3", "3. רעיונות ועיצובים חלופיים:", "3. רעיונות ועיצובים חלופיים   (בלי נקודתיים)"),
    ("7", "כותרת פרק 4", "4. מימוש:", "4. מימוש   (בלי נקודתיים)"),
    ("8", "סוף המסמך (עמודים 20-27)",
     "סדר נוכחי: פרק 3 ← נספח א ← פרק 4",
     "לסמן מ״4. מימוש״ עד סוף המסמך, לגזור (Ctrl+X), ולהדביק (Ctrl+V) בשורה שלפני ״נספח א: סיווג הרשימות לגושים״.\n"
     "סדר נכון: פרק 3 ← פרק 4 ← נספח א."),
    ("9", "אחרי נספח א, בסוף המסמך",
     "(אין נספח AI)",
     "מעבר עמוד (Ctrl+Enter), ואז:\n"
     "נספח ב: שימוש ב-AI\n"
     "הנספח ימולא לפני ההגשה. לפי סעיף 1.1 בהנחיות יש לפרט:\n"
     "1. לאילו חלקים בפרויקט השתמשנו ב-AI.\n"
     "2. באיזה מודל השתמשנו.\n"
     "3. הפרומפטים שהוצגו למודל.\n"
     "4. איך בדקנו את תקינות הפלט, ומה התקבל כמו שהוא, מה שונה ומה נדחה.\n"
     "5. דיון קצר (עד עמוד): מה הרשים, מה אכזב והמלצות לשימוש ב-AI בקורס."),
    ("10", "כל המסמך", "רווח בין שורות", "Ctrl+A ← Format ← Line & paragraph spacing ← Custom ← 1.5"),
    ("11", "כל המסמך", "שוליים", "File ← Page setup ← כל השוליים 2.54 ס״מ"),
    ("12", "בסוף", "", "File ← Download ← PDF, ולשלוח לבדיקה."),
]


def rtl(p):
    p._p.get_or_add_pPr().append(OxmlElement("w:bidi"))


def run(p, text, bold=False, size=11):
    r = p.add_run(text)
    r.bold = bold
    r.font.name = "Arial"
    r.font.size = Pt(size)
    rpr = r._r.get_or_add_rPr()
    rpr.find(qn("w:rFonts")).set(qn("w:cs"), "Arial")
    rpr.append(OxmlElement("w:rtl"))
    sz = OxmlElement("w:szCs")
    sz.set(qn("w:val"), str(size * 2))
    rpr.append(sz)
    if bold:
        rpr.append(OxmlElement("w:bCs"))


def cell_text(cell, text, bold=False):
    lines = text.split("\n")
    p = cell.paragraphs[0]
    for i, line in enumerate(lines):
        if i:
            p = cell.add_paragraph()
        rtl(p)
        run(p, line, bold=bold, size=10)


def main():
    doc = Document()
    for title, size in (("רשימת תיקונים למסמך ב-Google Docs", 14),
                        ("סעיפים 1, 2 (שאלה מרכזית ומשפט 2009) והגופן כבר בוצעו. נשארו רק אלה:", 11)):
        p = doc.add_paragraph()
        rtl(p)
        run(p, title, bold=size > 11, size=size)
    table = doc.add_table(rows=1, cols=5)
    table.style = "Table Grid"
    table._tbl.tblPr.append(OxmlElement("w:bidiVisual"))
    for c, h in zip(table.rows[0].cells, ["#", "איפה", "מה כתוב עכשיו", "להחליף ל / מה לעשות", "בוצע"]):
        cell_text(c, h, bold=True)
    for row in ROWS:
        cells = table.add_row().cells
        for c, t in zip(cells, (*row, "☐")):
            cell_text(c, t)
    from docx.shared import Cm
    table.autofit = False
    widths = [Cm(0.9), Cm(3.2), Cm(3.6), Cm(8.0), Cm(1.1)]  # wide column for the replacement text
    for col, w in zip(table.columns, widths):
        col.width = w  # tblGrid/gridCol: what LibreOffice and Google Docs read
    for r in table.rows:
        for c, w in zip(r.cells, widths):
            c.width = w
    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
