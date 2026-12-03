"""Pre-processing for the dashboard (report chapter 4a).

Inputs (all under data/):
  viz_ready_master_v5.csv             locality x election 2013-2022 (official group dataset)
  bloc_mapping.csv                    list -> bloc per election (documented, interpretive)
  raw_bundle/.../prepared/*_utf8.csv  wide list-level votes per locality (2013-2022)
  raw_2009/k18.json                   2009 polling-station records (data.gov.il API)

Output:
  docs/data/dashboard.json            compact data for the static site (GitHub Pages serves /docs)

Rules: missing values stay null (never 0); external envelopes are not localities;
2009 provides turnout + invalid only (no bloc classification for 2009).
"""
import json
import math
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "docs" / "data" / "dashboard.json"

MASTER = DATA / "viz_ready_master_v5.csv"
MAPPING = DATA / "bloc_mapping.csv"
WIDE_DIR = DATA / "raw_bundle" / "election_results_2010_2026" / "prepared"
RAW_2009 = DATA / "raw_2009" / "k18.json"

ELECTIONS = [
    {"k": 18, "label": "2009", "date": "2009-02-10"},
    {"k": 19, "label": "2013", "date": "2013-01-22"},
    {"k": 20, "label": "2015", "date": "2015-03-17"},
    {"k": 21, "label": "4/2019", "date": "2019-04-09"},
    {"k": 22, "label": "9/2019", "date": "2019-09-17"},
    {"k": 23, "label": "2020", "date": "2020-03-02"},
    {"k": 24, "label": "2021", "date": "2021-03-23"},
    {"k": 25, "label": "2022", "date": "2022-11-01"},
]
BLOCS = ["ימין", "מרכז", "שמאל", "חרדים", "ערביות", "אחר"]
ENVELOPE_CODES = {0, 9999, 99999}  # external/double envelopes (2009 uses 0): never a locality
WIDE_META = {"סמל ועדה", "שם ישוב", "סמל ישוב", "בזב", "מצביעים", "פסולים", "כשרים"}


def num(v, digits=None):
    """JSON-safe number: NaN/None -> None (null), optional rounding."""
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    return round(float(v), digits) if digits is not None else int(v)


def load_2009():
    recs = json.load(open(RAW_2009, encoding="utf-8"))["result"]["records"]
    df = pd.DataFrame(recs)
    meta = {"_id", "סמל ישוב", "שם ישוב", "סמל קלפי", "בז''ב", "מצביעים", "כשרים", "פסולים", "ת. עדכון"}
    lists = [c for c in df.columns if c not in meta]
    # arithmetic checks per polling station
    assert (df[lists].sum(axis=1) == df["כשרים"]).all(), "2009: list votes != valid"
    assert (df["כשרים"] + df["פסולים"] == df["מצביעים"]).all(), "2009: valid+invalid != voters"
    df = df[~df["סמל ישוב"].isin(ENVELOPE_CODES)]
    g = df.groupby("סמל ישוב").agg(name=("שם ישוב", "first"), eligible=("בז''ב", "sum"),
                                   voters=("מצביעים", "sum"), valid=("כשרים", "sum"),
                                   invalid=("פסולים", "sum")).reset_index()
    g = g.rename(columns={"סמל ישוב": "code"})
    g["turnout"] = 100 * g.voters / g.eligible.where(g.eligible > 0)
    g["invalid_pct"] = 100 * g.invalid / g.voters.where(g.voters > 0)
    return g, len(recs)


def load_wide(k):
    f = next(WIDE_DIR.glob(f"knesset_{k}_*_utf8.csv"))
    w = pd.read_csv(f)
    lists = [c for c in w.columns if c not in WIDE_META]
    w = w[~w["סמל ישוב"].isin(ENVELOPE_CODES)]
    assert (w[lists].sum(axis=1) == w["כשרים"]).all(), f"{k}: list votes != valid"
    return w.set_index("סמל ישוב"), lists


