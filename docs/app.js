/* Election patterns dashboard. D3 v7. Data: data/dashboard.json (built by site_build/prepare_site_data.py). */
(() => {
  "use strict";

  // Isolate numerical text in RTL UI, including SVG labels and native select options.
  const isolate = v=> "\u2066"+v+"\u2069";

  // ---------- encoding constants (single source for every chart) ----------
  // hue is reserved for the selected localities only (identity), always paired with a shape and a label.
  // blocs are identified by name, so they get no hue of their own; the map ramp uses a hue no locality uses.
  const SEL_COLORS = ["#2a78d6", "#eb6834", "#1baf7a"];            // validated all-pairs for colour-blind readers
  const SEL_SYMBOLS = [d3.symbolCircle, d3.symbolSquare, d3.symbolTriangle];
  const NAT = "#6b6b68";
  const NULL_FILL = "#d9d9d6";
  const DOT_GRAY = "#9a9a96";
  const SCATTER_FILL = "#6b6b68";                                   // neutral: hue stays reserved for selected localities
  const MAX_SEL = 3;
  const INVALID_CAP = 4;
  const DEFAULT = { k: 25, sel: ["4000", "6100", "2710"], bloc: 0, sx: "inc", sy: "t" };
  // shared filter: socio-economic cluster 1-10 + "none" (no cluster). Default = all, consistent with every chart.
  const CLUSTERS = [...Array.from({ length: 10 }, (_, i) => String(i + 1)), "none"];

  const X_VARS = {
    inc: { label: "הכנסה חודשית ממוצעת לנפש (₪, 2021)", ks: [24, 25], fmt: d3.format(",.0f") },
    deg: { label: `שיעור בעלי תואר אקדמי בגילי ${isolate("27-54")} (%, 2021)`, ks: [24, 25], fmt: d3.format(".1f") },
    bag: { label: "שיעור הזכאות לבגרות בקרב תלמידי י״ב (%)", ks: [23, 24, 25], fmt: d3.format(".1f") },
    ub: { label: "בגרות בסף האוניברסיטאות בקרב תלמידי י״ב (%)", ks: [23, 24, 25], fmt: d3.format(".1f") },
    dr: { label: "שיעור נשירה בכיתות ז׳-י״ב (%)", ks: [23, 24, 25], fmt: d3.format(".2f") },
    c: { label: `אשכול חברתי-כלכלי (2021, ${isolate("1-10")})`, ks: [18, 19, 20, 21, 22, 23, 24, 25], fmt: d3.format("d"), ordinal: true },
  };

  // Definitions are shown on demand; they do not take up chart space.
  const TERMS = {
    bloc:["גוש פוליטי","קבוצה של רשימות פוליטיות ששויכו יחד לצורך ההשוואה."],
    turnout:["שיעור הצבעה","מספר המצביעים חלקי מספר בעלי זכות הבחירה, כפול 100. לדוגמה, 600 מצביעים מתוך 1,000 בעלי זכות בחירה הם 60%."],
    envelopes:["מעטפות חיצוניות","קולות שנאספו בהצבעה שאינה משויכת ליישוב בנתוני הפרויקט. לכן הם לא נכללים בהשוואה בין היישובים או בקו הארצי המוצג."],
    valid:["קולות כשרים","קולות שאושרו בספירה ונכללים בתוצאות הרשימות. שיעור התמיכה בגוש מחושב מתוך הקולות הכשרים, ולא מכלל בעלי זכות הבחירה."],
    invalid:["קולות פסולים","קולות שלא אושרו בספירה. שיעור הקולות הפסולים הוא מספר הקולות הפסולים חלקי כלל הקולות שהוטלו, כפול 100."],
    median:["חציון","הערך האמצעי לאחר שמסדרים את הערכים מהקטן לגדול. כשיש מספר זוגי של ערכים, מחשבים את ממוצע שני הערכים האמצעיים. כאן נמדד חציון בין היישובים בסינון, ללא שקלול גודלם, וכולל גם ערכים מעל 4% בטווח הממוקד."],
    correlation:["מתאם","מדד המתאר את הכיוון והעוצמה של קשר בין שני משתנים. ערך חיובי מעיד על נטייה לעלות יחד, ושלילי על נטייה להשתנות בכיוונים מנוגדים. מתאם אינו מוכיח סיבתיות."],
    pearson:["מתאם פירסון","מודד קשר ליניארי בין שני משתנים כמותיים, בטווח שבין ⁦-1⁩ ל-⁦+1⁩. ערך קרוב ל-1 מצביע על קשר ליניארי חיובי חזק, ערך קרוב ל-⁦-1⁩ על קשר שלילי חזק, ו-0 על היעדר קשר ליניארי. אם אחד המשתנים קבוע, המתאם אינו מוגדר."],
    spearman:["מתאם ספירמן","מודד קשר לפי דירוג הערכים ולא לפי גודלם המקורי, בטווח שבין ⁦-1⁩ ל-⁦+1⁩. מתאים גם לערכים שמציינים סדר או דירוג, כמו אשכול חברתי-כלכלי. אם כל הערכים באחד המשתנים זהים, המתאם אינו מוגדר."],
    trend:["קו מגמה ליניארי","קו ישר המותאם לנקודות ומציג את הכיוון הכללי של הקשר. הקו מוארך עד שולי הגרף, גם מעבר לטווח הנתונים. הוא אינו מוכיח סיבתיות. כאן מוצג רק עבור שני משתנים כמותיים, מתאם מוגדר ושלוש תצפיות לפחות."],
    cluster:["אשכול חברתי-כלכלי","דירוג של הלמ״ס על סמך מדדים כגון הכנסה, השכלה ותעסוקה. 1 הוא האשכול הנמוך ביותר ו-10 הגבוה ביותר. כאן נעשה שימוש בדירוג לשנת 2021."],
    inc:["הכנסה חודשית ממוצעת לנפש","הכנסה חודשית ממוצעת לנפש בשקלים לפי נתוני הלמ״ס לשנת 2021 ברמת הרשות המקומית."],
    deg:["שיעור בעלי תואר אקדמי",`אחוז בני ${isolate("27-54")} בעלי תואר אקדמי, לפי נתוני הלמ״ס לשנת 2021 ברמת הרשות המקומית.`],
    bag:["זכאות לבגרות","אחוז תלמידי כיתה י״ב הזכאים לתעודת בגרות בנתוני הלמ״ס."],
    ub:["בגרות בסף האוניברסיטאות","אחוז תלמידי כיתה י״ב שתעודת הבגרות שלהם עומדת בדרישות הסף של האוניברסיטאות."],
    dr:["שיעור נשירה","אחוז התלמידים בכיתות ז׳-י״ב שסווגו כנושרים לפי נתוני הלמ״ס."],
    c:["אשכול חברתי-כלכלי","דירוג היישוב לשנת 2021, מ-1 (הנמוך ביותר) עד 10 (הגבוה ביותר). המספר מציין את המיקום בדירוג, ולא את גודל הפער בין האשכולות. לכן משתמשים במתאם ספירמן."],
    size:["מספר המצביעים ביישוב","ככל שמספר המצביעים גדול יותר, הסימן גדול יותר. הסולם קבוע בכל התצוגות, עם גודל מינימלי לנקודות זעירות."]
  };

  // ---------- state ----------
  let D, BLOCS, ELECTIONS, KS, rowsByK, locs, BORDERS;
  const state = { ...DEFAULT, sel: [...DEFAULT.sel], slots: Object.fromEntries(DEFAULT.sel.map((id,i)=>[id,i])), drill: null, blocFocus: null, brushed: null, brushBounds: null, invalidFull: false, clusters: new Set(CLUSTERS), zoom: {}, layers: { dots: true, median: true, sel: true } };
  const tip = document.getElementById("tooltip");
  const conceptTip=document.getElementById("concept-tooltip");
  let activeConcept=null, conceptPinned=false;
  function hideConcept(){
    if(activeConcept){activeConcept.removeAttribute("aria-describedby");activeConcept.setAttribute("aria-expanded","false");}
    conceptTip.hidden=true;activeConcept=null;conceptPinned=false;
  }
  function showConcept(el,pin=false){
    const entry=TERMS[el.dataset.term];if(!entry)return;
    if(activeConcept&&activeConcept!==el)hideConcept();
    activeConcept=el;conceptPinned=pin;
    hideTip();
    conceptTip.replaceChildren();
    const title=document.createElement("b");title.textContent=entry[0];
    const body=document.createElement("span");body.textContent=entry[1];
    conceptTip.append(title,body);conceptTip.hidden=false;
    el.setAttribute("aria-describedby","concept-tooltip");el.setAttribute("aria-expanded","true");
    positionConcept();
  }
  function positionConcept(){
    if(!activeConcept)return;
    if(!activeConcept.isConnected){hideConcept();return;}
    const a=activeConcept.getBoundingClientRect(),r=conceptTip.getBoundingClientRect();
    if(a.bottom<=0||a.top>=innerHeight||a.right<=0||a.left>=innerWidth){hideConcept();return;}
    conceptTip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,a.right-r.width))+"px";
    conceptTip.style.top=Math.max(8,Math.min(innerHeight-r.height-8,a.bottom+8+r.height>innerHeight?a.top-r.height-8:a.bottom+8))+"px";
  }
  function initConceptHelp(){
    const find=e=>e.target instanceof Element?e.target.closest(".term-help"):null;
    document.addEventListener("pointerover",e=>{const el=find(e);if(el&&e.pointerType!=="touch"&&!(e.relatedTarget instanceof Node&&el.contains(e.relatedTarget))&&(!conceptPinned||activeConcept!==el))showConcept(el);});
    document.addEventListener("pointerout",e=>{const el=find(e);if(el&&el===activeConcept&&!conceptPinned&&!(e.relatedTarget instanceof Node&&el.contains(e.relatedTarget)))hideConcept();});
    document.addEventListener("focusin",e=>{const el=find(e);if(el)showConcept(el,activeConcept===el&&conceptPinned);});
    document.addEventListener("focusout",e=>{if(find(e)===activeConcept)hideConcept();});
    document.addEventListener("click",e=>{const el=find(e);if(el){if(el===activeConcept&&conceptPinned)hideConcept();else showConcept(el,true);}else hideConcept();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&activeConcept){hideConcept();e.preventDefault();e.stopPropagation();}},true);
    window.addEventListener("scroll",positionConcept,{passive:true});
    window.addEventListener("resize",hideConcept);
  }
  const fmt1 = d3.format(".1f");
  const fmtInt = d3.format(",");

  // ---------- helpers ----------
  const eLabel = (k) => ELECTIONS.find((e) => e.k === k).label;
  const row = (k, id) => rowsByK.get(k)?.get(id) || null;
  const nameOf = (id) => locs[id]?.n || id;
  const selIndex = (id) => state.sel.indexOf(id);
  const colorIndex = (id) => state.slots[id];
  const exactPct = (v, digits=2) => {
    if(v==null||!Number.isFinite(v))return "אין נתון";
    if(v>0&&v<10**(-digits))return `פחות מ-${10**(-digits)}%`;
    return d3.format(`.${digits}~f`)(v)+"%";
  };
  const pct = (v) => exactPct(v,2);
  const width = (el) => Math.max(280, el.clientWidth);
  const hasCoords = (id) => Number.isFinite(locs[id]?.lon) && Number.isFinite(locs[id]?.lat);
  const resetBrush = () => { state.brushed = null; state.brushBounds = null; };
  const validNumber = (v) => typeof v === "number" && Number.isFinite(v);
  // Enlarge a constant axis, without inventing observations.
  function padDomain(values, minimum = null) {
    const [lo, hi] = d3.extent(values);
    if (lo !== hi) return [lo, hi];
    const pad = Math.max(0.5, Math.abs(lo) * 0.02);
    return [minimum == null ? lo - pad : Math.max(minimum, lo - pad), hi + pad];
  }

  function hash(str) { // deterministic jitter so dots do not jump between renders
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 1000) / 1000 - 0.5;
  }

  function showTip(event, html) {
    if(activeConcept)hideConcept();
    scatterPinned=false; tip.classList.remove("pinned");
    tip.innerHTML = html;
    tip.hidden = false;
    const pad = 14, r = tip.getBoundingClientRect();
    const anchor=event.currentTarget?.getBoundingClientRect?.();
    const px=Number.isFinite(event.clientX)?event.clientX:anchor?(anchor.left+anchor.right)/2:window.innerWidth/2;
    const py=Number.isFinite(event.clientY)?event.clientY:anchor?(anchor.top+anchor.bottom)/2:window.innerHeight/2;
    let x=px+pad,y=py+pad;
    if (x+r.width>window.innerWidth)x=px-r.width-pad;
    if (y+r.height>window.innerHeight)y=py-r.height-pad;
    tip.style.left = Math.max(8,Math.min(window.innerWidth-r.width-8,x)) + "px";
    tip.style.top = Math.max(8,Math.min(window.innerHeight-r.height-8,y)) + "px";
  }
  let scatterPinned=false;
  const hideTip = () => { tip.hidden = true; scatterPinned=false; tip.classList.remove("pinned"); };
  const leaveScatterTip=()=>{if(!scatterPinned)hideTip();};

  function symbolPath(i, size) { return d3.symbol(SEL_SYMBOLS[i], size)(); }

  function newSvg(container, w, h) {
    const el = d3.select(container);
    el.selectAll("*").remove();
    return el.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("width", w).attr("height", h);
  }

  // Persist scale and the fractional centre of the chart. Recompute the
  // pixel transform for each new SVG and constrain it to the new dimensions.
  const zoomKeys = ["map", "dot", "dot-lists-chart"];
  let zoomUrlTimer; // dragging fires many zoom events; write the URL once they settle
  function addZoom(box, svg, key, zoom, place) {
    let ready = false;
    const ext = zoom.extent().call(svg.node()), [[x0,y0],[x1,y1]] = ext;
    const [minK,maxK] = zoom.scaleExtent();
    const midX = (x0+x1)/2, midY = (y0+y1)/2;
    const bar = d3.select(box).insert("div", ":first-child").attr("class", "zoom-ctl");
    const btn = (txt, label, fn) => bar.append("button").attr("type", "button").attr("class", "btn-ghost")
      .attr("aria-label", label).attr("title", label).text(txt).on("click", fn);
    const plus = btn("+", "הגדלה", () => svg.interrupt().transition().duration(180).call(zoom.scaleBy, 1.8));
    const minus = btn("−", "הקטנה", () => svg.interrupt().transition().duration(180).call(zoom.scaleBy, 1/1.8));
    const reset = btn("איפוס זום", "איפוס זום", () => svg.interrupt().transition().duration(180).call(zoom.transform, d3.zoomIdentity));
    bar.append("span").attr("class", "note").text("Ctrl + גלגלת לזום · גרירה להזזה");
    zoom.filter((e) => e.type === "wheel" ? e.ctrlKey : !e.button && e.type !== "dblclick")
      .on("zoom", (e) => {
        const t = e.transform, k = t.k;
        if (Math.abs(k-1)<1e-8 && Math.abs(t.x)<1e-7 && Math.abs(t.y)<1e-7) delete state.zoom[key];
        else state.zoom[key] = { k, cx: (t.invertX(midX)-x0)/(x1-x0), cy: (t.invertY(midY)-y0)/(y1-y0) };
        plus.property("disabled", k >= maxK-1e-7);
        minus.property("disabled", k <= minK+1e-7);
        reset.property("disabled", !state.zoom[key]);
        place(t);
      }).on("end", () => { if (ready) { clearTimeout(zoomUrlTimer); zoomUrlTimer = setTimeout(writeUrl, 150); } });
    svg.call(zoom).on("dblclick.zoom", null);
    const saved = state.zoom[key];
    let t = d3.zoomIdentity;
    if (saved) {
      const k=Math.max(minK,Math.min(maxK,saved.k));
      t=d3.zoomIdentity.translate(midX-k*(x0+saved.cx*(x1-x0)),midY-k*(y0+saved.cy*(y1-y0))).scale(k);
      t=zoom.constrain()(t,ext,zoom.translateExtent());
    }
    svg.call(zoom.transform,t); ready=true;
  }

  // Measure the real labels, then choose non-overlapping placements and
  // connect labels that have moved to their point. Never alter data coordinates.
  function layoutPointLabels(labels, leaders, position, w, h, bounds = {}) {
    const left=bounds.left??5, right=bounds.right??w-5, top=bounds.top??5, bottom=bounds.bottom??h-5;
    const occupied=[], points=[];
    labels.each(function(d) { const [x,y]=position(d); if(x>=left&&x<=right&&y>=top&&y<=bottom) points.push([x,y]); });
    labels.each(function(d,i) {
      const node=this, label=d3.select(node), line=leaders.filter((_,j)=>j===i);
      const [x,y]=position(d);
      const visible=x>=left&&x<=right&&y>=top&&y<=bottom;
      label.attr("display",visible?null:"none"); line.attr("display",visible?null:"none");
      if(!visible) return;
      label.attr("x",0).attr("y",0).attr("text-anchor","start");
      const bb=node.getBBox(), tw=bb.width, th=bb.height;
      const fits=(r)=>r.x>=left&&r.y>=top&&r.x+tw<=right&&r.y+th<=bottom;
      const overlaps=(r,q)=>r.x<q.x+q.w+4&&r.x+tw+4>q.x&&r.y<q.y+q.h+3&&r.y+th+3>q.y;
      let candidates=[];
      for(const dy of [0,-19,19,-38,38,-57,57,-76,76]) for(const side of [-1,1]) {
        const xx=side<0?x-11-tw:x+11, yy=y+dy-th/2;
        candidates.push({x:xx,y:yy});
      }
      for(const dy of [-19,19,-38,38,-57,57,-76,76]) candidates.push({x:Math.max(left,Math.min(right-tw,x-tw/2)),y:y+dy-th/2});
      let r=candidates.find(q=>fits(q)&&!occupied.some(z=>overlaps(q,z))&&!points.some(([px,py])=>px>q.x-4&&px<q.x+tw+4&&py>q.y-4&&py<q.y+th+4));
      if(!r) r=candidates.find(q=>fits(q)&&!occupied.some(z=>overlaps(q,z)));
      if(!r) r={x:Math.max(left,Math.min(right-tw,x-12-tw)),y:Math.max(top,Math.min(bottom-th,y-th/2))};
      occupied.push({...r,w:tw,h:th});
      label.attr("x",r.x-bb.x).attr("y",r.y-bb.y);
      line.attr("x1",x).attr("y1",y).attr("x2",Math.max(r.x,Math.min(r.x+tw,x))).attr("y2",Math.max(r.y,Math.min(r.y+th,y)));
    });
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
    const p = new URLSearchParams(location.hash.startsWith("#state=") ? location.hash.slice(7) : location.search);
    if (p.has("e") && KS.includes(+p.get("e"))) state.k = +p.get("e");
    if (p.has("sel")) state.sel = [...new Set(p.get("sel").split(",").filter((id) => Object.hasOwn(locs,id)))].slice(0, MAX_SEL);
    const rawSlots=p.get("slots"), slots=rawSlots?rawSlots.split(",").map(Number):[];
    const validSlots=!!rawSlots&&/^[0-2](,[0-2])*$/.test(rawSlots)&&slots.length===state.sel.length&&slots.every(v=>Number.isInteger(v)&&v>=0&&v<MAX_SEL)&&new Set(slots).size===slots.length;
    state.slots=Object.fromEntries(state.sel.map((id,i)=>[id,validSlots?slots[i]:i]));
    if (p.has("bloc") && Number.isInteger(+p.get("bloc"))) state.bloc = Math.min(BLOCS.length - 1, Math.max(0, +p.get("bloc")));
    if (p.has("x") && Object.hasOwn(X_VARS, p.get("x"))) state.sx = p.get("x");
    if (p.get("y") === "t" || BLOCS.some((_, i) => p.get("y") === "b" + i)) state.sy = p.get("y");
    if (p.has("drill") && Number.isInteger(+p.get("drill")) && +p.get("drill") >= 0 && +p.get("drill") < BLOCS.length) state.drill = +p.get("drill");
    if (p.has("cl")) state.clusters = new Set(p.get("cl").replace(/\bnull\b/g, "none").split(",").filter((c) => CLUSTERS.includes(c)));
    state.invalidFull = p.get("ifull") === "1";
    if (/^[01]{3,4}$/.test(p.get("lay") || "")) { const bits=p.get("lay"); ["dots","median","sel"].forEach((key,i)=>state.layers[key]=bits[i===2?bits.length-1:i]==="1"); }
    zoomKeys.forEach((key,i)=>{
      const a=(p.get("z"+i)||"").split(",").map(Number);
      if(a.length===3&&a.every(Number.isFinite)&&a[0]>=1&&a[0]<=50&&a[1]>=0&&a[1]<=1&&a[2]>=0&&a[2]<=1)
        state.zoom[key]={k:a[0],cx:a[1],cy:a[2]};
    });
    if (p.has("br")) {
      const a = p.get("br").split(",").map(Number);
      if (a.length === 4 && a.every(Number.isFinite) && a[0] < a[2] && a[1] < a[3]) state.brushBounds = a;
    }
  }
  function writeUrl() {
    const p = new URLSearchParams({ e: state.k, sel: state.sel.join(","), bloc: state.bloc, x: state.sx, y: state.sy });
    if(state.sel.some((id,i)=>colorIndex(id)!==i)) p.set("slots",state.sel.map(colorIndex).join(","));
    if (state.drill != null) p.set("drill", state.drill);
    if (state.clusters.size !== CLUSTERS.length) p.set("cl", [...state.clusters].join(","));
    if (state.invalidFull) p.set("ifull", "1");
    const layerBits=["dots","median","sel"].map(key=>state.layers[key]?"1":"0").join("");
    if(layerBits!=="111") p.set("lay",layerBits);
    zoomKeys.forEach((key,i)=>{const z=state.zoom[key];if(z)p.set("z"+i,[z.k,z.cx,z.cy].map(v=>+v.toPrecision(10)).join(","));});
    if (state.brushBounds) p.set("br", state.brushBounds.map((v) => +v.toPrecision(12)).join(","));
    try { history.replaceState(null, "", "?" + p.toString()); }
    catch (e) { location.hash = "state=" + p.toString(); }
  }

  // ---------- shared cluster filter ----------
  const clusterKey = (id) => (locs[id]?.c == null ? "none" : String(locs[id].c));
  const passes = (id) => state.clusters.has(clusterKey(id));
  const clusterLabel = (c) => (c === "none" ? "ללא אשכול (אין נתון)" : c === "1" ? "אשכול 1 (הנמוך ביותר)" : c === "10" ? "אשכול 10 (הגבוה ביותר)" : `אשכול ${c}`);

  function initClusterFilter() {
    const box = d3.select("#cluster-options");
    const opt = box.selectAll("label").data(CLUSTERS).join("label").attr("class", "check");
    opt.append("input").attr("type", "checkbox").attr("value", (c) => c)
      .on("change", function (e, c) {
        if (this.checked) state.clusters.add(c); else state.clusters.delete(c);
        resetBrush(); renderAll();
      });
    opt.append("span").text(clusterLabel);
    d3.select("#cluster-all").on("change", function () {
      state.clusters = this.checked ? new Set(CLUSTERS) : new Set();
      resetBrush(); renderAll();
    });
  }
  function renderClusterFilter() {
    const n = state.clusters.size, all = n === CLUSTERS.length;
    d3.selectAll("#cluster-options input").property("checked", function () { return state.clusters.has(this.value); });
    const allBox = document.getElementById("cluster-all");
    allBox.checked = all; allBox.indeterminate = n > 0 && !all;
    d3.select("#cluster-summary").text(all ? "הכל (אין סינון)" : n === 0 ? "אף אשכול (רקע מסונן)" : n <= 4 ? CLUSTERS.filter((c) => state.clusters.has(c)).map((c) => (c === "none" ? "ללא אשכול" : c)).join(", ") : `${n} מתוך ${CLUSTERS.length}`);
  }

  // ---------- selection ----------
  function toggleSel(id) {
    const i = selIndex(id);
    if (i >= 0) { state.sel.splice(i, 1); delete state.slots[id]; }
    else if (state.sel.length < MAX_SEL) {
      state.slots[id]=d3.range(MAX_SEL).find(i=>!Object.values(state.slots).includes(i));
      state.sel.push(id);
    }
    else { flashNote(`אפשר לבחור עד ${MAX_SEL} יישובים. הסירו יישוב כדי להוסיף אחר.`); return; }
    renderAll();
  }
  function flashNote(text) {
    const chips = document.getElementById("chips");
    const n = document.createElement("span");
    chips.querySelector(".flash")?.remove(); // one message at a time
    n.className = "note flash"; n.setAttribute("role", "alert"); n.textContent = text;
    chips.appendChild(n);
  }

  // ---------- controls ----------
  function initControls() {
    const sel = d3.select("#election");
    sel.selectAll("option").data(ELECTIONS).join("option").attr("value", (d) => d.k).text((d) => d.label);
    sel.property("value", state.k).on("change", function () {
      state.k = +this.value; state.drill = null;
      resetBrush();
      renderAll();
    });

    const names = Object.entries(locs).map(([id, l]) => ({ id, n: l.n })).sort((a, b) => a.n.localeCompare(b.n, "he"));
    // type-ahead instead of a 1,200-name list: nothing shows until you type, then at most 8 matches,
    // names that start with the text first. Arrow keys + Enter, or click; Escape closes.
    const byName = new Map(names.map((d) => [d.n, d.id]));
    const input = document.getElementById("loc-input");
    const list = d3.select("#loc-suggest");
    const strip = (s) => s.replace(/[״׳"'\-()]/g, " ").replace(/\s+/g, " ").trim();
    let matches = [], active = -1;
    const closeList = () => { list.attr("hidden", true).selectAll("*").remove(); input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); matches = []; active = -1; };
    input.addEventListener("selectionchange",()=>{ if(state.sel.length>=MAX_SEL) closeList(); });
    input.addEventListener("keydown",(e)=>{if(input.readOnly&&e.key!=="Tab")closeList();});
    const pick = (d) => {
      input.value = ""; closeList();
      if (selIndex(d.id) >= 0) flashNote(`${d.n} כבר נבחר.`); else toggleSel(d.id);
    };
    const drawList = () => {
      list.selectAll("*").remove();
      matches = [];
      const q = strip(input.value);
      if (!q) return closeList();
      if (state.sel.length >= MAX_SEL) {
        list.append("li").attr("class", "empty").text(`נבחרו כבר ${MAX_SEL} יישובים. הסירו אחד כדי להוסיף.`);
      } else {
        const starts = [], words = [], inside = [];
        names.forEach((d) => {
          const s = strip(d.n);
          if (s.startsWith(q)) starts.push(d);
          else if (s.includes(" " + q)) words.push(d);
          else if (s.includes(q)) inside.push(d);
        });
        const all = [...starts, ...words, ...inside];
        matches = all.slice(0, 8);
        if (!matches.length) list.append("li").attr("class", "empty").text("לא נמצא יישוב בשם הזה");
        list.selectAll("li.opt").data(matches).join("li").attr("class", "opt").attr("role", "option")
          .attr("id", (d, i) => `loc-opt-${i}`).attr("aria-selected", (d, i) => i === active)
          .classed("active", (d, i) => i === active)
          .text((d) => d.n + (selIndex(d.id) >= 0 ? " (נבחר)" : ""))
          .on("mousedown", (e, d) => { e.preventDefault(); pick(d); });
        if (all.length > matches.length) list.append("li").attr("class", "empty").text(`ועוד ${all.length - matches.length}. המשיכו להקליד כדי לצמצם.`);
      }
      list.attr("hidden", null);
      input.setAttribute("aria-expanded", "true");
    };
    input.addEventListener("input", () => { active = -1; drawList(); });
    input.addEventListener("focus", () => { if (input.value) drawList(); });
    input.addEventListener("blur", () => setTimeout(closeList, 100));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { closeList(); return; }
      if (!matches.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = active<0 ? (e.key==="ArrowDown"?0:matches.length-1) : (active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
        drawList();
        input.setAttribute("aria-activedescendant", `loc-opt-${active}`);
        document.getElementById(`loc-opt-${active}`)?.scrollIntoView({block:"nearest"});
      } else if (e.key === "Enter") {
        e.preventDefault();
        const exact = byName.get(input.value.trim());
        pick(active >= 0 ? matches[active] : exact ? { id: exact, n: input.value.trim() } : matches[0]);
      }
    });

    document.getElementById("reset").addEventListener("click", () => {
      Object.assign(state, { ...DEFAULT, sel: [], slots: {}, drill: null, brushed: null, brushBounds: null, invalidFull: false, clusters: new Set(CLUSTERS), zoom: {}, layers: { dots: true, median: true, sel: true } });
      d3.select("#election").property("value", state.k);
      input.value=""; closeList();
      renderAll();
    });

    // layer toggles of the invalid-votes chart
    d3.selectAll("#invalid-layers input").on("change", function () { state.layers[this.value] = this.checked; hideTip(); renderInvalid(); renderInvalidInsight(); writeUrl(); });
    d3.selectAll("input[name=invalid-range]").on("change", function () { state.invalidFull = this.value === "full"; hideTip(); hideConcept(); renderInvalid(); renderInvalidInsight(); writeUrl(); });

    d3.select("#brush-clear").on("click", () => { resetBrush(); renderAll(); });
    // the map is far above the scatter: jump to it to see the brushed localities (an enlarged chart would cover it)
    d3.select("#brush-to-map").on("click", () => {
      closeExpanded();
      document.getElementById("map").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });

    // real radio buttons: exactly one bloc at a time
    const bp = d3.select("#bloc-picker").selectAll("label").data(BLOCS).join("label").attr("class", "radio");
    bp.append("input").attr("type", "radio").attr("name", "bloc").attr("value", (b, i) => i)
      .on("change", (e, b) => { state.bloc = BLOCS.indexOf(b); renderAll(); });
    bp.append("span").text((b) => b);

    d3.select("#sx").selectAll("option").data(Object.entries(X_VARS)).join("option")
      .attr("value", (d) => d[0]).text((d) => d[1].label);
    d3.select("#sy").selectAll("option")
      .data([["t", "שיעור הצבעה (%)"], ...BLOCS.map((b,i)=>["b"+i,`שיעור התמיכה בגוש ${b} (%)`])])
      .join("option").attr("value", (d) => d[0]).text((d) => d[1]);
    d3.select("#sx").on("change", function () { state.sx = this.value; resetBrush(); renderAll(); });
    d3.select("#sy").on("change", function () { state.sy = this.value; resetBrush(); renderAll(); });

    const src = D.meta.sources;
    document.getElementById("src-el").href = src.elections;
    document.getElementById("src-so").href = src.socio;
    document.getElementById("src-ed").href = src.education;
  }

  function renderChips() {
    const full = state.sel.length >= MAX_SEL;
    const input=document.getElementById("loc-input");
    input.placeholder=full?"נבחרו 3 יישובים":"הקלידו שם יישוב";
    input.readOnly=full;
    input.disabled=full;
    if(full) { input.value=""; document.getElementById("loc-suggest").hidden=true; input.setAttribute("aria-expanded","false"); input.removeAttribute("aria-activedescendant"); }
    d3.select("#loc-status").text(full?"הסירו יישוב כדי להוסיף אחר.":`${state.sel.length} מתוך ${MAX_SEL} יישובים נבחרו`);
    d3.select("#election").property("value", state.k);
    d3.selectAll("#bloc-picker input").property("checked", (b, i) => i === state.bloc);
    const chips = d3.select("#chips");
    chips.selectAll("*").remove();
    if (!state.sel.length) chips.append("span").attr("class", "note").text("לא נבחרו יישובים");
    state.sel.forEach((id) => {
      const i=colorIndex(id);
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
    d3.selectAll("#bloc-picker input").property("disabled",k===18);
    // Keep selected localities visible as an explicit contextual overlay even when filtered out.
    // The fixed geography and 0-100% colour scale are retained from the latest published version.
    const pts = Object.entries(locs).filter(([id, l]) => hasCoords(id) && (passes(id) || selIndex(id) >= 0))
      .map(([id, l]) => { const r = row(k, id); return { id, l, r, v: r?.b ? r.b[bi] : null }; });
    const proj = d3.geoMercator().fitExtent([[8, 8], [w - 8, h - 8]], BORDERS);
    pts.forEach((p) => { [p.x, p.y] = proj([p.l.lon, p.l.lat]); });
    // fixed 0-100% scale for every bloc and election: the same shade always means the same %, so blocs can be compared by colour
    const color = (v) => d3.interpolatePurples(0.12 + 0.88 * (v / 100));
    const brushed = state.brushed;
    const mapTip = (e, id) => {
      const l = locs[id], r = row(k, id);
      showTip(e, `<b>${l.n}</b>${BLOCS[bi]}: ${pct(r?.b?.[bi])}<br><span class="muted">שיעור הצבעה: ${pct(r?.t)}<br>אשכול: ${l.c ?? "אין נתון"}</span>${!passes(id) ? "<br>מחוץ למסנן - מוצג כי נבחר" : ""}<br><span class="muted">לחיצה: הוספה/הסרה</span>`);
    };

    svg.append("defs").append("clipPath").attr("id", "map-clip").append("rect").attr("width", w).attr("height", h);
    const view = svg.append("g").attr("clip-path", "url(#map-clip)");
    // borders for orientation only (Natural Earth 1:10m). Israel solid, the West Bank and Gaza dashed.
    const land = view.append("g");
    const path = d3.geoPath(proj);
    land.selectAll("path").data(BORDERS.features).join("path").attr("d", path)
      .attr("fill", "#f1f0ec").attr("stroke", "#8f8d87").attr("stroke-width", 0.8)
      .attr("stroke-dasharray", (f) => (f.properties.a3 === "ISR" ? null : "3 2"))
      .attr("vector-effect", "non-scaling-stroke");

    pts.sort((a, b) => (a.v == null ? -1 : b.v == null ? 1 : a.v - b.v));
    const dots = view.append("g").selectAll("circle").data(pts).join("circle")
      .attr("class", "clickable").attr("r", 2.8)
      .attr("fill", (p) => (p.v == null ? NULL_FILL : color(p.v)))
      // one thin outline for every dot; a dark outline only marks localities brushed in the scatter (explained in the legend)
      .attr("stroke", (p) => (brushed && brushed.has(p.id) ? "#0b0b0b" : "#b9b8b3"))
      .attr("stroke-width", (p) => (brushed && brushed.has(p.id) ? 1.2 : 0.35))
      .attr("opacity", (p) => (brushed && !brushed.has(p.id) ? 0.12 : 1))
      .on("click", (e, p) => toggleSel(p.id))
      .on("mousemove", (e, p) => mapTip(e, p.id))
      .on("mouseleave", hideTip);

    // selected localities on top: the fill stays on the map's own colour scale, so they can be compared with
    // their neighbours; identity (colour + shape, as in every other chart) moves to a thick frame around it
    const selPts = state.sel.map((id) => ({ id, i:colorIndex(id), l: locs[id], v: row(k, id)?.b?.[bi] ?? null })).filter((s) => hasCoords(s.id));
    selPts.forEach((s) => { [s.x, s.y] = proj([s.l.lon, s.l.lat]); });
    const g = view.append("g");
    const leaders = g.selectAll("line").data(selPts).join("line").attr("class","point-leader")
      .attr("stroke",(s)=>SEL_COLORS[s.i]).attr("stroke-width",0.9).attr("pointer-events","none");
    const marks = g.selectAll("g.selected-map-mark").data(selPts).join("g")
      .attr("class", "clickable selected-map-mark").attr("data-id", (s) => s.id)
      .attr("opacity", (s) => (brushed && !brushed.has(s.id) ? 0.25 : 1));
    // outer edge: white, or black when the locality is also brushed in the scatter
    marks.append("path").attr("d", (s) => symbolPath(s.i, 190)).attr("fill", "#fff")
      .attr("stroke", (s) => (brushed?.has(s.id) ? "#0b0b0b" : "#fff")).attr("stroke-width", 6);
    marks.append("path").attr("class", "sel-frame").attr("d", (s) => symbolPath(s.i, 190)).attr("fill", "#fff")
      .attr("stroke", (s) => SEL_COLORS[s.i]).attr("stroke-width", 3).attr("stroke-dasharray", (s) => !passes(s.id) ? "3 2" : null);
    marks.append("path").attr("class", "sel-fill").attr("d", (s) => symbolPath(s.i, 95))
      .attr("fill", (s) => (s.v == null ? NULL_FILL : color(s.v)));
    marks.on("click", (e, s) => toggleSel(s.id))
      .on("mousemove", (e, s) => mapTip(e, s.id))
      .on("mouseleave", hideTip);
    const labs = g.selectAll("text").data(selPts).join("text").attr("text-anchor", "start")
      .attr("class", "direct-label").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
      .attr("opacity", (s) => (brushed && !brushed.has(s.id) ? 0.35 : 1)).attr("pointer-events", "none")
      .text((s) => s.l.n);

    // zoom keeps dots at their screen size, so close localities separate as you zoom in
    const place = (t) => {
      land.attr("transform", t);
      dots.attr("cx", (p) => t.applyX(p.x)).attr("cy", (p) => t.applyY(p.y));
      marks.attr("transform", (s) => `translate(${t.applyX(s.x)},${t.applyY(s.y)})`);
      layoutPointLabels(labs,leaders,s=>[t.applyX(s.x),t.applyY(s.y)],w,h);
    };
    addZoom(box, svg, "map", d3.zoom().scaleExtent([1, 20]).extent([[0, 0], [w, h]]).translateExtent([[0, 0], [w, h]]), place);

    if (!state.clusters.size) d3.select(box).append("p").attr("class", "note")
      .text(state.sel.length ? "לא נבחרו אשכולות לסינון. מוצגים רק היישובים שנבחרו להשוואה, אם יש להם נתוני מיקום." : "לא נבחרו אשכולות. בחרו אשכולות כדי להציג יישובים במפה.");
    const outside = selPts.filter((s) => !passes(s.id)).map((s) => s.l.n);
    if (outside.length && state.clusters.size) d3.select(box).append("p").attr("class", "note")
      .text(`${outside.join(", ")}: מחוץ לסינון, מוצגים לצורך השוואה.`);
    const missingCoords = state.sel.filter((id) => !hasCoords(id)).map(nameOf);
    if (missingCoords.length) d3.select(box).append("p").attr("class", "note map-missing")
      .text(`לא ניתן להציג במפה את ${missingCoords.join(", ")}: חסרים נתוני מיקום (קואורדינטות). הנתונים הזמינים מוצגים בגרפים האחרים.`);

    // legend: single-hue luminance ramp + null
    const lg = d3.select("#map-legend");
    lg.selectAll("*").remove();
    if (k === 18) {
      lg.append("span").text("ב-2009 אין סיווג לגושים. לכן כל הנקודות אפורות.");
    } else {
      const lw = 200, ls = lg.append("svg").attr("width", lw + 24).attr("height", 34);
      const grad = ls.append("defs").append("linearGradient").attr("id", "mapgrad");
      d3.range(0, 1.01, 0.1).forEach((t) => grad.append("stop").attr("offset", t).attr("stop-color", color(t * 100)));
      ls.append("rect").attr("x", 12).attr("y", 2).attr("width", lw).attr("height", 10).attr("fill", "url(#mapgrad)");
      [0, 25, 50, 75, 100].forEach((v) => {
        const xx = 12 + (lw * v) / 100;
        ls.append("line").attr("x1", xx).attr("x2", xx).attr("y1", 12).attr("y2", 16).attr("stroke", "#52514e");
        ls.append("text").attr("x", xx).attr("y", 28).attr("font-size", 10).attr("fill", "#52514e").attr("text-anchor", "middle").text(v + "%");
      });
      const top = d3.max(pts.filter((p) => passes(p.id)), (p) => p.v);
      lg.append("span").text(`אחוז התמיכה בגוש ${BLOCS[bi]}, ${isolate(eLabel(k))}.${top==null?" אין נתוני תמיכה עבור היישובים שבסינון.":" שיעור התמיכה הגבוה ביותר במפה (בסינון הנוכחי): "+isolate(pct(top))+"."}`);
      lg.append("span").html(`<span class="swatch" style="background:${NULL_FILL}"></span> אין נתון`);
    }
    if (selPts.length) {
      const it = lg.append("span").attr("class", "map-frame-key");
      it.append("svg").attr("width", 16).attr("height", 16).append("circle").attr("cx", 8).attr("cy", 8).attr("r", 6)
        .attr("fill", "none").attr("stroke", SEL_COLORS[selPts[0].i]).attr("stroke-width", 2.6);
      it.append("span").text("מסגרת עבה צבעונית = יישוב שנבחר. המילוי בתוכה לפי סולם הצבעים של המפה.");
    }
    if (brushed) {
      const b = lg.append("span").attr("class", "brush-key");
      b.append("span").attr("class", "swatch ring");
      const located = pts.filter((p) => brushed.has(p.id)).length;
      b.append("span").text(`מסגרת שחורה = ${fmtInt(located)} מתוך ${fmtInt(brushed.size)} יישובים שסומנו בתרשים הפיזור ומוצגים במפה `);
      b.append("button").attr("type", "button").attr("class", "btn-ghost").text("ביטול הסימון")
        .on("click", () => { resetBrush(); renderAll(); });
    }
  }

  // ---------- dot plot: blocs x selected localities ----------
  function dotPlot(container, cats, valueOf, catLabel, onCatClick, title) {
    const box = document.getElementById(container);
    const n = state.sel.length;
    const w = width(box);
    const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
    ctx.font="12px Arial, sans-serif";
    const labelTexts=cats.map(cat=>catLabel(cat).text);
    const maxLabel=Math.max(0,...labelTexts.map(t=>ctx.measureText(t).width));
    const right=Math.max(72,Math.min(w*0.46,maxLabel+21));
    function wrapLabel(t,limit) {
      const rows=[];let line="";
      for(const word of t.split(/\s+/)){
        if(line&&ctx.measureText(line+" "+word).width>limit){rows.push(line);line="";}
        if(ctx.measureText(word).width>limit){for(const char of word){if(line&&ctx.measureText(line+char).width>limit){rows.push(line);line="";}line+=char;}}
        else line+=(line?" ":"")+word;
      }
      if(line)rows.push(line);return rows;
    }
    const wrapped=labelTexts.map(t=>wrapLabel(t,right-15));
    const rowH=Math.max(52,Math.max(1,...wrapped.map(t=>t.length))*15+14);
    const m = { t: 26, r: right, b: 70, l: 20 };
    const h = m.t + m.b + rowH * cats.length;
    const svg = newSvg(box, w, h);
    const x0 = d3.scaleLinear().domain([0, 100]).range([m.l, w - m.r]);
    const y = (i) => m.t + rowH * i + rowH / 2;
    // X is always the real value. Symbols that would touch are stacked vertically within their row.
    if (title) svg.append("text").attr("x", w - m.r).attr("y", 14).attr("text-anchor", "end").attr("class", "axis-title").text(title);
    const clipId = `clip-${container}`;
    svg.append("defs").append("clipPath").attr("id", clipId).append("rect")
      .attr("x", m.l - 8).attr("y", 0).attr("width", w - m.r - m.l + 16).attr("height", h);
    const grid = svg.append("g").attr("class", "grid").attr("transform", `translate(0,${h - m.b})`);
    const axis = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`);
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 26)
      .attr("text-anchor", "middle").text(`אחוז מהקולות הכשרים, ${eLabel(state.k)}`);
    const plot = svg.append("g").attr("clip-path", `url(#${clipId})`);

    const spans=[], rows=[];
    cats.forEach((cat,ci)=>{
      const vals=state.sel.map((id)=>({id,i:colorIndex(id),v:valueOf(cat,id)})).filter(d=>validNumber(d.v));
      const ext=d3.extent(vals,d=>d.v), labText=catLabel(cat);
      const rg=plot.append("g").attr("class","dot-row").attr("data-row",ci);
      // Keep a faint baseline, even for one locality, to align the category.
      rg.append("line").attr("x1",m.l).attr("x2",w-m.r).attr("y1",y(ci)).attr("y2",y(ci))
        .attr("stroke","#eef1f3").attr("stroke-width",1).attr("pointer-events","none");
      if(vals.length>1)spans.push({ext,line:rg.append("line").attr("y1",y(ci)).attr("y2",y(ci))
        .attr("stroke","#c7ced3").attr("stroke-width",2.5).attr("pointer-events","none")});
      const lab=svg.append("g").attr("transform",`translate(${w-5},${y(ci)})`);
      const label=lab.append("text").attr("text-anchor","end").attr("class","direct-label")
        .attr("font-weight",onCatClick?"bold":null);
      wrapped[ci].forEach((line,j)=>label.append("tspan").attr("x",0)
        .attr("y",(j-(wrapped[ci].length-1)/2)*15+4).text(line+(j<wrapped[ci].length-1?" ":"")));
      if(onCatClick)lab.attr("role","button").attr("tabindex",0).attr("aria-label",`הרשימות בגוש ${labText.text}`)
        .attr("class","clickable dot-cat").on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onCatClick(cat);}})
        .on("click",()=>onCatClick(cat)).append("title").text("לחיצה: הרשימות בגוש");
      if(onCatClick){
        // The highlight is a box behind the text, so neither focus nor selection can cover the name.
        const bb=label.node().getBBox();
        lab.insert("rect","text").attr("class","dot-cat-bg").attr("rx",5)
          .attr("x",bb.x-6).attr("y",bb.y-4).attr("width",bb.width+12).attr("height",bb.height+8);
      }
      const stems=rg.selectAll("line.dot-stem").data(vals).join("line").attr("class","dot-stem")
        .attr("stroke",d=>SEL_COLORS[d.i]).attr("stroke-width",1.5).attr("pointer-events","none");
      const marks=rg.selectAll("path.dot-mark").data(vals).join("path").attr("class","dot-mark")
        .attr("data-id",d=>d.id).attr("data-value",d=>d.v).attr("d",d=>symbolPath(d.i,90))
        .attr("fill",d=>SEL_COLORS[d.i]).attr("stroke","#fff").attr("stroke-width",1).attr("pointer-events","none");
      const hits=rg.append("g").attr("class","dot-hits");
      rows.push({ci,vals,marks,stems,hits,label:labText.text});
    });

    function tooltipFor(group,label) {
      const lines=group.map(d=>`<div class="dot-tip-entry"><span class="dot-tip-symbol" style="color:${SEL_COLORS[d.i]}">${["●","■","▲"][d.i]}</span> ${nameOf(d.id)}: <b dir="ltr">${exactPct(d.v,2)}</b></div>`);
      return `<b>${label} · ${eLabel(state.k)}</b>${group.length>1?"<span class='muted'>"+group.length+" יישובים עם נקודות סמוכות</span>":""}${lines.join("")}`;
    }
    const LANES=[[0],[-9,9],[-16,0,16]]; // vertical offsets for 1, 2 or 3 touching symbols
    const place = (t) => {
      updateScroller(t);
      const x=t.rescaleX(x0), xMin=m.l-7, xMax=w-m.r+7;
      x.domain(x.domain().map(v=>Math.round(v*1e9)/1e9)); // float noise at the ends would drop the 0% / 100% tick
      const ticks=Math.max(3,Math.round((w-m.l-m.r)/58));
      grid.call(d3.axisBottom(x).ticks(ticks).tickSize(-(h-m.t-m.b)).tickFormat(""));
      axis.call(d3.axisBottom(x).ticks(ticks).tickFormat(d=>d3.format("~r")(d)+"%"));
      spans.forEach(s=>s.line.attr("x1",x(s.ext[0])).attr("x2",x(s.ext[1])));
      rows.forEach(({ci,vals,marks,stems,hits,label})=>{
        const base=y(ci), visible=vals.filter(d=>x(d.v)>=xMin&&x(d.v)<=xMax).sort((a,b)=>x(a.v)-x(b.v)||a.i-b.i);
        const groups=[];
        for(const d of visible){
          const last=groups.at(-1);
          if(last&&x(d.v)-x(last.at(-1).v)<=15)last.push(d);
          else groups.push([d]);
        }
        const ys=new Map(vals.map(d=>[d.id,base]));
        // Touching symbols go above/below the line, always in selection-colour order; isolated ones stay on it.
        groups.forEach(g=>[...g].sort((a,b)=>a.i-b.i).forEach((d,j)=>ys.set(d.id,base+LANES[g.length-1][j])));
        stems.attr("x1",d=>x(d.v)).attr("x2",d=>x(d.v)).attr("y1",base).attr("y2",d=>ys.get(d.id));
        marks.attr("transform",d=>`translate(${x(d.v)},${ys.get(d.id)})`);
        const gg=hits.selectAll("g.dot-overlap").data(groups,g=>g.map(d=>d.id).sort().join(",")).join(enter=>{
          const el=enter.append("g").attr("class","dot-overlap");
          el.append("rect").attr("class","dot-hit").attr("fill","transparent").attr("rx",6).attr("tabindex",0).attr("role","img")
            .on("mousemove",(e,g)=>showTip(e,tooltipFor(g,label))).on("mouseenter",(e,g)=>showTip(e,tooltipFor(g,label)))
            .on("mouseleave",hideTip).on("focus",(e,g)=>showTip(e,tooltipFor(g,label))).on("blur",hideTip)
            .on("mousedown",e=>e.preventDefault())
            .on("keydown",(e,g)=>{if(e.key==="Escape"&&!tip.hidden){hideTip();e.stopPropagation();}});
          return el;
        });
        gg.each(function(group){
          const el=d3.select(this), a=Math.max(xMin,x(group[0].v)-7), b=Math.min(xMax,x(group.at(-1).v)+7);
          const top=Math.min(...group.map(d=>ys.get(d.id)))-9, bottom=Math.max(...group.map(d=>ys.get(d.id)))+9;
          const pad=group.length>1?0:5;
          el.select(".dot-hit").datum(group).attr("data-members",group.map(d=>d.id).join(","))
            .attr("aria-label",`${label}: ${group.map(d=>nameOf(d.id)+" "+exactPct(d.v,2)).join(", ")}`)
            .attr("x",a).attr("y",top-pad).attr("width",Math.max(1,b-a)).attr("height",bottom-top+2*pad);
        });
      });
    };
    // horizontal zoom only: the rows stay put, the % axis stretches
    const ext = [[m.l, 0], [w - m.r, h]];
    const zoom = d3.zoom().scaleExtent([1, 50]).extent(ext).translateExtent(ext);
    zoom.constrain((t, e, te) => { // keep it horizontal
      const tt = d3.zoomIdentity.translate(Math.min(te[0][0] * (1 - t.k), Math.max(te[1][0] * (1 - t.k), t.x)), 0).scale(t.k);
      return tt;
    });

    // Scroll bar under the axis, shown while zoomed: the track is 0-100%, the thumb is the visible range.
    // Clicking the track jumps there; the thumb can be dragged or moved with the arrow keys.
    const trackW=w-m.r-m.l, sc=svg.append("g").attr("class","dot-scroller").attr("transform",`translate(0,${h-12})`).attr("display","none");
    sc.append("rect").attr("class","scroller-track").attr("x",m.l).attr("y",-4).attr("width",trackW).attr("height",8).attr("rx",4);
    const thumb=sc.append("rect").attr("class","scroller-thumb").attr("y",-5).attr("height",10).attr("rx",5);
    const hit=sc.append("rect").attr("class","scroller-hit").attr("x",m.l).attr("y",-11).attr("width",trackW).attr("height",22).attr("rx",5)
      .attr("fill","transparent").attr("tabindex",0).attr("role","scrollbar").attr("aria-orientation","horizontal")
      .attr("aria-label","גלילה לאורך ציר האחוזים").attr("aria-valuemin",0).attr("aria-valuemax",100);
    let scroll={k:1,f:0,tw:trackW}; // f: 0 = left end, 1 = right end
    function updateScroller(t){
      const shown=t.k>1+1e-6;
      sc.attr("display",shown?null:"none");
      if(!shown){scroll={k:1,f:0,tw:trackW};return;}
      const f=Math.max(0,Math.min(1,(m.l*(1-t.k)-t.x)/(trackW*(t.k-1)))), tw=Math.max(28,trackW/t.k);
      scroll={k:t.k,f,tw};
      thumb.attr("x",m.l+f*(trackW-tw)).attr("width",tw);
      hit.attr("aria-valuenow",Math.round(f*100));
    }
    const scrollTo=(f)=>{
      const c=Math.max(0,Math.min(1,f)), k=scroll.k;
      svg.interrupt().call(zoom.transform,d3.zoomIdentity.translate(m.l*(1-k)-c*trackW*(k-1),0).scale(k));
    };
    let grab=0;
    const dragTo=(px)=>scrollTo((px-grab-m.l)/(trackW-scroll.tw));
    hit.call(d3.drag().on("start",(e)=>{
      hideTip();
      const left=m.l+scroll.f*(trackW-scroll.tw);
      grab=e.x>=left&&e.x<=left+scroll.tw?e.x-left:scroll.tw/2;
      dragTo(e.x);
    }).on("drag",(e)=>dragTo(e.x)))
      .on("keydown",(e)=>{
        const step=0.8/Math.max(1e-6,scroll.k-1); // 80% of the visible range
        const f={ArrowLeft:scroll.f-step/4,ArrowRight:scroll.f+step/4,PageUp:scroll.f-step,PageDown:scroll.f+step,Home:0,End:1}[e.key];
        if(f==null)return;
        e.preventDefault();scrollTo(f);
      });
    addZoom(box, svg, container, zoom, place);
  }

  function renderDot() {
    const k = state.k;
    d3.select("#dot-lists").selectAll("*").remove();
    d3.select("#dot-layout").property("hidden",k===18||!state.sel.length);
    if (k === 18) return message("#dot", "ב-2009 אין סיווג לגושים. בחרו מערכת בחירות אחרת.");
    if (!state.sel.length) return message("#dot", "בחרו יישוב אחד לפחות כדי לראות את התמיכה בגושים.");
    const missing = state.sel.filter((id) => !row(k,id)?.b);
    if(missing.length===state.sel.length){
      d3.select("#dot-layout").property("hidden",true);
      return message("#dot",`אין נתונים לגושים עבור היישובים שנבחרו בבחירות ${eLabel(k)}. ניתן לבחור מערכת בחירות או יישובים אחרים.`);
    }
    dotPlot("dot", BLOCS.map((b, i) => i), (bi, id) => row(k, id)?.b?.[bi] ?? null,
      (bi) => ({ text: BLOCS[bi] }), (bi) => { state.drill = bi; delete state.zoom["dot-lists-chart"]; renderDotLists(); writeUrl(); }, null);
    selLegend(document.getElementById("dot"), false);
    if (missing.length) d3.select("#dot").append("p").attr("class", "note")
      .text(`אין נתונים ב-${eLabel(k)} עבור: ${missing.map(nameOf).join(", ")}`);
    renderDotLists();
  }

  function renderDotLists() {
    const k = state.k, bi = state.drill;
    const box = d3.select("#dot-lists");
    box.selectAll("*").remove();
    d3.selectAll("#dot .dot-cat").classed("is-open", (d, i) => i === bi).attr("aria-expanded", (d, i) => i === bi);
    if (bi == null || k === 18 || !state.sel.length) return;
    const meta = D.lists[k];
    let lists = meta.map((l, idx) => ({ ...l, idx })).filter((l) => l.b === BLOCS[bi]);
    const share = (l, id) => {
      const r = row(k, id), v = D.listVotes[k]?.[id];
      return r && v && r.va ? (100 * v[l.idx]) / r.va : null;
    };
    const totalLists=lists.length;
    lists.forEach((l) => { l.max = d3.max(state.sel, (id) => share(l, id)) ?? 0; });
    const qualifying=lists.filter(l=>l.max>=0.1).sort((a,b)=>b.max-a.max);
    lists=qualifying.slice(0,12);
    const head = box.append("div").attr("class", "drill-head");
    head.append("h3").text(`הרשימות בגוש ${BLOCS[bi]}, ${eLabel(k)}`);
    head.append("button").attr("type", "button").attr("class", "btn-ghost").text("סגירה")
      .on("click", () => { state.drill = null; renderDotLists(); writeUrl(); });
    if (!lists.length) { box.append("p").attr("class", "note").text(`אין רשימות עם 0.1% ומעלה ביישובים שנבחרו (מתוך ${totalLists} רשימות בגוש).`); return; }
    box.append("div").attr("id", "dot-lists-chart");
    dotPlot("dot-lists-chart", lists, (l, id) => share(l, id),
      (l) => ({ text: l.n ? `${l.n} (${l.s})` : `סימול ${l.s}` }), null, null);
    const omitted=totalLists-qualifying.length, limited=qualifying.length-lists.length;
    box.append("p").attr("class","note drill-list-count")
      .text(`מוצגות ${lists.length} מתוך ${totalLists} רשימות בגוש.${omitted? " "+omitted+" מתחת לסף 0.1% בכל היישובים שנבחרו (או ללא נתון).":""}${limited?" "+limited+" רשימות נוספות עברו את הסף, אך מוצגות עד 12 הגדולות ביותר.":""}`);
    if(lists.some(l=>!l.n))box.append("p").attr("class","note").text("כששם הרשימה אינו זמין בנתונים, מוצגות אותיות פתק ההצבעה (הסימול).");
    if(bi===BLOCS.length-1)box.append("p").attr("class","note").text("״אחר״ כולל רשימות שלא סווגו לגוש אחר.");
  }

  // ---------- line chart: turnout over time ----------
  // line-end labels: the locality symbol in its colour, then the name, so each label carries its own legend key
  function endLabels(svg, labels, x0, top, bottom) {
    spreadLabels(labels,16);
    if(labels.length){
      const over=labels.at(-1).y-bottom;
      if(over>0)labels.forEach(l=>l.y-=over);
      const under=top-labels[0].y;
      if(under>0)labels.forEach(l=>l.y+=under);
    }
    labels.forEach((l) => {
      const g = svg.append("g").attr("transform", `translate(${x0},${l.y})`);
      if (l.i != null) g.append("path").attr("d", symbolPath(l.i, 64)).attr("transform", "translate(6,0)").attr("fill", SEL_COLORS[l.i]).attr("stroke", "#fff");
      else g.append("line").attr("x1", 0).attr("x2", 12).attr("stroke", l.color).attr("stroke-width", 2).attr("stroke-dasharray", "4 2");
      g.append("text").attr("x", 17).attr("dy", "0.35em").attr("text-anchor", "start").attr("class", "direct-label").text(l.text);
    });
  }

  function electionHover(g,years,x,top,bottom,xMin,xMax,contents,aria){
    const positions=years.map(k=>x(k)), step=positions.length>1?Math.abs(positions[1]-positions[0]):25;
    g.append("g").attr("class","year-hover-layer").selectAll("rect").data(years).join("rect")
      .attr("class","year-hover").attr("data-k",k=>k).attr("x",k=>Math.max(xMin,x(k)-step/2))
      .attr("width",k=>Math.min(xMax,x(k)+step/2)-Math.max(xMin,x(k)-step/2))
      .attr("y",top).attr("height",bottom-top).attr("fill","transparent").attr("tabindex",0)
      .attr("aria-label",k=>aria(k)).attr("role","img")
      .on("mouseenter",(e,k)=>showTip(e,contents(k))).on("mousemove",(e,k)=>showTip(e,contents(k)))
      .on("mouseleave",hideTip).on("focus",(e,k)=>showTip(e,contents(k))).on("blur",hideTip)
      .on("mousedown",e=>e.preventDefault())
      .on("keydown",(e,k)=>{if(e.key==="Escape"&&!tip.hidden){hideTip();e.stopPropagation();}});
  }
  function seriesTipRows(k,valueOf,digits=2){
    return state.sel.map((id)=>{const i=colorIndex(id);return `<div class="dot-tip-entry"><span class="dot-tip-symbol" style="color:${SEL_COLORS[i]}">${["●","■","▲"][i]}</span> ${nameOf(id)}: <b dir="ltr">${exactPct(valueOf(id,k),digits)}</b></div>`;}).join("");
  }
  function renderTurnout() {
    const box = document.getElementById("turnout");
    const w=width(box), h=tall(box,340), narrow=w<500;
    const useLegend=narrow||state.sel.some(id=>!validNumber(row(KS.at(-1),id)?.t));
    const m={t:16,r:useLegend?18:Math.max(110,Math.min(w*.34,38+Math.max(0,...state.sel.map(id=>nameOf(id).length*7)))),b:48,l:48};
    const svg = newSvg(box, w, h);
    if(useLegend) selLegend(box, true);
    const x = d3.scalePoint().domain(KS).range([m.l, w - m.r]).padding(0.3);
    const series = state.sel.map((id) => ({ id, i:colorIndex(id), pts: KS.map((k) => ({ k, v: row(k, id)?.t ?? null })) }));
    const nat = KS.map((k) => ({ k, v: D.national[k]?.t ?? null }));
    const all = [...nat, ...series.flatMap((s) => s.pts)].map((p) => p.v).filter((v) => v != null);
    const maxTurnout = d3.max(all) ?? 0;
    const y = d3.scaleLinear().domain([0, maxTurnout > 100 ? Math.ceil((maxTurnout + 5)/10)*10 : Math.min(100, Math.ceil((Math.max(50,maxTurnout)+5)/10)*10)]).range([h - m.b, m.t]);

    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(6).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(narrow?KS.filter((k,i)=>[0,2,4,KS.length-1].includes(i)):KS).tickFormat(eLabel));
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
      const last = s.pts.at(-1);
      if (last?.v != null) labels.push({ text: nameOf(s.id), y: y(last.v), i: s.i });
    });
    if(!useLegend)endLabels(svg,labels,w-m.r+8,m.t,h-m.b);
    electionHover(svg,KS,x,m.t,h-m.b,m.l,w-m.r,k=>`<b>שיעור הצבעה · ${eLabel(k)}</b>${seriesTipRows(k,(id,k)=>row(k,id)?.t)}<div class="dot-tip-entry">ארצי: <b dir="ltr">${pct(D.national[k]?.t)}</b></div>`,k=>`שיעור הצבעה, ${eLabel(k)}`);
    if (all.some((v) => v > 100)) d3.select(box).append("p").attr("class", "note turnout-outliers")
      .text("נתוני המקור כוללים שיעורי הצבעה מעל 100%. הם מוצגים כפי שהתקבלו.");
    if (!state.sel.length) d3.select(box).append("p").attr("class","note").text("ניתן לבחור יישובים להשוואה לשיעור הארצי.");
  }

  // ---------- small multiples: each bloc over time ----------
  // locality key for charts without line-end labels: symbol + colour + name (and the national line when drawn)
  function selLegend(box, withNational) {
    if (!state.sel.length && !withNational) return;
    const lg = d3.select(box).insert("div", "svg").attr("class", "sel-legend").attr("aria-label", "מקרא היישובים");
    state.sel.forEach((id) => {
      const i=colorIndex(id);
      const it = lg.append("span").attr("class", "sel-legend-item");
      it.append("svg").attr("width", 14).attr("height", 14).append("path").attr("d", symbolPath(i, 70))
        .attr("transform", "translate(7,7)").attr("fill", SEL_COLORS[i]);
      it.append("span").text(nameOf(id));
    });
    if (withNational) {
      const it = lg.append("span").attr("class", "sel-legend-item");
      it.append("svg").attr("width", 22).attr("height", 14).append("line").attr("x1", 1).attr("x2", 21).attr("y1", 7).attr("y2", 7)
        .attr("stroke", NAT).attr("stroke-width", 2).attr("stroke-dasharray", "5 3");
      it.append("span").text("ארצי");
    }
  }

  function renderBlocs() {
    const box = document.getElementById("blocs");
    const ks = KS.filter((k) => k !== 18);
    // enlarged: only the bloc whose button was pressed, on the same % scale as the small charts
    const focus=box.closest(".card.expanded")?state.blocFocus:null;
    const shown=focus==null?BLOCS.map((b,i)=>i):[focus];
    const w=width(box), cols=focus!=null||w<475?1:w<760?2:3, rows=Math.ceil(shown.length/cols);
    const pw=w/cols, m={t:34,r:12,b:34,l:40};
    const tilt=(pw-m.l-m.r)/(ks.length-1+0.4)<44;
    if(tilt)m.b=58;
    const ph=Math.max(190+(tilt?24:0),tall(box,380)/rows);
    const svg = newSvg(box, w, ph * rows);
    selLegend(box, true);
    const vals = BLOCS.flatMap((b, bi) => ks.flatMap((k) => [D.national[k].b[bi], ...state.sel.map((id) => row(k, id)?.b?.[bi])]))
      .filter((v) => v != null);
    const y = d3.scaleLinear().domain([0, Math.min(100, Math.ceil((d3.max(vals) || 10) / 10) * 10)]).range([ph - m.b, m.t]);
    const x = d3.scalePoint().domain(ks).range([m.l, pw - m.r]).padding(0.2);
    const line = d3.line().defined((p) => p.v != null).x((p) => x(p.k)).y((p) => y(p.v));
    const listsIn = (k, bi) => D.lists[k].filter((l) => l.b === BLOCS[bi]).map((l) => l.n || `סימול ${l.s}`);

    const svgTop = svg.node().getBoundingClientRect().top - box.getBoundingClientRect().top;
    shown.forEach((bi, pos) => {
      const b = BLOCS[bi];
      const col = cols - 1 - (pos % cols); // right-to-left reading order: first bloc top-right
      const g = svg.append("g").attr("transform", `translate(${col * pw},${Math.floor(pos / cols) * ph})`);
      if (focus == null) d3.select(box).append("button").attr("type", "button").attr("class", "btn-ghost panel-expand").attr("data-bloc", bi)
        .attr("aria-label", `הגדלת הגרף של גוש ${b}`).text("הגדלה ↗")
        .style("left", col * pw + m.l + "px").style("top", svgTop + Math.floor(pos / cols) * ph + "px")
        .on("click", () => expandCard(box.closest(".card"), bi));
      const tg = g.append("g").attr("transform", `translate(${pw - m.r},14)`);
      tg.append("text").attr("x", 0).attr("text-anchor", "end").attr("class", "panel-title").text(b);
      g.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
        .call(d3.axisLeft(y).ticks(4).tickSize(-(pw - m.l - m.r)).tickFormat(""));
      g.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => d + "%"));
      const xa=g.append("g").attr("class", "axis").attr("transform", `translate(0,${ph - m.b})`)
        .call(d3.axisBottom(x).tickFormat(eLabel));
      if(tilt)xa.selectAll("text").attr("text-anchor","end").attr("dx","-0.4em").attr("dy","0.5em").attr("transform","rotate(-40)");
      g.append("path").datum(ks.map((k) => ({ k, v: D.national[k].b[bi] }))).attr("d", line)
        .attr("fill", "none").attr("stroke", NAT).attr("stroke-width", 1.6).attr("stroke-dasharray", "5 4");
      state.sel.forEach((id) => {
      const i=colorIndex(id);
        const pts = ks.map((k) => ({ k, v: row(k, id)?.b?.[bi] ?? null }));
        g.append("path").datum(pts).attr("d", line).attr("fill", "none").attr("stroke", SEL_COLORS[i]).attr("stroke-width", 2);
        pts.filter((p) => p.v != null).forEach((p) => {
          g.append("path").attr("class", "pt").attr("d", symbolPath(i, 36)).attr("transform", `translate(${x(p.k)},${y(p.v)})`)
            .attr("fill", SEL_COLORS[i]).attr("stroke", "#fff")
            .on("mousemove", (e) => showTip(e, `<b>${nameOf(id)}: ${b}, ${eLabel(p.k)}</b>${pct(p.v)} <span class="muted">(ארצי ${pct(D.national[p.k].b[bi])})</span><br><span class="muted">רשימות בגוש: ${listsIn(p.k, bi).join(", ") || "ללא"}</span>`))
            .on("mouseleave", hideTip);
        });
      });
      electionHover(g,ks,x,m.t,ph-m.b,m.l,pw-m.r,
        k=>`<b>${b} · ${eLabel(k)}</b>${seriesTipRows(k,(id,k)=>row(k,id)?.b?.[bi])}<div class="dot-tip-entry">ארצי: <b dir="ltr">${pct(D.national[k]?.b?.[bi])}</b></div><span class="muted">רשימות בגוש: ${listsIn(k,bi).join(", ")||"ללא"}</span>`,k=>`${b}, ${eLabel(k)}`);
    });
  }

  // ---------- strip plot: invalid votes ----------
  function renderInvalid() {
    const box = document.getElementById("invalid");
    const w=width(box), h=tall(box,394), narrow=w<500;
    const m={t:48,r:narrow?18:Math.max(96,Math.min(w*.34,38+Math.max(0,...state.sel.map(id=>nameOf(id).length*7)))),b:48,l:52};
    const L = state.layers;
    d3.selectAll("#invalid-layers input").property("checked", function () { return !!L[this.value]; });
    const filteredByYear = new Map(KS.map(k=>[k,[...rowsByK.get(k).values()].filter(r=>validNumber(r.ip)&&passes(r.id))]));
    const allRows = KS.flatMap(k=>filteredByYear.get(k));
    const selectedValues = L.sel ? state.sel.flatMap((id) => KS.map((k) => row(k, id)?.ip).filter(validNumber)) : [];
    const visibleValues = [...(L.dots?allRows.map(r=>r.ip):[]),...(L.median?KS.map(k=>d3.median(filteredByYear.get(k),r=>r.ip)).filter(validNumber):[]),...selectedValues];
    const hasPlot=visibleValues.length>0;
    if(state.invalidFull||!selectedValues.some(v=>v>INVALID_CAP))m.t=16;
    d3.selectAll("input[name=invalid-range]").property("checked",function(){return (this.value === "full") === state.invalidFull;}).property("disabled",!hasPlot);
    d3.select(box).selectAll("*").remove();
    function countStrip(){
      if(state.invalidFull || !L.dots)return;
      const count=allRows.filter(r=>r.ip>INVALID_CAP).length;
      const note=allRows.length ? `בסינון הנוכחי: ${fmtInt(count)} תצפיות יישוב-בחירות מעל 4%, מתוך ${fmtInt(allRows.length)}. הערכים זמינים בטווח המלא.` : "אין נתונים בסינון הנוכחי.";
      d3.select(box).append("p").attr("class","note invalid-range-note").text(note);
    }
    if(!hasPlot){
      countStrip();
      const noLayers=!Object.values(L).some(Boolean);
      if(noLayers)d3.select(box).append("p").attr("class","note").text("כל שכבות הנתונים מוסתרות. סמנו לפחות שכבה אחת להצגה.");
      else if(L.sel&&!state.sel.length&&!L.dots&&!L.median)d3.select(box).append("p").attr("class","note").text("לא נבחרו יישובים. ניתן לבחור יישוב או להציג נתונים נוספים.");
      else if((L.dots||L.median)&&!allRows.length)d3.select(box).append("p").attr("class","note").text("אין יישובים בסינון הנוכחי להצגת התפלגות הקולות הפסולים.");
      return;
    }
    const svg=newSvg(box,w,h);
    if(L.sel)selLegend(box,false);

    const x = d3.scaleBand().domain(KS).range([m.l, w - m.r]).padding(0.15);
    const maxIp = d3.max(visibleValues) ?? INVALID_CAP;
    const y = d3.scaleLinear().domain([0, state.invalidFull ? Math.max(INVALID_CAP, maxIp) : INVALID_CAP]).range([h - m.b, m.t]);
    if (state.invalidFull) y.nice(8);
    const inRange = (v) => validNumber(v) && (state.invalidFull || v <= INVALID_CAP);
    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => d + "%"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(narrow?KS.filter((k,i)=>[0,2,4,KS.length-1].includes(i)):KS).tickFormat(eLabel));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 8).attr("text-anchor", "middle").text("מערכת בחירות");
    svg.append("text").attr("class", "axis-title").attr("transform", `translate(12,${(m.t + h - m.b) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").text("שיעור קולות פסולים (%)");
    const cx = (k) => x(k) + x.bandwidth() / 2;
    KS.forEach((k) => {
      const rs = filteredByYear.get(k);
      const shown = rs.filter((r) => inRange(r.ip));
      if (L.dots) svg.append("g").selectAll("circle").data(shown).join("circle")
        .attr("cx", (r) => cx(k) + hash(r.id + "-" + k) * x.bandwidth() * 0.8)
        .attr("cy", (r) => y(r.ip)).attr("r", 1.6).attr("fill", DOT_GRAY).attr("opacity", 0.28)
        .on("mousemove", (e, r) => showTip(e, `<b>${nameOf(r.id)}, ${eLabel(k)}</b>פסולים: ${exactPct(r.ip,3)}`))
        .on("mouseleave", hideTip).attr("class", "clickable").on("click", (e, r) => toggleSel(r.id));
      const med = d3.median(rs, (r) => r.ip);
      if (med != null && L.median && inRange(med)) svg.append("line").attr("x1", x(k)).attr("x2", x(k) + x.bandwidth()).attr("y1", y(med)).attr("y2", y(med))
        .attr("stroke", "#0b0b0b").attr("stroke-width", 1.8)
        .on("mousemove", (e) => showTip(e, `<b>${eLabel(k)}</b>חציון: ${exactPct(med,3)}<br>יישובים: ${rs.length}`)).on("mouseleave", hideTip);
    });
    const labels = [];
    let clipped = false;
    const overflowDetails=[];
    if (L.sel) state.sel.forEach((id,order) => {
      const i=colorIndex(id);
      // Keep the missing years in the array; D3 .defined() breaks the line on null and clipped values.
      const pts = KS.map((k) => ({ k, v: row(k, id)?.ip ?? null }));
      const shown = pts.filter((p) => inRange(p.v));
      svg.append("path").datum(pts).attr("class", "selected-invalid-line").attr("data-id", id).attr("pointer-events","none")
        .attr("d", d3.line().defined((p) => inRange(p.v)).x((p) => cx(p.k)).y((p) => y(p.v)))
        .attr("fill", "none").attr("stroke", SEL_COLORS[i]).attr("stroke-width", 1.2);
      shown.forEach((p) => svg.append("path").attr("class", "selected-invalid-point").attr("data-id", id).attr("data-k", p.k)
        .attr("d", symbolPath(i, 90)).attr("transform", `translate(${cx(p.k)},${y(p.v)})`)
        .attr("fill", SEL_COLORS[i]).attr("stroke", "#fff")
        .on("mousemove", (e) => showTip(e,`<b>קולות פסולים · ${eLabel(p.k)}</b>${seriesTipRows(p.k,(id,k)=>row(k,id)?.ip,3)}${state.sel.some(id=>!passes(id))?"<span class='muted'>יישובים מחוץ למסנן מוצגים להקשר בלבד.</span>":""}`))
        .on("mouseleave", hideTip));
      // Clipped points are *not* normal data marks and are never joined by a misleading horizontal line.
      if (!state.invalidFull) pts.filter((p) => validNumber(p.v) && p.v > INVALID_CAP).forEach((p) => {
        clipped = true;
        overflowDetails.push(`${nameOf(id)}, ${eLabel(p.k)}: ${exactPct(p.v,3)}`);
        const offset = (order - (state.sel.length - 1) / 2) * 10;
        const marker = svg.append("g").attr("class", "invalid-overflow").attr("data-id", id).attr("data-k", p.k)
          .attr("transform", `translate(${cx(p.k) + offset},${m.t - 10 - order * 11})`)
          .on("mousemove", (e) => showTip(e, `<b>${nameOf(id)}, ${eLabel(p.k)}</b>פסולים: ${exactPct(p.v,3)} (מעל טווח הציר. הפעילו טווח מלא)`))
          .on("mouseleave", hideTip);
        marker.append("text").attr("text-anchor", "middle").attr("class", "direct-label").style("fill", SEL_COLORS[i])
          .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3).text("↑");
      });
      const last = pts.at(-1);
      if (last && inRange(last.v)) labels.push({ text: nameOf(id), y: y(last.v), i });
    });
    if(L.sel&&!narrow)endLabels(svg,labels,w-m.r+8,m.t,h-m.b);
    if (clipped) {
      d3.select(box).append("p").attr("class", "note").text("חץ מסמן ערך מעל 4%. ניתן לבחור בטווח המלא כדי לראות את מיקומו המדויק.");
      const details=d3.select(box).append("details").attr("class","invalid-overflow-details");
      details.append("summary").text(`ערכים מעל 4% ביישובים שנבחרו (${overflowDetails.length})`);
      details.append("ul").selectAll("li").data(overflowDetails).join("li").text(d=>d);
    }
    countStrip();
    const outside = state.sel.filter((id) => !passes(id)).map(nameOf);
    if (L.sel && outside.length) d3.select(box).append("p").attr("class", "note").text(`${outside.join(", ")}: מחוץ לסינון. מוצגים להשוואה ואינם נכללים בחציון.`);
    if(!Object.values(L).some(Boolean))d3.select(box).append("p").attr("class","note").text("כל שכבות הנתונים מוסתרות. סמנו לפחות שכבה אחת להצגה.");
    else if(L.sel&&!L.dots&&!L.median&&!state.sel.length)d3.select(box).append("p").attr("class","note").text("לא נבחרו יישובים. ניתן לבחור יישוב או להציג נתונים נוספים.");
    else if(!allRows.length&&(L.dots||L.median))d3.select(box).append("p").attr("class","note").text("אין יישובים בסינון הנוכחי להצגת התפלגות הקולות הפסולים.");
  }

  // ---------- scatter: correlation ----------
  function pearson(xs, ys) {
    if (xs.length < 2 || !xs.some((v) => v !== xs[0]) || !ys.some((v) => v !== ys[0])) return null;
    const mx = d3.mean(xs), my = d3.mean(ys);
    let num = 0, dx = 0, dy = 0;
    xs.forEach((v, i) => { num += (v - mx) * (ys[i] - my); dx += (v - mx) ** 2; dy += (ys[i] - my) ** 2; });
    return dx > 0 && dy > 0 && xs.length >= 2 ? Math.max(-1, Math.min(1, num / Math.sqrt(dx * dy))) : null;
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
    // Only expose measures supported by the existing data for this election.
    if (!X_VARS[state.sx].ks.includes(state.k)) { state.sx="c"; resetBrush(); }
    if (state.k===18 && state.sy!=="t") { state.sy="t"; resetBrush(); }
    d3.select("#sx").selectAll("option").property("disabled",function(){return !X_VARS[this.value]?.ks.includes(state.k);});
    d3.select("#sy").selectAll("option").property("disabled",function(){return state.k===18 && this.value!=="t";});
    const xv = X_VARS[state.sx];
    d3.select("#sx").property("value", state.sx);
    d3.select("#sy").property("value", state.sy);
    d3.select("#x-concept").attr("data-term",state.sx).attr("aria-label","הסבר על "+xv.label);
    d3.select("#y-concept").attr("data-term",state.sy==="t"?"turnout":state.sy).attr("aria-label","הסבר על "+(state.sy==="t"?"שיעור הצבעה":TERMS[state.sy][0]));

    // the scatter always follows the election chosen in the top bar (one election control for the whole page)
    const k = state.k;
    d3.select("#scatter-election").text(eLabel(k));
    if (!xv.ks.includes(k)) {
      d3.select("#scatter-note").text("").property("hidden",true);
      d3.select("#scatter-stat").text("");
      resetBrush();
      renderBrushInfo();
      d3.select("#brush-info").text("");
      return message("#scatter", `המדד ״${xv.label}״ קיים רק לבחירות ${xv.ks.map(eLabel).join(", ")}. בחרו אחת מהן בסרגל העליון, או מדד אחר לציר X.`);
    }
    const getX = (r) => (state.sx === "c" ? locs[r.id].c : r[state.sx]);
    const getY = (r) => (state.sy === "t" ? r.t : r.b?.[+state.sy.slice(1)]);
    const available = [...rowsByK.get(k).values()].map((r) => ({ r, id: r.id, xv: getX(r), yv: getY(r) }))
      .filter((p) => validNumber(p.xv) && validNumber(p.yv));
    const pts = available.filter((p) => passes(p.id)); // sample used for correlation, regression, and n
    const displayPts = available.filter((p) => passes(p.id) || selIndex(p.id) >= 0); // selected contextual overlay
    const yLabel = state.sy === "t" ? "שיעור הצבעה (%)" : `שיעור התמיכה בגוש ${BLOCS[+state.sy.slice(1)]} (%)`;

    const note = [];
    if(state.sx==="c")note.push(`האשכול החברתי-כלכלי מבוסס על נתוני 2021${k!==24?", גם כשנבחרה מערכת בחירות משנה אחרת":""}.`);
    if(["bag","ub","dr"].includes(state.sx))note.push(`נתוני החינוך מתוך פרסום הלמ״ס לשנת ${eLabel(k)}.`);
    if(state.sx==="inc")note.push("נתוני ההכנסה החודשית הממוצעת לנפש מתייחסים לרשות המקומית בשנת 2021, ללא תלות בשנת הבחירות שנבחרה.");
    if(state.sx==="deg")note.push(`נתוני שיעור בעלי תואר אקדמי בקרב בני ${isolate("27-54")} מתייחסים לרשות המקומית בשנת 2021, ללא תלות בשנת הבחירות שנבחרה.`);
    const outside = displayPts.filter((p) => !passes(p.id)).map((p) => nameOf(p.id));
    if (outside.length) note.push(`${outside.join(", ")}: מחוץ לסינון, ולכן מוצגים להשוואה בלבד ואינם נכללים בחישוב המתאם.`);
    const missing = state.sel.filter((id) => !available.some((p) => p.id === id)).map(nameOf);
    if (missing.length) note.push(`לא ניתן להציג בגרף את ${missing.join(", ")}: חסרים נתונים לאחד הצירים.`);
    if(xv.ordinal)note.push("הנקודות מפוזרות מעט בתוך כל אשכול כדי להפחית חפיפות, בלי לשנות את הדירוג בחישוב. מוצג מתאם ספירמן ללא קו מגמה ליניארי.");
    d3.select("#scatter-note").text(note.join(" ")).property("hidden",!note.length);

    const box = document.getElementById("scatter");
    const w = width(box), h = tall(box, 450), m = { t: 50, r: 24, b: 52, l: 60 };
    const svg = newSvg(box, w, h);
    if (!displayPts.length) {
      resetBrush(); renderBrushInfo();
      d3.select("#brush-info").text("");
      d3.select("#scatter-stat").text("אין תצפיות תקפות לצירים ולמסנן שנבחרו.");
      message("#scatter", "ניתן לנסות מדדים אחרים או לשנות את הסינון."); return;
    }
    const jitter = (p) => (xv.ordinal ? hash(p.id) * 0.5 : 0);
    const x = d3.scaleLinear().domain(padDomain(displayPts.map((p) => p.xv), 0)).nice().range([m.l, w - m.r]);
    if (xv.ordinal) x.domain([0.5, 10.5]);
    const y = d3.scaleLinear().domain(padDomain(displayPts.map((p) => p.yv), 0)).nice().range([h - m.b, m.t]);
    if(state.brushBounds){
      const [a,b,c,d]=state.brushBounds,xd=x.domain(),yd=y.domain();
      if(c<=xd[0]||a>=xd[1]||d<=yd[0]||b>=yd[1])resetBrush();
    }
    const updateBrushed = () => {
      if (!state.brushBounds) { state.brushed = null; return; }
      const [x0, y0, x1, y1] = state.brushBounds;
      state.brushed = new Set(displayPts.filter((p) => p.xv + jitter(p) >= x0 && p.xv + jitter(p) <= x1 && p.yv >= y0 && p.yv <= y1).map((p) => p.id));
    };
    updateBrushed();
    // area proportional to voters (sqrt from 0); a 1.5px floor keeps the smallest localities visible
    const vmax = Math.max(250000, d3.max(D.rows, r=>r.vo) || 1);
    const sizeScale = d3.scaleSqrt().domain([0, vmax]).range([0, 9]);
    const size = (v) => Math.max(1.5, sizeScale(v));

    svg.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(6).tickSize(-(w - m.l - m.r)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`)
      .call(xv.ordinal ? d3.axisBottom(x).tickValues(d3.range(1, 11)).tickFormat(d3.format("d")) : d3.axisBottom(x).ticks(w<500?4:7));
    svg.append("text").attr("class", "axis-title").attr("x", (m.l + w - m.r) / 2).attr("y", h - 8).attr("text-anchor", "middle").text(xv.label);
    svg.append("text").attr("class", "axis-title").attr("transform", `translate(14,${(m.t + h - m.b) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").text(`${yLabel}, ${eLabel(k)}`);

    // Size legend uses an HTML flex row, so the circles and labels wrap
    // instead of leaving a narrow viewport. The size encoding matches the marks.
    const refs=[10000,50000,100000,250000];
    const sl = d3.select(box).insert("div","svg").attr("class","scatter-size-legend size-legend");
    sl.append("span").attr("class","note").html('<button type="button" class="term-help" data-term="size">מספר המצביעים ביישוב</button>:');
    refs.forEach(v=>{
      const item=sl.append("span").attr("class","size-legend-item");
      item.append("span").attr("class","size-circle").style("width",2*size(v)+"px").style("height",2*size(v)+"px");
      item.append("span").text(fmtInt(v));
    });

    const brushed = state.brushed;
    const overlapKey = p=>`${p.xv+jitter(p)}|${p.yv}`;
    const overlaps=d3.group(displayPts,overlapKey);
    // Detect overlap at rendered pixel coordinates, not just equal data values.
    const pointsByPixel=displayPts.map(q=>{
      const i=colorIndex(q.id),rad=size(q.r.vo)*(i===2?1.56:i===1?1.26:1);
      return {q,px:x(q.xv+jitter(q)),py:y(q.yv),rad};
    });
    const pointPixels=new Map(pointsByPixel.map(v=>[v.q.id,v]));
    const scatterTip = (e,p,pin=false) => {
      if(scatterPinned&&!pin)return;
      const a=pointPixels.get(p.id);
      const group=pointsByPixel.filter(b=>Math.hypot(a.px-b.px,a.py-b.py)<=a.rad+b.rad+1.5)
        .sort((b,c)=>(b.q.id===p.id?-1:c.q.id===p.id?1:Math.hypot(a.px-b.px,a.py-b.py)-Math.hypot(a.px-c.px,a.py-c.py))).map(b=>b.q);
      const same=group.every(q=>overlapKey(q)===overlapKey(p));
      const max=pin?group.length:8,shown=group.slice(0,max);
      const list=group.length>1 ? `<div class="scatter-tip-group"><b>${same?"יישובים באותה נקודה":"יישובים עם נקודות חופפות או סמוכות"} (${group.length}):</b>`+
        shown.map(q=>`<div>${nameOf(q.id)} - ${xv.fmt(q.xv)} · <span dir="ltr">${pct(q.yv)}</span> · ${fmtInt(q.r.vo)} מצביעים${!passes(q.id)?" (מחוץ למסנן)":""}</div>`).join("")+
        (group.length>max?`<span class="muted">לחצו על הנקודה לצפייה בכל ${group.length} היישובים.</span>`:"")+
        "</div>":"";
      showTip(e,`${pin?'<button type="button" class="scatter-tip-close" aria-label="סגירת חלונית">×</button>':""}<b>${nameOf(p.id)}</b>${xv.label}: ${xv.fmt(p.xv)}<br>${yLabel}: ${pct(p.yv)}<br><span class="muted">מצביעים: ${fmtInt(p.r.vo)}</span>${!passes(p.id)?"<br>מחוץ למסנן. לא נכלל במתאם":""}${list}`);
      if(pin){scatterPinned=true;tip.classList.add("pinned");tip.querySelector("button")?.addEventListener("click",hideTip);}
    };
    const dots = svg.append("g").selectAll("circle").data([...pts].sort((a, b) => b.r.vo - a.r.vo)).join("circle")
      .attr("cx", (p) => x(p.xv + jitter(p))).attr("cy", (p) => y(p.yv)).attr("r", (p) => size(p.r.vo))
      .attr("class","scatter-hover").attr("fill", SCATTER_FILL).attr("fill-opacity", (p) => (brushed && !brushed.has(p.id) ? 0.08 : 0.35))
      .attr("stroke", "#fff").attr("stroke-width", 0.6)
      .on("mousemove", (e, p) => scatterTip(e, p))
      .on("click",(e,p)=>scatterTip(e,p,true)).on("mouseleave",leaveScatterTip);

    // Only a defined correlation gets a numeric coefficient. Ordinal X uses ranks, never a linear regression.
    const xs = pts.map((p) => p.xv), ys = pts.map((p) => p.yv);
    const corr = xv.ordinal ? pearson(ranks(xs), ranks(ys)) : pearson(xs, ys);
    if (!xv.ordinal && corr != null && pts.length>=3) {
      const mx = d3.mean(xs), my = d3.mean(ys);
      const slope = d3.sum(xs, (v, i) => (v - mx) * (ys[i] - my)) / d3.sum(xs, (v) => (v - mx) ** 2);
      // run the line to the edges of the plot: the full X range, cut where it leaves the Y range
      const at = (v) => my + slope * (v - mx), [yLo, yHi] = y.domain();
      const ends = x.domain().map((v) => {
        const yy = Math.max(yLo, Math.min(yHi, at(v)));
        return yy === at(v) ? [x(v), y(yy)] : [x(mx + (yy - my) / slope), y(yy)];
      });
      // stretch the gaps slightly so the line ends on a dash, not on a gap short of the axis
      const len = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]), nDash = Math.max(1, Math.round((len - 6) / 10));
      svg.append("line").attr("class", "scatter-regression").attr("x1", ends[0][0]).attr("y1", ends[0][1]).attr("x2", ends[1][0]).attr("y2", ends[1][1])
        .attr("stroke", "#0b0b0b").attr("stroke-width", 1.6).attr("stroke-dasharray", `6 ${Math.max(0, (len - 6) / nDash - 6)}`).attr("pointer-events","none");
    }
    const kind=xv.ordinal?'<button type="button" class="term-help" data-term="spearman">מתאם ספירמן</button>':'<button type="button" class="term-help" data-term="pearson">מתאם פירסון</button>';
    const stat=pts.length<2?`${kind}: אין מספיק יישובים לחישוב (נדרשים לפחות שניים)`
      :corr==null?`${kind}: לא מוגדר - כל הערכים באחד הצירים זהים`
      :`${kind}: <span dir="ltr">${xv.ordinal?"ρ":"r"} = ${(+corr.toFixed(2)).toFixed(2)}</span>${pts.length===2?" · שני יישובים בלבד. אין להסיק מגמה מהמתאם הזה.":""}`;
    d3.select("#scatter-stat").html(`${stat}, מספר היישובים שנכללו בחישוב: <span dir="ltr">n = ${fmtInt(pts.length)}</span>`);

    const selFade = (id) => (state.brushed && !state.brushed.has(id) ? 0.2 : 1);
    const selected=state.sel.map((id)=>({id,i:colorIndex(id),p:displayPts.find(q=>q.id===id)})).filter(s=>s.p);
    const labelG=svg.append("g");
    const leads=labelG.selectAll("line").data(selected).join("line").attr("class","point-leader sel-mark")
      .attr("stroke",s=>SEL_COLORS[s.i]).attr("stroke-width",0.9).attr("pointer-events","none");
    // Neutral points are already area-scaled; use the exact same area for colored symbols.
    selected.forEach(({id,i,p})=>{
      const outside=!passes(id), area=Math.PI*size(p.r.vo)**2;
      svg.append("path").attr("class","sel-mark selected-scatter-point scatter-hover").attr("data-id",id).attr("data-outside-filter",outside)
        .attr("data-area",area).datum(id).attr("opacity",selFade(id)).attr("d",symbolPath(i,area))
        .attr("transform",`translate(${x(p.xv+jitter(p))},${y(p.yv)})`)
        .attr("fill",outside?"#fff":SEL_COLORS[i]).attr("stroke",outside?SEL_COLORS[i]:"#fff")
        .attr("stroke-width",outside?1.7:0.8).on("mousemove",e=>scatterTip(e,p)).on("click",e=>scatterTip(e,p,true)).on("mouseleave",leaveScatterTip);
    });
    const labs=svg.append("g").selectAll("text").data(selected).join("text").attr("class","direct-label scatter-label scatter-hover")
      .attr("data-id",s=>s.id).attr("opacity",s=>selFade(s.id)).attr("fill",s=>SEL_COLORS[s.i])
      .attr("paint-order","stroke").attr("stroke","#fff").attr("stroke-width",3).attr("cursor","help")
      .text(s=>nameOf(s.id)).on("mousemove",(e,s)=>scatterTip(e,s.p)).on("click",(e,s)=>scatterTip(e,s.p,true)).on("mouseleave",leaveScatterTip);
    layoutPointLabels(labs,leads,s=>[x(s.p.xv+jitter(s.p)),y(s.p.yv)],w,h,{top:4,bottom:h-m.b+4});
    // A dashed ring makes exact overlap recognizable, with the full group in one tooltip.
    for(const group of overlaps.values()) if(group.length>1){
      const p=group[0];
      svg.append("circle").attr("class","coincident-mark scatter-hover").attr("cx",x(p.xv+jitter(p))).attr("cy",y(p.yv))
        .attr("r",Math.max(...group.map(q=>size(q.r.vo)))+3).attr("fill","none").attr("stroke","#42566a")
        .attr("stroke-dasharray","2 2").attr("stroke-width",1).attr("pointer-events","stroke")
        .on("mousemove",e=>scatterTip(e,p)).on("click",e=>scatterTip(e,p,true)).on("mouseleave",leaveScatterTip);
    }

    const brush = d3.brush().extent([[m.l, m.t], [w - m.r, h - m.b]]).on("end", (e) => {
      if (!e.sourceEvent) return;
      if (!e.selection) resetBrush();
      else {
        const [[a, b], [c, d]] = e.selection;
        state.brushBounds = [x.invert(a), y.invert(d), x.invert(c), y.invert(b)];
      }
      updateBrushed();
      renderMap(); renderBrushInfo();
      dots.attr("fill-opacity", (p) => (state.brushed && !state.brushed.has(p.id) ? 0.08 : 0.35));
      svg.selectAll("path.sel-mark").attr("opacity",selFade);
      svg.selectAll(".scatter-label,.point-leader").attr("opacity",s=>selFade(s.id));
      writeUrl();
    });
    const brushG = svg.insert("g", ":first-child").attr("class", "brush").call(brush);
    if (state.brushBounds) {
      const [a, b, c, d] = state.brushBounds;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const rect = [[clamp(x(a), m.l, w-m.r), clamp(y(d), m.t, h-m.b)],
        [clamp(x(c), m.l, w-m.r), clamp(y(b), m.t, h-m.b)]];
      if (rect[1][0] > rect[0][0] && rect[1][1] > rect[0][1]) brushG.call(brush.move, rect);
    }
    renderBrushInfo();
  }

  function renderBrushInfo() {
    const el = d3.select("#brush-info");
    d3.select("#brush-clear").property("hidden", !state.brushBounds);
    d3.select("#brush-to-map").property("hidden", !state.brushed || ![...state.brushed].some(hasCoords));
    if(!state.brushed){el.text("ניתן לסמן אזור בגרף באמצעות גרירת העכבר כדי להדגיש את היישובים המתאימים במפה.");return;}
    if(!state.brushed.size){el.text("אין יישובים בתוך האזור שסומן. ניתן לשנות את המלבן או לבטל את הסימון.");return;}
    const noCoords = [...state.brushed].filter((id) => !hasCoords(id));
    const shown = state.brushed.size - noCoords.length;
    el.text(`סומנו ${fmtInt(state.brushed.size)} יישובים. ${fmtInt(shown)} מהם מודגשים במפה.${noCoords.length ? " חסרים נתוני מיקום עבור: " + noCoords.map(nameOf).join(", ") + "." : ""} ניתן ללחוץ מחוץ למלבן כדי לבטל את הסימון.`);
  }

  // ---------- page UI: filter popover, sticky bar height, enlarge ----------
  // the bar height changes with the number of chips (it can wrap to 2 rows), so it is re-measured after every render
  const setBarH = () => document.documentElement.style.setProperty("--controls-h", document.querySelector(".controls").offsetHeight + "px");
  function initPageUi() {
    const filter = document.getElementById("cluster-filter");
    // The list and help text are separate. Keep the popover open during
    // filtering, and close it only for an outside click or Escape.
    document.addEventListener("click",(e)=>{if(filter.open&&!filter.contains(e.target))filter.open=false; if(!e.target.closest(".dot-hit,.year-hover,.scatter-hover,.tooltip"))hideTip();});
    const panel=filter.querySelector(".filter-panel");
    function placeFilter(){
      if(!filter.open)return;
      const anchor=filter.querySelector("summary").getBoundingClientRect();
      const r=panel.getBoundingClientRect();
      panel.style.left=Math.max(8,Math.min(innerWidth-r.width-8,anchor.right-r.width))+"px";
      panel.style.top=Math.max(8,Math.min(innerHeight-r.height-8,anchor.bottom+5))+"px";
    }
    filter.addEventListener("toggle",placeFilter);
    filter.querySelector(".filter-help").addEventListener("toggle",placeFilter);
    window.addEventListener("resize",placeFilter);
    window.addEventListener("scroll",()=>{if(filter.open&&filter.getBoundingClientRect().bottom<0)filter.open=false;else placeFilter();},{passive:true});

    // sections land just below the sticky controls bar, never under it
    const bar = document.querySelector(".controls");
    new ResizeObserver(setBarH).observe(bar);
    setBarH();

    document.querySelectorAll(".expand-btn").forEach((b) => b.addEventListener("click", () => expandCard(b.closest(".card"))));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if(scatterPinned){hideTip();return;}
      if (filter.open) { filter.open = false; return; }
      closeExpanded();
    });
  }

  // enlarge: one card at a time fills the screen below the controls bar (so filters stay usable) and is redrawn bigger.
  // The bloc small multiples are enlarged one at a time: bloc is the index of the chart to show.
  function closeExpanded() {
    const open = document.querySelector(".card.expanded");
    if (!open) return;
    const bloc = state.blocFocus;
    state.blocFocus = null;
    open.classList.remove("expanded");
    document.body.classList.remove("has-expanded");
    const b = open.querySelector(".expand-btn");
    b.textContent = "הגדלה ↗"; b.setAttribute("aria-label", "הגדלת הגרף למסך מלא");
    renderAll();
    open.scrollIntoView({ block: "start" });
    (bloc == null ? b : open.querySelector(`.panel-expand[data-bloc="${bloc}"]`))?.focus({ preventScroll: true });
  }
  function expandCard(card, bloc = null) {
    if (card.classList.contains("expanded")) return closeExpanded();
    closeExpanded();
    window.scrollTo({ top: document.querySelector(".page-head").offsetHeight }); // stick the bar first, so the card fits under it
    card.classList.add("expanded");
    state.blocFocus = bloc;
    document.body.classList.add("has-expanded");
    const b = card.querySelector(".expand-btn");
    b.textContent = "✕ סגירה"; b.setAttribute("aria-label", "סגירת התצוגה המוגדלת");
    renderAll();
    card.scrollTop = 0;
    b.focus({ preventScroll: true });
  }
  // charts inside an enlarged card get the screen height instead of their fixed height
  const tall = (box, h) => (box.closest(".card.expanded") ? Math.max(h, window.innerHeight - (box.closest(".card").getBoundingClientRect().top || 0) - 260) : h);

  // ---------- current data insights ----------
  // Keep these statements tied to the visible selection and the same numerical
  // inputs as the charts. Never describe a static example as a current result.
  const yearText = k=>isolate(eLabel(k));
  const percentText = (v,d=2)=>isolate(exactPct(v,d));
  const countText=n=>isolate(fmtInt(n));
  const insight = (key,title,body)=>{
    const el=document.getElementById("insight-"+key), summary=el.querySelector("summary"), p=el.querySelector("p");
    const label="מה רואים כאן?";
    if(summary.textContent!==label)summary.textContent=label;
    if(p.textContent!==body)p.textContent=body;
  };
  function topBlocs(values){
    if(!values||!values.every(validNumber))return null;
    const max=d3.max(values), names=BLOCS.filter((b,i)=>Math.abs(values[i]-max)<1e-9);
    return `${names.length===1?"גוש ":""}${names.join(" ו-")} (${percentText(max)}${names.length>1?" לכל גוש":""})`;
  }
  function renderDotInsight(){
    const k=state.k, title="התמיכה בגושים בבחירות "+yearText(k);
    if(k===18)return insight("dot",title,"אין סיווג לגושים בבחירות 2009. בחרו מערכת בחירות אחרת להשוואה.");
    const filtered=[...rowsByK.get(k).values()].filter(r=>r.b&&r.va>0&&passes(r.id));
    const total=d3.sum(filtered,r=>r.va), b=BLOCS[state.bloc];
    const parts=[total>0?`ביישובים בסינון, גוש ${b} קיבל ${percentText(d3.sum(filtered,r=>r.b[state.bloc]*r.va)/total)} מהקולות הכשרים.`:"אין נתוני גושים בסינון הנוכחי."];
    if(state.sel.length){
      const selected=state.sel.map(id=>`${nameOf(id)} - ${topBlocs(row(k,id)?.b)||"אין נתון"}`);
      parts.push(`הגושים המובילים ביישובים שנבחרו: ${selected.join(", ")}.`);
    }else parts.push("בחרו יישובים להשוואה.");
    insight("dot",title,parts.join(" "));
  }
  function renderTurnoutInsight(){
    const title="השינוי בשיעורי ההצבעה";
    const summarize=(name,get)=>{
      const vals=KS.map(k=>({k,v:get(k)})).filter(p=>validNumber(p.v));
      if(!vals.length)return `${name}: אין נתוני הצבעה.`;
      const first=vals[0],last=vals.at(-1);
      if(vals.length===1)return `${name}: ${percentText(first.v)} ב-${yearText(first.k)} (אין שנים נוספות להשוואה).`;
      const peak=d3.greatest(vals,p=>p.v);
      const peakNote=peak.v>Math.max(first.v,last.v)+0.005?` (שיא: ${percentText(peak.v)} ב-${yearText(peak.k)})`:"";
      return `${name}: מ-${percentText(first.v)} ב-${yearText(first.k)} ל-${percentText(last.v)} ב-${yearText(last.k)}${peakNote}.`;
    };
    const parts=state.sel.length?state.sel.map(id=>summarize(nameOf(id),k=>row(k,id)?.t)):[summarize("ארצי (ללא תלות בסינון)",k=>D.national[k]?.t)];
    insight("turnout",title,parts.join(" "));
  }
  function renderBlocsInsight(){
    const title="השינוי בתמיכה בגושים";
    const summarize=(name,get)=>{
      const periods=KS.map(k=>({k,b:get(k)})).filter(p=>p.b&&p.b.every(validNumber));
      if(!periods.length)return `${name}: אין נתוני גושים.`;
      if(periods.length===1)return `${name}: נתוני גושים רק בבחירות ${yearText(periods[0].k)}.`;
      const a=periods[0],b=periods.at(-1),i=d3.greatestIndex(BLOCS.map((_,i)=>Math.abs(b.b[i]-a.b[i])));
      if(Math.abs(b.b[i]-a.b[i])<0.005)return `${name}: כמעט ללא שינוי בתמיכה בגושים בין ${yearText(a.k)} ל-${yearText(b.k)}.`;
      return `${name}: השינוי הגדול ביותר בגוש ${BLOCS[i]}, מ-${percentText(a.b[i])} ב-${yearText(a.k)} ל-${percentText(b.b[i])} ב-${yearText(b.k)}.`;
    };
    insight("blocs",title,(state.sel.length?state.sel.map(id=>summarize(nameOf(id),k=>row(k,id)?.b)):[summarize("ארצי (ללא תלות בסינון)",k=>D.national[k]?.b)]).join(" "));
  }
  function renderInvalidInsight(){
    const k=state.k,L=state.layers,title="קולות פסולים בבחירות "+yearText(k);
    const rs=[...rowsByK.get(k).values()].filter(r=>validNumber(r.ip)&&passes(r.id));
    const parts=[];
    if(!Object.values(L).some(Boolean))return insight("invalid",title,"כל השכבות מוסתרות. סמנו שכבה להצגה.");
    if(L.dots||L.median){
      if(!rs.length)parts.push("אין נתונים בסינון הנוכחי.");
      else {
        if(L.median)parts.push(`החציון בבחירות ${yearText(k)} בסינון: ${percentText(d3.median(rs,r=>r.ip),3)}.`);
        if(L.dots)parts.push(`מעל 4% קולות פסולים: ${countText(rs.filter(r=>r.ip>INVALID_CAP).length)} מתוך ${countText(rs.length)} יישובים.`);
        if(L.dots&&!L.median)parts.push(`הטווח בסינון: ${percentText(d3.min(rs,r=>r.ip),3)} עד ${percentText(d3.max(rs,r=>r.ip),3)}.`);
      }
    }
    if(L.sel){
      if(!state.sel.length)parts.push("לא נבחרו יישובים.");
      else parts.push(`ב-${yearText(k)}: ${state.sel.map(id=>{
        const r=row(k,id);
        return `${nameOf(id)} - ${validNumber(r?.ip)?percentText(r.ip,3):"אין נתון"}${!passes(id)?" (מחוץ לסינון)":""}`;
      }).join(", ")}.`);
    }
    insight("invalid",title,parts.join(" "));
  }
  function renderScatterInsight(){
    const k=state.k,xv=X_VARS[state.sx],title="הקשר בין המדדים בבחירות "+yearText(k);
    if(!xv.ks.includes(k))return insight("scatter",title,"מדד ציר X אינו זמין לבחירות שנבחרו.");
    const data=[...rowsByK.get(k).values()].map(r=>({id:r.id,x:state.sx==="c"?locs[r.id].c:r[state.sx],y:state.sy==="t"?r.t:r.b?.[+state.sy.slice(1)]})).filter(p=>validNumber(p.x)&&validNumber(p.y));
    const pts=data.filter(p=>passes(p.id)), xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    const corr=xv.ordinal?pearson(ranks(xs),ranks(ys)):pearson(xs,ys);
    const parts=[];
    if(!pts.length)parts.push("אין תצפיות תקפות בסינון.");
    else if(pts.length<2)parts.push("יש רק יישוב אחד עם נתונים. לא ניתן לחשב מתאם.");
    else if(corr==null)parts.push("המתאם אינו מוגדר: הערכים באחד הצירים זהים בכל היישובים בסינון.");
    else{
      const v=+corr.toFixed(2), kind=xv.ordinal?"ספירמן":"פירסון";
      const direction=Math.abs(v)<0.05?"קרוב לאפס":v>0?"חיובי":"שלילי";
      parts.push(`בקרב ${countText(pts.length)} יישובים בסינון, מתאם ${kind} ${direction} (${isolate(v.toFixed(2))}).`);
      if(pts.length===2)parts.push("משני יישובים בלבד אי אפשר להסיק מגמה כללית.");
    }
    const xUnit=state.sx==="inc"?" ₪":state.sx==="c"?"":"%";
    if(state.sel.length){
      const selected=state.sel.map(id=>{
        const p=data.find(q=>q.id===id);
        return `${nameOf(id)} - ${p?isolate(xv.fmt(p.x)+xUnit)+" ו-"+percentText(p.y):"אין נתונים מלאים"}${!passes(id)?" (מחוץ לסינון)":""}`;
      });
      parts.push(`ערכי היישובים (${isolate("X, Y")}): ${selected.join(", ")}.`);
    }
    insight("scatter",title,parts.join(" "));
  }
  function renderInsights(){
    renderDotInsight(); renderTurnoutInsight(); renderBlocsInsight(); renderInvalidInsight(); renderScatterInsight();
  }

  // ---------- orchestration ----------
  function renderAll() {
    hideTip(); hideConcept(); renderChips(); renderClusterFilter(); renderDot(); renderTurnout(); renderBlocs(); renderInvalid(); renderScatter(); renderMap();
    renderInsights();
    setBarH();
    writeUrl();
  }

  // Standalone HTML includes both JSONs; the modular copy still works normally with a local server.
  const loadJson = (url, embeddedId) => {
    const embedded = document.getElementById(embeddedId);
    return embedded ? Promise.resolve(JSON.parse(embedded.textContent))
      : fetch(url).then((r) => { if (!r.ok) throw Error(`HTTP ${r.status}: ${url}`); return r.json(); });
  };
  Promise.all([loadJson("data/dashboard.json", "embedded-dashboard"), loadJson("data/borders.json", "embedded-borders")]).then(([data, borders]) => {
    D = data;
    BORDERS = borders;
    BLOCS = D.meta.blocs;
    BLOCS.forEach((b,i)=>{
      TERMS["b"+i]=[`שיעור התמיכה בגוש ${b}`,`אחוז הקולות הכשרים ביישוב שהתקבלו עבור הרשימות ששויכו לגוש ${b} במערכת הבחירות שנבחרה. הרשימות המשויכות לגוש עשויות להשתנות בין מערכות הבחירות.`];
    });
    ELECTIONS = D.meta.elections;
    KS = ELECTIONS.map((e) => e.k);
    locs = D.localities;
    rowsByK = new Map(KS.map((k) => [k, new Map()]));
    // Derive shares directly from integer vote counts, so the bloc and its list breakdown agree.
    // Do not modify the stored inputs. Each year without a classification keeps its original nulls.
    const totals=new Map(KS.map(k=>[k,{valid:0,counts:BLOCS.map(()=>0)}]));
    const mappings=new Map(KS.filter(k=>D.lists[k]).map(k=>[k,D.lists[k].map(l=>BLOCS.indexOf(l.b))]));
    D.rows.forEach((r)=>{
      const votes=D.listVotes[r.k]?.[r.id], map=mappings.get(r.k);
      if(r.b&&r.va>0&&votes&&map&&votes.length===map.length&&map.every(i=>i>=0)&&d3.sum(votes)===r.va){
        const counts=BLOCS.map(()=>0);
        votes.forEach((v,i)=>counts[map[i]]+=v);
        rowsByK.get(r.k).set(r.id,{...r,b:counts.map(v=>100*v/r.va)});
        const total=totals.get(r.k); total.valid+=r.va;counts.forEach((v,i)=>total.counts[i]+=v);
      }else rowsByK.get(r.k).set(r.id,r);
    });
    // The national line has the same coverage as the source: localities, excluding external envelopes.
    for(const [k,{valid,counts}] of totals)if(valid&&valid===d3.sum([...rowsByK.get(k).values()].filter(r=>r.b),r=>r.va))
      D.national[k]={...D.national[k],b:counts.map(v=>100*v/valid)};
    readUrl();
    initControls();
    initClusterFilter();
    initPageUi();
    initConceptHelp();
    renderAll();
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(renderAll, 150); });
    document.getElementById("loading").remove();
    // "back to menu": shown once the controls bar is scrolled out of view
    const btt = document.getElementById("back-to-top");
    btt.addEventListener("click", (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); document.getElementById("election").focus({ preventScroll: true }); });
    new IntersectionObserver(([e]) => { btt.hidden = e.isIntersecting; }).observe(document.querySelector(".section-nav"));
    document.body.dataset.ready = "1";
  }).catch((err) => {
    document.getElementById("loading").textContent = `שגיאה בטעינת הנתונים: ${err.message}. נסו לרענן את הדף.`;
    document.querySelector("main").hidden = true;
  });
})();
