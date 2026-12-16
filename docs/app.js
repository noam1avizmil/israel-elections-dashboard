/* Election patterns dashboard. D3 v7. Data: data/dashboard.json (built by site_build/prepare_site_data.py). */
(() => {
  "use strict";

  // ---------- encoding constants (single source for every chart) ----------
  const SEL_COLORS = ["#2a78d6", "#eb6834", "#1baf7a"];            // validated all-pairs for colour-blind readers
  const SEL_SYMBOLS = [d3.symbolCircle, d3.symbolSquare, d3.symbolTriangle];
  const BLOC_COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#5f5e5a"];
  const NAT = "#6b6b68";
  const NULL_FILL = "#d9d9d6";
  const DOT_GRAY = "#9a9a96";
  const MAX_SEL = 3;
  const INVALID_CAP = 4;
  const DEFAULT = { k: 25, sel: ["4000", "6100", "2710"], bloc: 0, sx: "inc", sy: "t", se: 25 };
  // shared filter: socio-economic cluster 1-10 + "null" (no cluster). Default = all, consistent with every chart.
  const CLUSTERS = [...Array.from({ length: 10 }, (_, i) => String(i + 1)), "null"];

  const X_VARS = {
    inc: { label: "הכנסה חודשית ממוצעת לנפש (₪, 2021)", ks: [24, 25], fmt: d3.format(",.0f") },
    deg: { label: "% בעלי תואר אקדמי, בני 27-54 (2021)", ks: [24, 25], fmt: d3.format(".1f") },
    bag: { label: "% זכאות לבגרות מתלמידי י״ב", ks: [23, 24, 25], fmt: d3.format(".1f") },
    ub: { label: "% בגרות בסף האוניברסיטאות מתלמידי י״ב", ks: [23, 24, 25], fmt: d3.format(".1f") },
    dr: { label: "% נשירה, תלמידי ז-י״ב", ks: [23, 24, 25], fmt: d3.format(".2f") },
    c: { label: "אשכול חברתי-כלכלי 2021 (1 נמוך, 10 גבוה)", ks: [19, 20, 21, 22, 23, 24, 25], fmt: d3.format("d"), ordinal: true },
  };

  // ---------- state ----------
  let D, BLOCS, ELECTIONS, KS, rowsByK, locs;
  const state = { ...DEFAULT, sel: [...DEFAULT.sel], drill: null, brushed: null, clusters: new Set(CLUSTERS) };
  const tip = document.getElementById("tooltip");
  const fmt1 = d3.format(".1f");
  const fmtInt = d3.format(",");

  // ---------- helpers ----------
  const eLabel = (k) => ELECTIONS.find((e) => e.k === k).label;
  const row = (k, id) => rowsByK.get(k)?.get(id) || null;
  const nameOf = (id) => locs[id]?.n || id;
  const selIndex = (id) => state.sel.indexOf(id);
  const pct = (v) => (v == null ? "null (אין נתון)" : fmt1(v) + "%");
  const width = (el) => Math.max(280, el.clientWidth);

  function hash(str) { // deterministic jitter so dots do not jump between renders
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 1000) / 1000 - 0.5;
  }

  function showTip(event, html) {
    tip.innerHTML = html;
    tip.hidden = false;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = event.clientX + pad, y = event.clientY + pad;
    if (x + r.width > window.innerWidth) x = event.clientX - r.width - pad;
    if (y + r.height > window.innerHeight) y = event.clientY - r.height - pad;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  const hideTip = () => { tip.hidden = true; };

  function symbolPath(i, size) { return d3.symbol(SEL_SYMBOLS[i], size)(); }

  function newSvg(container, w, h) {
    const el = d3.select(container);
    el.selectAll("*").remove();
    return el.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("width", w).attr("height", h);
  }

  function message(container, text) {
    const el = d3.select(container);
    el.selectAll("*").remove();
    el.append("p").attr("class", "note").text(text);
  }

  function spreadLabels(items, minGap) { // items: {y}, mutates y so direct labels do not overlap
    items.sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i++) {
      if (items[i].y - items[i - 1].y < minGap) items[i].y = items[i - 1].y + minGap;
    }
    return items;
  }

  // ---------- URL state (shareable views + reproducible screenshots) ----------
  function readUrl() {
    const p = new URLSearchParams(location.search);
    if (p.has("e") && KS.includes(+p.get("e"))) state.k = +p.get("e");
    if (p.has("sel")) state.sel = p.get("sel").split(",").filter((id) => locs[id]).slice(0, MAX_SEL);
    if (p.has("bloc")) state.bloc = Math.min(BLOCS.length - 1, Math.max(0, +p.get("bloc") || 0));
    if (p.has("x") && X_VARS[p.get("x")]) state.sx = p.get("x");
    if (p.has("y")) state.sy = p.get("y");
    if (p.has("se")) state.se = +p.get("se");
    if (p.has("drill")) state.drill = +p.get("drill");
    if (p.has("cl")) state.clusters = new Set(p.get("cl").split(",").filter((c) => CLUSTERS.includes(c)));
  }
  function writeUrl() {
    const p = new URLSearchParams({ e: state.k, sel: state.sel.join(","), bloc: state.bloc, x: state.sx, y: state.sy, se: state.se });
    if (state.drill != null) p.set("drill", state.drill);
    if (state.clusters.size !== CLUSTERS.length) p.set("cl", [...state.clusters].join(","));
    history.replaceState(null, "", "?" + p.toString());
  }

  // ---------- shared cluster filter ----------
  const clusterKey = (id) => (locs[id]?.c == null ? "null" : String(locs[id].c));
  const passes = (id) => state.clusters.has(clusterKey(id));
  const clusterLabel = (c) => (c === "null" ? "ללא אשכול (null)" : `אשכול ${c}`);

  function initClusterFilter() {
    const box = d3.select("#cluster-options");
    const opt = box.selectAll("label").data(CLUSTERS).join("label").attr("class", "check");
    opt.append("input").attr("type", "checkbox").attr("value", (c) => c)
      .on("change", function (e, c) {
        if (this.checked) state.clusters.add(c); else state.clusters.delete(c);
        state.brushed = null; renderAll();
      });
    opt.append("span").text(clusterLabel);
    d3.select("#cluster-all").on("change", function () {
      state.clusters = this.checked ? new Set(CLUSTERS) : new Set();
      state.brushed = null; renderAll();
    });
    d3.select("#cluster-none").on("click", () => { state.clusters = new Set(); state.brushed = null; renderAll(); });
  }
  function renderClusterFilter() {
    const n = state.clusters.size, all = n === CLUSTERS.length;
    d3.selectAll("#cluster-options input").property("checked", function () { return state.clusters.has(this.value); });
    const allBox = document.getElementById("cluster-all");
    allBox.checked = all; allBox.indeterminate = n > 0 && !all;
    d3.select("#cluster-summary").text(all ? "כל האשכולות" : n === 0 ? "אף אשכול (אין יישובים להצגה)" : `${n} מתוך ${CLUSTERS.length}`);
  }

  // ---------- selection ----------
  function toggleSel(id) {
    const i = selIndex(id);
    if (i >= 0) state.sel.splice(i, 1);
    else if (state.sel.length < MAX_SEL) state.sel.push(id);
    else { flashNote(`אפשר לבחור עד ${MAX_SEL} יישובים. הסירו יישוב כדי להוסיף אחר.`); return; }
    renderAll();
  }
  function flashNote(text) {
    const chips = document.getElementById("chips");
    const n = document.createElement("span");
    n.className = "note"; n.textContent = text;
    chips.appendChild(n);
    setTimeout(() => n.remove(), 3500);
  }

  // ---------- controls ----------
  function initControls() {
    const sel = d3.select("#election");
    sel.selectAll("option").data(ELECTIONS).join("option").attr("value", (d) => d.k).text((d) => d.label);
    sel.property("value", state.k).on("change", function () {
      state.k = +this.value; state.drill = null;
      if (X_VARS[state.sx].ks.includes(state.k)) state.se = state.k;
      renderAll();
    });

    const names = Object.entries(locs).map(([id, l]) => ({ id, n: l.n })).sort((a, b) => a.n.localeCompare(b.n, "he"));
    d3.select("#loc-list").selectAll("option").data(names).join("option").attr("value", (d) => d.n);
    const byName = new Map(names.map((d) => [d.n, d.id]));
    const input = document.getElementById("loc-input");
    input.addEventListener("change", () => {
      const id = byName.get(input.value.trim());
      if (id && selIndex(id) < 0) toggleSel(id);
      input.value = "";
    });

    document.getElementById("reset").addEventListener("click", () => {
      Object.assign(state, { ...DEFAULT, sel: [], drill: null, brushed: null, clusters: new Set(CLUSTERS) });
      d3.select("#election").property("value", state.k);
      renderAll();
    });

    // real radio buttons: exactly one bloc at a time
    const bp = d3.select("#bloc-picker").selectAll("label").data(BLOCS).join("label").attr("class", "radio");
    bp.append("input").attr("type", "radio").attr("name", "bloc").attr("value", (b, i) => i)
      .on("change", (e, b) => { state.bloc = BLOCS.indexOf(b); renderAll(); });
    bp.append("span").attr("class", "swatch").style("background", (b, i) => BLOC_COLORS[i]);
    bp.append("span").text((b) => b);

    d3.select("#sx").selectAll("option").data(Object.entries(X_VARS)).join("option")
      .attr("value", (d) => d[0]).text((d) => d[1].label);
    d3.select("#sy").selectAll("option")
      .data([["t", "שיעור הצבעה (%)"], ...BLOCS.map((b, i) => ["b" + i, `% תמיכה בגוש ${b}`])])
      .join("option").attr("value", (d) => d[0]).text((d) => d[1]);
    d3.select("#sx").on("change", function () { state.sx = this.value; state.brushed = null; renderAll(); });
    d3.select("#sy").on("change", function () { state.sy = this.value; state.brushed = null; renderAll(); });
    d3.select("#se").on("change", function () { state.se = +this.value; state.brushed = null; renderAll(); });

    const src = D.meta.sources;
    document.getElementById("src-el").href = src.elections;
    document.getElementById("src-so").href = src.socio;
    document.getElementById("src-ed").href = src.education;
  }

  function renderChips() {
    d3.select("#election").property("value", state.k);
    d3.selectAll("#bloc-picker input").property("checked", (b, i) => i === state.bloc);
    const chips = d3.select("#chips");
    chips.selectAll("*").remove();
    if (!state.sel.length) chips.append("span").attr("class", "note").text("לא נבחרו יישובים");
    state.sel.forEach((id, i) => {
      const c = chips.append("span").attr("class", "chip");
      c.append("svg").attr("width", 14).attr("height", 14).attr("viewBox", "-7 -7 14 14")
        .append("path").attr("d", symbolPath(i, 70)).attr("fill", SEL_COLORS[i]);
      c.append("span").text(nameOf(id));
      c.append("button").attr("type", "button").attr("aria-label", `הסרת ${nameOf(id)}`).text("×")
        .on("click", () => toggleSel(id));
    });
  }

  // ---------- map (overview, System 1) ----------
  function renderMap() {
    const box = document.getElementById("map");
    const w = width(box), h = Math.round(w * 1.55);
    const svg = newSvg(box, w, h);
    const k = state.k, bi = state.bloc;
    const pts = Object.entries(locs).filter(([id, l]) => l.lon != null && (passes(id) || selIndex(id) >= 0))
      .map(([id, l]) => { const r = row(k, id); return { id, l, r, v: r?.b ? r.b[bi] : null }; });
    const proj = d3.geoMercator().fitExtent([[8, 8], [w - 8, h - 8]],
      { type: "MultiPoint", coordinates: pts.map((p) => [p.l.lon, p.l.lat]) });
    const max = d3.max(pts, (p) => p.v) || 1;
    const color = (v) => d3.interpolateBlues(0.12 + 0.88 * (v / max));
    const brushed = state.brushed;

    pts.sort((a, b) => (a.v == null ? -1 : b.v == null ? 1 : a.v - b.v));
    svg.append("g").selectAll("circle").data(pts).join("circle")
      .attr("class", "clickable")
      .attr("cx", (p) => proj([p.l.lon, p.l.lat])[0]).attr("cy", (p) => proj([p.l.lon, p.l.lat])[1])
      .attr("r", 3.6)
      .attr("fill", (p) => (p.v == null ? NULL_FILL : color(p.v)))
      .attr("stroke", "#9a9a96").attr("stroke-width", 0.4)
      .attr("opacity", (p) => (brushed && !brushed.has(p.id) ? 0.12 : 1))
      .on("click", (e, p) => toggleSel(p.id))
      .on("mousemove", (e, p) => showTip(e, `<b>${p.l.n}</b>${BLOCS[bi]}: ${pct(p.v)}<br><span class="muted">שיעור הצבעה: ${pct(p.r?.t)}<br>אשכול: ${p.l.c ?? "null"}</span><br><span class="muted">לחיצה: הוספה/הסרה</span>`))
      .on("mouseleave", hideTip);

    // selected localities on top: same colour + shape as in every other chart
    const selPts = state.sel.map((id, i) => ({ id, i, l: locs[id] })).filter((s) => s.l?.lon != null);
    const g = svg.append("g");
    selPts.forEach((s) => {
      const [x, y] = proj([s.l.lon, s.l.lat]);
      g.append("path").attr("d", symbolPath(s.i, 150)).attr("transform", `translate(${x},${y})`)
        .attr("fill", SEL_COLORS[s.i]).attr("stroke", "#fff").attr("stroke-width", 1.5)
        .attr("class", "clickable").on("click", () => toggleSel(s.id));
      g.append("text").attr("x", x - 9).attr("y", y + 4).attr("text-anchor", "end")
        .attr("class", "direct-label").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
        .text(s.l.n);
    });

    // legend: single-hue luminance ramp + null
    const lg = d3.select("#map-legend");
    lg.selectAll("*").remove();
    if (k === 18) {
      lg.append("span").text("ב-2009 אין סיווג לגושים, ולכן כל היישובים אפורים (null).");
      return;
    }
    const lw = 160, ls = lg.append("svg").attr("width", lw + 20).attr("height", 30);
    const grad = ls.append("defs").append("linearGradient").attr("id", "mapgrad");
    d3.range(0, 1.01, 0.1).forEach((t) => grad.append("stop").attr("offset", t).attr("stop-color", color(t * max)));
    ls.append("rect").attr("x", 10).attr("y", 2).attr("width", lw).attr("height", 10).attr("fill", "url(#mapgrad)");
    ls.append("text").attr("x", 10).attr("y", 26).attr("font-size", 10).attr("fill", "#52514e").text("0%");
    ls.append("text").attr("x", 10 + lw).attr("y", 26).attr("font-size", 10).attr("fill", "#52514e")
      .attr("text-anchor", "end").text(fmt1(max) + "%");
    lg.append("span").text(`אחוז התמיכה בגוש ${BLOCS[bi]}, ${eLabel(k)}`);
    lg.append("span").html(`<span class="swatch" style="background:${NULL_FILL}"></span> null: אין נתון`);
  }

  // ---------- dot plot: blocs x selected localities ----------
  function dotPlot(container, cats, valueOf, catLabel, onCatClick, title) {
    const box = document.getElementById(container);
    const w = width(box), rowH = 30, m = { t: 26, r: 120, b: 36, l: 16 };
    const h = m.t + m.b + rowH * cats.length;
    const svg = newSvg(box, w, h);
    const x = d3.scaleLinear().domain([0, 100]).range([m.l, w - m.r]);
    const y = (i) => m.t + rowH * i + rowH / 2;
    if (title) svg.append("text").attr("x", w - m.r).attr("y", 14).attr("text-anchor", "end").attr("class", "axis-title").text(title);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${h - m.b})`)
      .call(d3.axisBottom(x).ticks(5).tickSize(-(h - m.t - m.b)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat((d) => d + "%"));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 4)
      .attr("text-anchor", "middle").text(`אחוז מהקולות הכשרים, ${eLabel(state.k)}`);

    cats.forEach((cat, ci) => {
      const vals = state.sel.map((id, i) => ({ id, i, v: valueOf(cat, id) })).filter((d) => d.v != null);
      const ext = d3.extent(vals, (d) => d.v);
      if (vals.length > 1) svg.append("line").attr("x1", x(ext[0])).attr("x2", x(ext[1]))
        .attr("y1", y(ci)).attr("y2", y(ci)).attr("stroke", "#d0d0cc").attr("stroke-width", 3);
      const lab = svg.append("g").attr("transform", `translate(${w - m.r + 8},${y(ci)})`);
      const labText = catLabel(cat);
      lab.append("text").attr("text-anchor", "start").attr("dy", "0.35em").attr("class", "direct-label")
        .attr("font-weight", onCatClick ? "bold" : null).text(labText.text);
      if (onCatClick) lab.attr("class", "clickable").on("click", () => onCatClick(cat))
        .append("title").text("לחיצה: הרשימות בגוש");
      vals.forEach((d) => {
        svg.append("path").attr("d", symbolPath(d.i, 90)).attr("transform", `translate(${x(d.v)},${y(ci)})`)
          .attr("fill", SEL_COLORS[d.i]).attr("stroke", "#fff").attr("stroke-width", 1)
          .on("mousemove", (e) => showTip(e, `<b>${nameOf(d.id)}</b>${labText.text}: ${pct(d.v)}`))
          .on("mouseleave", hideTip);
      });
    });
  }

  function renderDot() {
    const k = state.k;
    d3.select("#dot-lists").selectAll("*").remove();
    if (k === 18) return message("#dot", "ב-2009 אין סיווג לגושים. בחרו מערכת בחירות אחרת.");
    if (!state.sel.length) return message("#dot", "בחרו יישוב אחד לפחות כדי לראות את התמיכה בגושים.");
    const missing = state.sel.filter((id) => !row(k, id));
    dotPlot("dot", BLOCS.map((b, i) => i), (bi, id) => row(k, id)?.b?.[bi] ?? null,
      (bi) => ({ text: BLOCS[bi] }), (bi) => { state.drill = bi; renderDotLists(); writeUrl(); }, null);
    if (missing.length) d3.select("#dot").append("p").attr("class", "note")
      .text(`אין נתונים ב-${eLabel(k)} עבור: ${missing.map(nameOf).join(", ")}`);
    renderDotLists();
  }

  function renderDotLists() {
    const k = state.k, bi = state.drill;
    const box = d3.select("#dot-lists");
    box.selectAll("*").remove();
    if (bi == null || k === 18 || !state.sel.length) return;
    const meta = D.lists[k];
    let lists = meta.map((l, idx) => ({ ...l, idx })).filter((l) => l.b === BLOCS[bi]);
    const share = (l, id) => {
      const r = row(k, id), v = D.listVotes[k]?.[id];
      return r && v && r.va ? (100 * v[l.idx]) / r.va : null;
    };
    lists.forEach((l) => { l.max = d3.max(state.sel, (id) => share(l, id)) ?? 0; });
    lists = lists.filter((l) => l.max >= 0.1).sort((a, b) => b.max - a.max).slice(0, 12);
    const head = box.append("div").attr("class", "drill-head");
    head.append("h3").text(`הרשימות בגוש ${BLOCS[bi]}, ${eLabel(k)}`);
    head.append("button").attr("type", "button").attr("class", "btn-ghost").text("סגירה")
      .on("click", () => { state.drill = null; renderDotLists(); writeUrl(); });
    if (!lists.length) { box.append("p").attr("class", "note").text("אין רשימות עם 0.1% ומעלה ביישובים שנבחרו."); return; }
    box.append("div").attr("id", "dot-lists-chart");
    dotPlot("dot-lists-chart", lists, (l, id) => share(l, id),
      (l) => ({ text: l.n ? `${l.n} (${l.s})` : `סימול ${l.s}` }), null, null);
    if (bi === BLOCS.length - 1) box.append("p").attr("class", "note").text("״אחר״ כולל רשימות שלא סווגו. מוצגות 12 הרשימות הגדולות.");
  }

  // ---------- line chart: turnout over time ----------
  function renderTurnout() {
    const box = document.getElementById("turnout");
    const w = width(box), h = 340, m = { t: 16, r: 110, b: 48, l: 48 };
    const svg = newSvg(box, w, h);
    const x = d3.scalePoint().domain(KS).range([m.l, w - m.r]).padding(0.3);
    const series = state.sel.map((id, i) => ({ id, i, pts: KS.map((k) => ({ k, v: row(k, id)?.t ?? null })) }));
    const nat = KS.map((k) => ({ k, v: D.national[k]?.t ?? null }));
    const all = [...nat, ...series.flatMap((s) => s.pts)].map((p) => p.v).filter((v) => v != null);
    const y = d3.scaleLinear().domain([Math.max(0, d3.min(all) - 5), Math.min(110, d3.max(all) + 5)]).nice().range([h - m.b, m.t]);

    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(6).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickFormat(eLabel));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 8).attr("text-anchor", "middle").text("מערכת בחירות");
    svg.append("text").attr("class", "axis-title").attr("transform", `translate(12,${(m.t + h - m.b) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").text("שיעור הצבעה (%)");

    const line = d3.line().defined((p) => p.v != null).x((p) => x(p.k)).y((p) => y(p.v));
    svg.append("path").datum(nat).attr("d", line).attr("fill", "none").attr("stroke", NAT).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    const labels = [{ text: "ארצי", y: y(nat[nat.length - 1].v), color: NAT }];

    series.forEach((s) => {
      svg.append("path").datum(s.pts).attr("d", line).attr("fill", "none").attr("stroke", SEL_COLORS[s.i]).attr("stroke-width", 2.2);
      s.pts.filter((p) => p.v != null).forEach((p) => {
        svg.append("path").attr("d", symbolPath(s.i, 64)).attr("transform", `translate(${x(p.k)},${y(p.v)})`)
          .attr("fill", SEL_COLORS[s.i]).attr("stroke", "#fff")
          .on("mousemove", (e) => showTip(e, `<b>${nameOf(s.id)}, ${eLabel(p.k)}</b>שיעור הצבעה: ${pct(p.v)}<br><span class="muted">ארצי: ${pct(D.national[p.k].t)}</span>`))
          .on("mouseleave", hideTip);
      });
      const last = [...s.pts].reverse().find((p) => p.v != null);
      if (last) labels.push({ text: nameOf(s.id), y: y(last.v), color: "#0b0b0b" });
    });
    spreadLabels(labels, 15).forEach((l) => svg.append("text").attr("x", w - m.r + 10).attr("y", l.y).attr("dy", "0.35em")
      .attr("text-anchor", "start").attr("class", "direct-label").attr("fill", l.color).text(l.text));
    if (!state.sel.length) svg.append("text").attr("x", (m.l + w - m.r) / 2).attr("y", m.t + 14).attr("text-anchor", "middle")
      .attr("class", "axis-title").text("בחרו יישובים כדי להשוות לשיעור הארצי");
  }

  // ---------- small multiples: each bloc over time ----------
  function renderBlocs() {
    const box = document.getElementById("blocs");
    const ks = KS.filter((k) => k !== 18);
    const w = width(box), cols = w < 560 ? 2 : 3, rows = Math.ceil(BLOCS.length / cols);
    const pw = w / cols, ph = 190, m = { t: 26, r: 12, b: 34, l: 40 };
    const svg = newSvg(box, w, ph * rows);
    const vals = BLOCS.flatMap((b, bi) => ks.flatMap((k) => [D.national[k].b[bi], ...state.sel.map((id) => row(k, id)?.b?.[bi])]))
      .filter((v) => v != null);
    const y = d3.scaleLinear().domain([0, Math.min(100, Math.ceil((d3.max(vals) || 10) / 10) * 10)]).range([ph - m.b, m.t]);
    const x = d3.scalePoint().domain(ks).range([m.l, pw - m.r]).padding(0.2);
    const line = d3.line().defined((p) => p.v != null).x((p) => x(p.k)).y((p) => y(p.v));
    const listsIn = (k, bi) => D.lists[k].filter((l) => l.b === BLOCS[bi]).map((l) => l.n || `סימול ${l.s}`);

    BLOCS.forEach((b, bi) => {
      const col = cols - 1 - (bi % cols); // right-to-left reading order: first bloc top-right
      const g = svg.append("g").attr("transform", `translate(${col * pw},${Math.floor(bi / cols) * ph})`);
      const tg = g.append("g").attr("transform", `translate(${pw - m.r},14)`);
      tg.append("rect").attr("x", -10).attr("y", -9).attr("width", 10).attr("height", 10).attr("rx", 2).attr("fill", BLOC_COLORS[bi]);
      tg.append("text").attr("x", -16).attr("text-anchor", "end").attr("class", "panel-title").text(b);
      g.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
        .call(d3.axisLeft(y).ticks(4).tickSize(-(pw - m.l - m.r)).tickFormat(""));
      g.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => d + "%"));
      g.append("g").attr("class", "axis").attr("transform", `translate(0,${ph - m.b})`)
        .call(d3.axisBottom(x).tickValues(ks.filter((k, i) => i % 2 === 0)).tickFormat(eLabel));
      g.append("path").datum(ks.map((k) => ({ k, v: D.national[k].b[bi] }))).attr("d", line)
        .attr("fill", "none").attr("stroke", NAT).attr("stroke-width", 1.6).attr("stroke-dasharray", "5 4");
      state.sel.forEach((id, i) => {
        const pts = ks.map((k) => ({ k, v: row(k, id)?.b?.[bi] ?? null }));
        g.append("path").datum(pts).attr("d", line).attr("fill", "none").attr("stroke", SEL_COLORS[i]).attr("stroke-width", 2);
        pts.filter((p) => p.v != null).forEach((p) => {
          g.append("path").attr("class", "pt").attr("d", symbolPath(i, 36)).attr("transform", `translate(${x(p.k)},${y(p.v)})`)
            .attr("fill", SEL_COLORS[i]).attr("stroke", "#fff")
            .on("mousemove", (e) => showTip(e, `<b>${nameOf(id)}: ${b}, ${eLabel(p.k)}</b>${pct(p.v)} <span class="muted">(ארצי ${pct(D.national[p.k].b[bi])})</span><br><span class="muted">רשימות בגוש: ${listsIn(p.k, bi).join(", ") || "ללא"}</span>`))
            .on("mouseleave", hideTip);
        });
      });
    });
  }

  // ---------- strip plot: invalid votes ----------
  function renderInvalid() {
    const box = document.getElementById("invalid");
    const w = width(box), h = 380, m = { t: 30, r: 90, b: 48, l: 52 };
    const svg = newSvg(box, w, h);
    const x = d3.scaleBand().domain(KS).range([m.l, w - m.r]).padding(0.15);
    const y = d3.scaleLinear().domain([0, INVALID_CAP]).range([h - m.b, m.t]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(8).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(8).tickFormat((d) => d + "%"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickFormat(eLabel));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 8).attr("text-anchor", "middle").text("מערכת בחירות");
    svg.append("text").attr("class", "axis-title").attr("transform", `translate(12,${(m.t + h - m.b) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").text("שיעור קולות פסולים (%)");

    const cx = (k) => x(k) + x.bandwidth() / 2;
    KS.forEach((k) => {
      const rs = [...rowsByK.get(k).values()].filter((r) => r.ip != null && passes(r.id));
      const shown = rs.filter((r) => r.ip <= INVALID_CAP);
      svg.append("g").selectAll("circle").data(shown).join("circle")
        .attr("cx", (r) => cx(k) + hash(r.id + "-" + k) * x.bandwidth() * 0.8)
        .attr("cy", (r) => y(r.ip)).attr("r", 1.9).attr("fill", DOT_GRAY).attr("opacity", 0.38)
        .on("mousemove", (e, r) => showTip(e, `<b>${nameOf(r.id)}, ${eLabel(k)}</b>פסולים: ${fmt1(r.ip)}%<br><span class="muted">לחיצה: הוספה/הסרה</span>`))
        .on("mouseleave", hideTip).attr("class", "clickable").on("click", (e, r) => toggleSel(r.id));
      const med = d3.median(rs, (r) => r.ip);
      if (med != null) svg.append("line").attr("x1", x(k)).attr("x2", x(k) + x.bandwidth()).attr("y1", y(med)).attr("y2", y(med))
        .attr("stroke", "#0b0b0b").attr("stroke-width", 2.5)
        .on("mousemove", (e) => showTip(e, `<b>${eLabel(k)}</b>חציון: ${fmt1(med)}%<br>יישובים: ${rs.length}`)).on("mouseleave", hideTip);
      const over = rs.length - shown.length;
      svg.append("text").attr("x", cx(k)).attr("y", m.t - 10).attr("text-anchor", "middle").attr("class", "axis-title")
        .text(`${over} חריגים`);
    });

    const labels = [];
    state.sel.forEach((id, i) => {
      const pts = KS.map((k) => ({ k, v: row(k, id)?.ip ?? null })).filter((p) => p.v != null);
      const yy = (v) => y(Math.min(v, INVALID_CAP));
      svg.append("path").datum(pts).attr("d", d3.line().x((p) => cx(p.k)).y((p) => yy(p.v)))
        .attr("fill", "none").attr("stroke", SEL_COLORS[i]).attr("stroke-width", 1.8);
      pts.forEach((p) => svg.append("path").attr("d", symbolPath(i, 90)).attr("transform", `translate(${cx(p.k)},${yy(p.v)})`)
        .attr("fill", SEL_COLORS[i]).attr("stroke", "#fff")
        .on("mousemove", (e) => showTip(e, `<b>${nameOf(id)}, ${eLabel(p.k)}</b>פסולים: ${fmt1(p.v)}%${p.v > INVALID_CAP ? " (מעל הציר)" : ""}`))
        .on("mouseleave", hideTip));
      if (pts.length) labels.push({ text: nameOf(id), y: yy(pts[pts.length - 1].v) });
    });
    spreadLabels(labels, 15).forEach((l) => svg.append("text").attr("x", w - m.r + 8).attr("y", l.y).attr("dy", "0.35em")
      .attr("text-anchor", "start").attr("class", "direct-label").text(l.text));
  }

  // ---------- scatter: correlation ----------
  function pearson(xs, ys) {
    const mx = d3.mean(xs), my = d3.mean(ys);
    let num = 0, dx = 0, dy = 0;
    xs.forEach((v, i) => { num += (v - mx) * (ys[i] - my); dx += (v - mx) ** 2; dy += (ys[i] - my) ** 2; });
    return num / Math.sqrt(dx * dy);
  }
  function ranks(a) {
    const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
    const r = new Array(a.length);
    for (let i = 0; i < idx.length;) {
      let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (let t = i; t <= j; t++) r[idx[t][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  }

  function renderScatter() {
    const xv = X_VARS[state.sx];
    if (!xv.ks.includes(state.se)) state.se = xv.ks.includes(state.k) ? state.k : xv.ks[xv.ks.length - 1];
    d3.select("#sx").property("value", state.sx);
    d3.select("#sy").property("value", state.sy);
    d3.select("#se").selectAll("option").data(xv.ks).join("option").attr("value", (k) => k).text(eLabel);
    d3.select("#se").property("value", state.se);

    const k = state.se;
    const getX = (r) => (state.sx === "c" ? locs[r.id].c : r[state.sx]);
    const getY = (r) => (state.sy === "t" ? r.t : r.b?.[+state.sy.slice(1)]);
    const pts = [...rowsByK.get(k).values()].filter((r) => passes(r.id)).map((r) => ({ r, id: r.id, xv: getX(r), yv: getY(r) }))
      .filter((p) => p.xv != null && p.yv != null);
    const yLabel = state.sy === "t" ? "שיעור הצבעה (%)" : `% תמיכה בגוש ${BLOCS[+state.sy.slice(1)]}`;

    const note = [];
    if (k !== state.k) note.push(`שימו לב: הגרף מציג את בחירות ${eLabel(k)}, כי מערכת הבחירות כאן נבחרת בנפרד מהסרגל העליון (${eLabel(state.k)}).`);
    if (state.sx === "c" && k !== 24 && k !== 25) note.push("האשכול הוא נתון 2021, ולכן יש פער שנים מול מערכת הבחירות שנבחרה.");
    if (["bag", "ub", "dr"].includes(state.sx)) note.push("מדדי החינוך לפי מהדורת הלמ״ס של אותה שנה (2020-2022).");
    if (["inc", "deg"].includes(state.sx)) note.push("הכנסה ותואר הם נתוני 2021 ברמת רשות עירונית.");
    d3.select("#scatter-note").text(note.join(" "));

    const box = document.getElementById("scatter");
    const w = width(box), h = 420, m = { t: 20, r: 24, b: 52, l: 60 };
    const svg = newSvg(box, w, h);
    if (pts.length < 3) { d3.select("#scatter-stat").text(""); message("#scatter", "אין מספיק נתונים לשילוב שנבחר."); return; }
    const jitter = (p) => (xv.ordinal ? hash(p.id) * 0.5 : 0);
    const x = d3.scaleLinear().domain(d3.extent(pts, (p) => p.xv)).nice().range([m.l, w - m.r]);
    if (xv.ordinal) x.domain([0.5, 10.5]);
    const y = d3.scaleLinear().domain(d3.extent(pts, (p) => p.yv)).nice().range([h - m.b, m.t]);
    const size = d3.scaleSqrt().domain([0, d3.max(pts, (p) => p.r.vo)]).range([2, 12]);

    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(6).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`)
      .call(xv.ordinal ? d3.axisBottom(x).tickValues(d3.range(1, 11)).tickFormat(d3.format("d")) : d3.axisBottom(x).ticks(7));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 8).attr("text-anchor", "middle").text(xv.label);
    svg.append("text").attr("class", "axis-title").attr("transform", `translate(14,${(m.t + h - m.b) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").text(`${yLabel}, ${eLabel(k)}`);

    const brushed = state.brushed;
    const dots = svg.append("g").selectAll("circle").data([...pts].sort((a, b) => b.r.vo - a.r.vo)).join("circle")
      .attr("cx", (p) => x(p.xv + jitter(p))).attr("cy", (p) => y(p.yv)).attr("r", (p) => size(p.r.vo))
      .attr("fill", "#2a78d6").attr("fill-opacity", (p) => (brushed && !brushed.has(p.id) ? 0.08 : 0.45))
      .attr("stroke", "#fff").attr("stroke-width", 0.6)
      .on("mousemove", (e, p) => showTip(e, `<b>${nameOf(p.id)}</b>${xv.label}: ${xv.fmt(p.xv)}<br>${yLabel}: ${fmt1(p.yv)}<br><span class="muted">מצביעים: ${fmtInt(p.r.vo)}</span>`))
      .on("mouseleave", hideTip);

    // trend line + correlation (Pearson for quantitative X, Spearman for the ordinal cluster)
    const xs = pts.map((p) => p.xv), ys = pts.map((p) => p.yv);
    const mx = d3.mean(xs), my = d3.mean(ys);
    const slope = d3.sum(xs, (v, i) => (v - mx) * (ys[i] - my)) / d3.sum(xs, (v) => (v - mx) ** 2);
    const [x0, x1] = d3.extent(xs);
    svg.append("line").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(my + slope * (x0 - mx))).attr("y2", y(my + slope * (x1 - mx)))
      .attr("stroke", "#0b0b0b").attr("stroke-width", 1.6).attr("stroke-dasharray", "6 4");
    const stat = xv.ordinal
      ? `מתאם ספירמן (האשכול הוא סדר ולא כמות): <span dir="ltr">ρ = ${pearson(ranks(xs), ranks(ys)).toFixed(2)}</span>`
      : `מתאם פירסון: <span dir="ltr">r = ${pearson(xs, ys).toFixed(2)}</span>`;
    d3.select("#scatter-stat").html(`${stat} &nbsp;·&nbsp; מספר יישובים: <span dir="ltr">n = ${fmtInt(pts.length)}</span>`);

    state.sel.forEach((id, i) => {
      const p = pts.find((q) => q.id === id);
      if (!p) return;
      svg.append("path").attr("d", symbolPath(i, 120)).attr("transform", `translate(${x(p.xv + jitter(p))},${y(p.yv)})`)
        .attr("fill", SEL_COLORS[i]).attr("stroke", "#fff").attr("stroke-width", 1.5);
      svg.append("text").attr("x", x(p.xv + jitter(p)) - 9).attr("y", y(p.yv) + 4).attr("text-anchor", "end")
        .attr("class", "direct-label").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3).text(nameOf(id));
    });

    const brush = d3.brush().extent([[m.l, m.t], [w - m.r, h - m.b]]).on("end", (e) => {
      if (!e.sourceEvent) return;
      if (!e.selection) { state.brushed = null; }
      else {
        const [[a, b], [c, d]] = e.selection;
        state.brushed = new Set(pts.filter((p) => {
          const px = x(p.xv + jitter(p)), py = y(p.yv);
          return px >= a && px <= c && py >= b && py <= d;
        }).map((p) => p.id));
      }
      renderMap(); renderBrushInfo();
      dots.attr("fill-opacity", (p) => (state.brushed && !state.brushed.has(p.id) ? 0.08 : 0.45));
    });
    svg.insert("g", ":first-child").attr("class", "brush").call(brush);
    renderBrushInfo();
  }

  function renderBrushInfo() {
    const el = d3.select("#brush-info");
    if (!state.brushed) { el.text("טיפ: גררו מלבן על הגרף כדי לסמן יישובים ולראות אותם במפה. לחיצה מחוץ לסימון מבטלת אותו."); return; }
    const names = [...state.brushed].map(nameOf).sort((a, b) => a.localeCompare(b, "he"));
    el.text(`סומנו ${names.length} יישובים (מודגשים במפה): ${names.slice(0, 12).join(", ")}${names.length > 12 ? "…" : ""}`);
  }

  // ---------- orchestration ----------
  function renderAll() {
    renderChips(); renderClusterFilter(); renderMap(); renderDot(); renderTurnout(); renderBlocs(); renderInvalid(); renderScatter();
    writeUrl();
  }

  fetch("data/dashboard.json").then((r) => r.json()).then((data) => {
    D = data;
    BLOCS = D.meta.blocs;
    ELECTIONS = D.meta.elections;
    KS = ELECTIONS.map((e) => e.k);
    locs = D.localities;
    rowsByK = new Map(KS.map((k) => [k, new Map()]));
    D.rows.forEach((r) => rowsByK.get(r.k).set(r.id, r));
    readUrl();
    initControls();
    initClusterFilter();
    renderAll();
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(renderAll, 150); });
    document.body.dataset.ready = "1";
  }).catch((err) => {
    document.querySelector("main").innerHTML = `<p class="note">שגיאה בטעינת הנתונים: ${err.message}</p>`;
  });
})();
