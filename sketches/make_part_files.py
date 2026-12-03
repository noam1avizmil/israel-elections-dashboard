"""Split the full report (Project.docx) into per-part files, content unchanged.

Part2.docx = title page + 1. מבוא + 2. נתונים ומטלות
Part3.docx = title page + 3. רעיונות ועיצובים חלופיים
Formatting is inherited from the full report (Arial 11, line spacing 1.5, 2.54 cm margins).
Run after write_part3.py.
"""
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent.parent
FULL = ROOT / "Project.docx"
TITLE_PREFIX = "דו״ח מסכם:"
TOPIC = "דפוסי הצבעה ביישובי ישראל, 2009-2022"

CH1, CH3, CH4 = "1. מבוא", "3. רעיונות ועיצובים חלופיים", "4. מימוש"
APP_B = "נספח:"


def _children(doc):
    return [c for c in doc.element.body.iterchildren() if c.tag != qn("w:sectPr")]


def _text(el):
    return "".join(t.text or "" for t in el.iter(qn("w:t"))).strip()


def _index(children, prefix):
    return next(i for i, c in enumerate(children) if _text(c).startswith(prefix))


def _remove(children, start, end):
    for el in children[start:end]:
        el.getparent().remove(el)


def _set_title(doc, new_title):
    p = next(p for p in doc.paragraphs if p.text.startswith(TITLE_PREFIX))
    p.runs[0].text = new_title
    for r in p.runs[1:]:
        r._r.getparent().remove(r._r)


def make_part2():
    doc = Document(FULL)
    ch = _children(doc)
    i3 = _index(ch, CH3)
    _remove(ch, i3 - 1, len(ch))  # from the page break before chapter 3 to the end
    _set_title(doc, f"חלק 2, ניתוח נתונים ומטלות: {TOPIC}")
    doc.save(ROOT / "Part2.docx")


def make_part3():
    doc = Document(FULL)
    ch = _children(doc)
    i1, i3, i4 = _index(ch, CH1), _index(ch, CH3), _index(ch, CH4)
    _remove(ch, i4 - 1, len(ch))       # chapter 4 + appendices
    _remove(ch, i1, i3)                # chapters 1-2 (title page and its page break stay)
    _set_title(doc, f"חלק 3, עיצובים חלופיים: {TOPIC}")
    doc.save(ROOT / "Part3.docx")


def make_part4(figure_offset=5):
    """Chapter 4 only, to paste into the team's Google Doc.

    The Google Doc still has the older Part 3 with 10 single-sketch figures (1-10),
    while the full report uses 5 paired figures; shift chapter-4 figure numbers to follow on.
    """
    import re

    doc = Document(FULL)
    ch = _children(doc)
    i4, ib = _index(ch, CH4), _index(ch, APP_B)
    _remove(ch, ib - 1, len(ch))   # AI appendix
    _remove(ch, 0, i4)             # title page + chapters 1-3
    shift = lambda m: str(int(m.group(0)) + figure_offset)
    pattern = re.compile(r"(?<=איור )\d+|(?<=איורים )\d+|(?<=ו-)\d+(?=\))")
    for p in doc.paragraphs:
        if "איור" in p.text:
            for r in p.runs:  # per run, so bold labels keep their formatting
                r.text = pattern.sub(shift, r.text)
            assert not re.search(r"איור (?:[1-9]|10)\b", p.text), p.text  # nothing left un-shifted
    doc.save(ROOT / "Part4.docx")


def main():
    make_part2()
    make_part3()
    make_part4()
    for name in ("Part2.docx", "Part3.docx", "Part4.docx"):
        d = Document(ROOT / name)
        heads = [p.text for p in d.paragraphs if p.text[:2] in ("1.", "2.", "3.", "4.", "נס")
                 and any(r.bold for r in p.runs)]
        print(name, "| images:", len(d.inline_shapes), "| tables:", len(d.tables), "|", heads)


if __name__ == "__main__":
    main()
