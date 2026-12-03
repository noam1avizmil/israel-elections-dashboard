"""Low-fidelity sketches for project part 3 (alternative designs).

Reads data/viz_ready_master_v4.csv and writes 10 PNG sketches (two per task)
into the sketches/ folder. Hand-drawn look via matplotlib xkcd mode so the
sketches read as drafts, not final charts.
"""
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "viz_ready_master_v5.csv"
OUT = ROOT / "sketches"

# --- shared encoding constants (one place, reused by every sketch) ---------
ELECTIONS = [19, 20, 21, 22, 23, 24, 25]
ELECTION_LABELS = ["2013", "2015", "4/2019", "9/2019", "2020", "2021", "2022"]
BLOCS = ["ימין", "מרכז", "שמאל", "חרדים", "ערביות", "אחר"]
# validated categorical slots 1-5 (adjacent pairs pass CVD check); "other" = neutral gray
BLOC_COLORS = dict(zip(BLOCS, ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#5f5e5a"]))
# up to 3 selected localities: slots 1-3 validate all-pairs, plus a distinct marker shape each
SEL_COLORS = ["#2a78d6", "#eb6834", "#1baf7a"]
SEL_MARKERS = ["o", "s", "^"]
NATIONAL = "#6b6b68"
NULL_GRAY = "#d9d9d6"
SEQ_CMAP = "Blues"

EXAMPLE = {4000: "חיפה", 6100: "בני ברק", 2710: "אום אל-פחם"}
HAIFA = 4000


def h(text: str) -> str:
    """Hebrew label hook. matplotlib >= 3.10 shapes RTL text itself, so no reordering."""
    return text


def style():
    plt.xkcd(scale=0.6, length=120, randomness=2)
    plt.rcParams.update({
        "font.family": "Arial",
        "font.size": 11,
        "axes.edgecolor": "#52514e",
        "axes.labelcolor": "#0b0b0b",
        "xtick.color": "#52514e",
        "ytick.color": "#52514e",
        "path.effects": [],
        "figure.facecolor": "white",
    })


def save(fig, name):
    fig.tight_layout()
    fig.savefig(OUT / f"{name}.png", dpi=160)
    plt.close(fig)


def load():
    d = pd.read_csv(DATA)
    d = d[d.record_type == "locality"].copy()
    return d


def national_turnout(d):
    g = d.groupby("knesset")[["voters", "eligible"]].sum()
    return (100 * g.voters / g.eligible).reindex(ELECTIONS)


def national_blocs(d):
    cols = [f"bloc_{b}_votes" for b in BLOCS]
    g = d.groupby("knesset")[cols + ["valid"]].sum()
    return pd.DataFrame({b: 100 * g[f"bloc_{b}_votes"] / g.valid for b in BLOCS}).reindex(ELECTIONS)


# --- Task 1: turnout over time ---------------------------------------------
def t1a(d):
    fig, ax = plt.subplots(figsize=(7, 4.2))
    x = np.arange(len(ELECTIONS))
    ax.plot(x, national_turnout(d).values, ls="--", color=NATIONAL, lw=2)
    ax.text(x[-1] + 0.15, national_turnout(d).values[-1], h("ארצי"), color=NATIONAL, va="center")
    for (code, name), c, m in zip(EXAMPLE.items(), SEL_COLORS, SEL_MARKERS):
        s = d[d.locality_code == code].set_index("knesset").turnout_pct.reindex(ELECTIONS)
        ax.plot(x, s.values, color=c, marker=m, ms=8, lw=2)
        ax.text(x[-1] + 0.15, s.values[-1], h(name), color="#0b0b0b", va="center")
    ax.set_xticks(x, ELECTION_LABELS)
    ax.set_xlim(-0.3, len(x) + 0.6)
    ax.set_ylabel(h("שיעור הצבעה (%)"))
    ax.set_title(h("איך השתנה שיעור ההצבעה ביישובים שנבחרו?"))
    ax.set_xlabel(h("מערכת בחירות"))
    ax.annotate(h("בחירת יישובים מרשימה (עד 3)"), xy=(0.02, 0.04), xycoords="axes fraction", fontsize=9,
                bbox=dict(boxstyle="round", fc="white", ec="#52514e"))
    save(fig, "T1A_lines")


def t1b(d):
    big = d[d.knesset == 25].nlargest(14, "eligible").locality_code.tolist()
    m = (d[d.locality_code.isin(big)]
         .pivot_table(index="locality_code", columns="knesset", values="turnout_pct")
         .reindex(index=big, columns=ELECTIONS))
    names = d.drop_duplicates("locality_code").set_index("locality_code").locality_name
    fig, ax = plt.subplots(figsize=(7, 5))
    cmap = plt.get_cmap(SEQ_CMAP).copy()
    cmap.set_bad(NULL_GRAY)
    im = ax.imshow(np.ma.masked_invalid(m.values), cmap=cmap, aspect="auto", vmin=40, vmax=90)
    ax.set_xticks(range(len(ELECTIONS)), ELECTION_LABELS, fontsize=9)
    ax.set_yticks(range(len(big)), [h(names[c]) for c in big], fontsize=9)
    ax.set_xlabel(h("מערכת בחירות"))
    cb = fig.colorbar(im, ax=ax, shrink=0.8)
    cb.set_label(h("שיעור הצבעה (%)"))
    ax.set_title(h("שיעור ההצבעה ביישובים הגדולים, לפי מערכת בחירות"))
    save(fig, "T1B_heatmap")


# --- Task 2: which blocs/lists are stronger in which localities -------------
def t2a(d):
    fig, ax = plt.subplots(figsize=(7, 4.2))
    y = np.arange(len(BLOCS))[::-1]
    vals = []
    for code in EXAMPLE:
        r = d[(d.locality_code == code) & (d.knesset == 25)].iloc[0]
        vals.append([r[f"bloc_{b}_pct"] for b in BLOCS])
    vals = np.array(vals)
    for yi, col in zip(y, vals.T):
        ax.plot([col.min(), col.max()], [yi, yi], color="#d0d0cc", lw=2, zorder=1)
    for (code, name), c, mk, row in zip(EXAMPLE.items(), SEL_COLORS, SEL_MARKERS, vals):
        ax.scatter(row, y, color=c, marker=mk, s=70, zorder=3, label=h(name), edgecolor="white")
    ax.set_yticks(y, [h(b) for b in BLOCS])
    ax.set_xlabel(h("אחוז מהקולות הכשרים (2022)"))
    ax.legend(loc="lower right", fontsize=9)
    ax.set_title(h("כמה תמיכה קיבל כל גוש בכל יישוב? (2022)"))
    ax.annotate(h("לחיצה על גוש = פירוט הרשימות בתוכו"), xy=(0.45, 0.95), xycoords="axes fraction", fontsize=9)
    save(fig, "T2A_dotplot")


def t2b(d):
    s = d[(d.knesset == 25) & d.lon.notna()].copy()
    s["lead"] = s[[f"bloc_{b}_pct" for b in BLOCS]].idxmax(axis=1).str.split("_").str[1]
    fig, ax = plt.subplots(figsize=(4.6, 6.6))
    for b in BLOCS:
        p = s[s.lead == b]
        if len(p):
            ax.scatter(p.lon, p.lat, s=np.sqrt(p.voters) / 4 + 3, color=BLOC_COLORS[b],
                       alpha=0.8, edgecolor="white", linewidth=0.4, label=h(b))
    ax.set_xticks([]); ax.set_yticks([])
    ax.set_aspect(1.15)
    leg = ax.legend(title=h("גוש מוביל"), fontsize=8, loc="lower right")
    for handle in leg.legend_handles:
        handle.set_sizes([40])  # equal legend markers: size encodes voters, not bloc
    ax.text(0.03, 0.02, h("גודל נקודה = מספר מצביעים"), transform=ax.transAxes, fontsize=8)
    ax.set_title(h("איזה גוש קיבל הכי הרבה קולות? (2022)"), fontsize=11)
    save(fig, "T2B_map")


# --- Task 3: bloc split within a locality over time -------------------------
def t3a(d):
    s = d[d.locality_code == HAIFA].set_index("knesset").reindex(ELECTIONS)
    vals = np.array([s[f"bloc_{b}_pct"].fillna(0).values for b in BLOCS])
    x = np.arange(len(ELECTIONS))
    fig, ax = plt.subplots(figsize=(7, 4.2))
    ax.stackplot(x, vals, colors=[BLOC_COLORS[b] for b in BLOCS], edgecolor="white", linewidth=2)
    cum = np.cumsum(vals, axis=0)
    for i, b in enumerate(BLOCS):
        mid = cum[i, -1] - vals[i, -1] / 2
        if vals[i, -1] > 3:
            ax.text(x[-1] + 0.1, mid, h(b), va="center", fontsize=9)
    ax.set_xticks(x, ELECTION_LABELS)
    ax.set_xlim(0, len(x) - 0.4)
    ax.set_ylim(0, 100)
    ax.set_ylabel(h("% מהקולות הכשרים"))
    ax.set_xlabel(h("מערכת בחירות"))
    ax.set_title(h("איך התחלקו הקולות בחיפה לאורך השנים?"))
    save(fig, "T3A_stacked_area")


def t3b(d):
    s = d[d.locality_code == HAIFA].set_index("knesset").reindex(ELECTIONS)
    nat = national_blocs(d)
    x = np.arange(len(ELECTIONS))
    fig, axes = plt.subplots(2, 3, figsize=(8, 4.8), sharex=True, sharey=True)
    for ax, b in zip(axes.flat, BLOCS):
        ax.plot(x, nat[b].values, ls="--", color=NATIONAL, lw=1.5)
        ax.plot(x, s[f"bloc_{b}_pct"].values, color=BLOC_COLORS[b], marker="o", ms=4, lw=2)
        ax.set_title(h(b), fontsize=11)
        ax.set_xticks(x[::2], [ELECTION_LABELS[i] for i in range(0, 7, 2)], fontsize=7)
    axes[0, 0].set_ylabel("%")
    axes[1, 0].set_ylabel("%")
    fig.suptitle(h("כל גוש בחיפה (קו רציף) מול הארצי (מקווקו)"), fontsize=11)
    save(fig, "T3B_small_multiples")


# --- Task 4: invalid votes between localities and elections -----------------
def t4a(d):
    rng = np.random.default_rng(1)
    fig, ax = plt.subplots(figsize=(7, 4.2))
    cap = 4
    for i, k in enumerate(ELECTIONS):
        v = d[d.knesset == k].invalid_pct.dropna().values
        shown = v[v <= cap]
        ax.scatter(i + rng.uniform(-0.28, 0.28, len(shown)), shown, s=4, color="#9a9a96", alpha=0.35)
        ax.plot([i - 0.32, i + 0.32], [np.median(v)] * 2, color="#0b0b0b", lw=2.5)
        ax.text(i, cap + 0.12, h(f"{(v > cap).sum()} חריגים"), ha="center", fontsize=7)
    sel = d[d.locality_code == 6100].set_index("knesset").invalid_pct.reindex(ELECTIONS)
    ax.plot(range(7), sel.values, color=SEL_COLORS[0], marker="o", ms=8, lw=1.5)
    ax.text(6.2, sel.values[-1], h("בני ברק"), va="center", fontsize=9)
    ax.set_xticks(range(7), ELECTION_LABELS)
    ax.set_ylim(0, cap + 0.4)
    ax.set_ylabel(h("שיעור קולות פסולים (%)"))
    ax.set_xlabel(h("מערכת בחירות"))
    ax.set_title(h("שיעור הקולות הפסולים: כל נקודה יישוב, קו שחור = חציון"))
    save(fig, "T4A_strip")


def t4b(d):
    s = d[(d.knesset == 25) & d.lon.notna()]
    fig, ax = plt.subplots(figsize=(4.6, 6.6))
    sc = ax.scatter(s.lon, s.lat, c=s.invalid_pct.clip(upper=2), cmap=SEQ_CMAP, s=14,
                    edgecolor="#9a9a96", linewidth=0.3, vmin=0, vmax=2)
    cb = fig.colorbar(sc, ax=ax, shrink=0.6)
    cb.set_label(h("שיעור פסולים (%). מעל 2 בצבע הכהה ביותר"))
    ax.set_xticks([]); ax.set_yticks([])
    ax.set_aspect(1.15)
    ax.annotate(h("סליידר מערכת בחירות"), xy=(0.03, 0.97), xycoords="axes fraction", fontsize=8,
                bbox=dict(boxstyle="round", fc="white", ec="#52514e"))
    ax.set_title(h("שיעור הקולות הפסולים (2022)"), fontsize=11)
    save(fig, "T4B_map")


# --- Task 5: correlation with income / education ----------------------------
def t5a(d):
    s = d[(d.knesset == 24)].dropna(subset=["income_2021", "turnout_pct"])
    fig, ax = plt.subplots(figsize=(7, 4.4))
    ax.scatter(s.income_2021, s.turnout_pct, s=np.sqrt(s.voters) / 3 + 4, color=SEL_COLORS[0],
               alpha=0.55, edgecolor="white", linewidth=0.5)
    b, a = np.polyfit(s.income_2021, s.turnout_pct, 1)
    xs = np.linspace(s.income_2021.min(), s.income_2021.max(), 10)
    ax.plot(xs, a + b * xs, color="#0b0b0b", lw=1.5, ls="--")
    r = np.corrcoef(s.income_2021, s.turnout_pct)[0, 1]
    ax.text(0.98, 0.05, f"r = {r:.2f},  n = {len(s)}", transform=ax.transAxes, ha="right", fontsize=10)
    ax.text(0.98, 0.12, h("גודל נקודה = מספר מצביעים"), transform=ax.transAxes, ha="right", fontsize=8)
    ax.set_xlabel(h("הכנסה חודשית ממוצעת לנפש (₪, 2021)"))
    ax.set_ylabel(h("שיעור הצבעה 2021 (%)"))
    ax.annotate(h("ציר X: הכנסה / תואר / בגרות | ציר Y: הצבעה / גוש"), xy=(0.02, 0.94),
                xycoords="axes fraction", fontsize=8, bbox=dict(boxstyle="round", fc="white", ec="#52514e"))
    ax.set_title(h("האם ביישובים עשירים יותר מצביעים יותר? (2021)"))
    save(fig, "T5A_scatter")


def t5b(d):
    s = d[d.knesset == 25].dropna(subset=["cluster_2021", "turnout_pct"])
    groups = [s[s.cluster_2021 == c].turnout_pct.values for c in range(1, 11)]
    fig, ax = plt.subplots(figsize=(7, 4.4))
    ax.boxplot(groups, positions=range(1, 11), widths=0.55, showfliers=True,
               flierprops=dict(marker="o", ms=3, markerfacecolor="#9a9a96", markeredgecolor="none"),
               medianprops=dict(color="#2a78d6", lw=2.5))
    for c, g in zip(range(1, 11), groups):
        ax.text(c, 11, f"n={len(g)}", ha="center", fontsize=7, color="#52514e")
    ax.set_ylim(8, 105)
    ax.set_xlabel(h("אשכול חברתי-כלכלי 2021 (1 = נמוך, 10 = גבוה)"))
    ax.set_ylabel(h("שיעור הצבעה 2022 (%)"))
    ax.set_title(h("שיעור ההצבעה לפי אשכול חברתי-כלכלי (2022)"))
    save(fig, "T5B_boxplot")


def main():
    OUT.mkdir(exist_ok=True)
    style()
    d = load()
    for f in (t1a, t1b, t2a, t2b, t3a, t3b, t4a, t4b, t5a, t5b):
        f(d)
        print("done", f.__name__)


if __name__ == "__main__":
    main()