def main():
    m = pd.read_csv(MASTER)
    m = m[m.record_type == "locality"].copy()
    mapping = pd.read_csv(MAPPING)
    g09, n09 = load_2009()

    # one display name per code: the fullest spelling across elections
    # (some files drop hyphens, e.g. "אום אלפחם" vs "אום אל-פחם")
    allnames = pd.concat([m[["locality_code", "locality_name"]],
                          g09.rename(columns={"code": "locality_code", "name": "locality_name"})
                          [["locality_code", "locality_name"]]])
    allnames["locality_name"] = allnames.locality_name.str.replace(r"\s+", " ", regex=True).str.strip()
    names = allnames.groupby("locality_code").locality_name.agg(lambda v: max(v, key=len))

    static_cols = ["cluster_2021", "lon", "lat"]
    static = m.sort_values("knesset").groupby("locality_code")[static_cols].last()

    localities = {}
    for code, name in names.items():
        s = static.loc[code] if code in static.index else None
        localities[str(code)] = {
            "n": name,
            "c": num(s.cluster_2021) if s is not None else None,
            "lon": num(s.lon, 4) if s is not None else None,
            "lat": num(s.lat, 4) if s is not None else None,
        }

    # list metadata per election (symbol, name, bloc); unmapped -> אחר
    lists_meta, list_votes = {}, {}
    for e in ELECTIONS[1:]:
        k = e["k"]
        w, symbols = load_wide(k)
        mp = mapping[mapping.knesset == k].set_index("list_symbol")
        lists_meta[k] = [{"s": s, "n": mp.party_name_he.get(s) if s in mp.index else None,
                          "b": mp.bloc.get(s) if s in mp.index else "אחר"} for s in symbols]
        list_votes[k] = {str(c): [int(v) for v in row] for c, row in w[symbols].iterrows()}

    rows = []
    for _, r in m.iterrows():
        rows.append({
            "id": str(int(r.locality_code)), "k": int(r.knesset),
            "el": num(r.eligible), "vo": num(r.voters), "va": num(r.valid), "inv": num(r.invalid),
            "t": num(r.turnout_pct, 2), "ip": num(r.invalid_pct, 3),
            "b": [num(r[f"bloc_{b}_pct"], 2) for b in BLOCS],
            "inc": num(r.income_2021, 0), "deg": num(r.degree_2021, 2),
            "bag": num(r.bagrut, 2), "ub": num(r.university_bagrut, 2), "dr": num(r.dropout, 2),
        })
    for _, r in g09.iterrows():
        rows.append({"id": str(int(r.code)), "k": 18, "el": num(r.eligible), "vo": num(r.voters),
                     "va": num(r.valid), "inv": num(r.invalid), "t": num(r.turnout, 2),
                     "ip": num(r.invalid_pct, 3), "b": None, "inc": None, "deg": None,
                     "bag": None, "ub": None, "dr": None})

    # national reference (sum numerators / sum denominators, never mean of %)
    allr = pd.DataFrame(rows)
    nat = {}
    for k, g in allr.groupby("k"):
        el = g.el.where(g.t.notna()).sum()
        entry = {"t": round(100 * g.vo.where(g.t.notna()).sum() / el, 2) if el else None,
                 "ip": round(100 * g.inv.sum() / g.vo.sum(), 3)}
        if k != 18:
            mk = m[m.knesset == k]
            entry["b"] = [round(100 * mk[f"bloc_{b}_votes"].sum() / mk.valid.sum(), 2) for b in BLOCS]
        nat[int(k)] = entry

    out = {
        "meta": {
            "elections": ELECTIONS, "blocs": BLOCS,
            "sources": {
                "elections": "https://data.gov.il/he/datasets/central-election-committee/votes-knesset",
                "socio": "https://www.arcgis.com/home/item.html?id=cf08f368bb3e45b2a363b49e9ef071cc",
                "education": "https://mental-data.datacity.org.il/dataset/cbs-local-government",
            },
            "notes": {"rows_2009_polling_stations": n09},
        },
        "localities": localities, "rows": rows, "national": nat,
        "lists": {str(k): v for k, v in lists_meta.items()},
        "listVotes": {str(k): v for k, v in list_votes.items()},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"localities={len(localities)} rows={len(rows)} (2009 localities={len(g09)}) "
          f"size={OUT.stat().st_size/1e6:.2f}MB")
    print("national turnout:", {k: v["t"] for k, v in nat.items()})
    print("2009 turnout>100%:", g09[g09.turnout > 100][["code", "name", "turnout"]].round(1).to_dict("records"))


if __name__ == "__main__":
    main()
