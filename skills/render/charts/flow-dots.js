// The `flow-dots` chart: things flowing through stages of a path, drawn as dots travelling the
// links between nodes, with a ring at each node splitting what passes through it by status, and
// tabs for the states the work moves through. flow-dots.md says when to use it and the markup.
//
// It reads everything from the figure's own markup: the status list, each stage's table of cited
// rows, and the notes. So the numbers it draws are the numbers `fathom check` read, and a reader
// without the script, or on paper, still gets every table.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const W = 1100, ROW = 22, TOP = 36, PAD = 16, MAX_DOTS = 900;
  const TONE_BY_COUNT = {
    1: ["good"], 2: ["good", "critical"], 3: ["good", "warning", "critical"],
    4: ["good", "warning", "serious", "critical"], 5: ["good", "provisional", "warning", "serious", "critical"],
  };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const darkScheme = matchMedia("(prefers-color-scheme: dark)");
  const text = el => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const num = s => { const n = parseFloat(String(s).replace(/,/g, "")); return Number.isFinite(n) ? n : 0; };
  const fmt = n => Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 1 });
  const curve = (a, b) => { const mx = (a.x + b.x) / 2; return [a.x, a.y, mx, a.y, mx, b.y, b.x, b.y]; };
  const bez = (c, t) => { const u = 1 - t; return [u*u*u*c[0] + 3*u*u*t*c[2] + 3*u*t*t*c[4] + t*t*t*c[6], u*u*u*c[1] + 3*u*u*t*c[3] + 3*u*t*t*c[5] + t*t*t*c[7]]; };
  const isOther = key => /^other\b/i.test(key);

  function parse(fig) {
    const statuses = [...fig.querySelectorAll(":scope > .fd-statuses > li")].map((li, rank) => {
      const label = text(li.querySelector("b")) || text(li);
      return { key: li.dataset.status || slug(label), label, tone: li.dataset.tone, rank, el: li };
    });
    if (!statuses.length) statuses.push({ key: "all", label: "All", rank: 0, el: document.createElement("li") });
    const tones = TONE_BY_COUNT[statuses.length] || TONE_BY_COUNT[5];
    statuses.forEach((s, i) => { s.tone ||= tones[Math.min(i, tones.length - 1)]; s.el.dataset.tone = s.tone; });
    const findStatus = cell => {
      const want = (cell.dataset.status || text(cell)).toLowerCase();
      return statuses.find(s => s.key.toLowerCase() === want || s.label.toLowerCase() === want);
    };
    const notesIn = scope => {
      const m = new Map();
      for (const dl of scope.querySelectorAll(":scope > .fd-notes")) for (const dt of dl.querySelectorAll("dt")) {
        const dds = []; let n = dt.nextElementSibling;
        while (n && n.tagName === "DD") { dds.push(n); n = n.nextElementSibling; }
        m.set(text(dt), dds);
      }
      return m;
    };
    let columns = null, weightUnit = "", weightOne = "", seriesTitle = "";
    const seriesColor = {};
    const stages = [...fig.querySelectorAll(":scope > .fd-stage")].map((sec, i) => {
      const table = sec.querySelector("table");
      const heads = [...table.tHead.rows[0].cells];
      const roles = heads.map(th => th.dataset.fd);
      if (!columns) {
        columns = heads.map((th, j) => ({ j, role: roles[j], title: text(th), fixed: th.dataset.fdOrder === "fixed" })).filter(c => c.role === "node");
        const w = heads[roles.indexOf("weight")];
        weightUnit = text(w).toLowerCase(); weightOne = w.dataset.fdOne || weightUnit.replace(/s$/, "");
        if (roles.includes("series")) seriesTitle = text(heads[roles.indexOf("series")]);
      }
      const at = role => roles.indexOf(role);
      const rows = [...table.tBodies].flatMap(tb => [...tb.rows]).map(tr => {
        const cells = [...tr.cells];
        cells[at("weight")].classList.add("fd-num");
        const sc = at("status"), status = sc < 0 ? statuses[0] : findStatus(cells[sc]);
        if (!status) console.warn("flow-dots: no status in the legend matches", text(cells[sc]));
        const series = at("series") >= 0 ? text(cells[at("series")]) : "";
        // A series cell may carry the host's own color for it (a team or app-group palette).
        if (series && cells[at("series")].dataset.fdColor && !seriesColor[series]) seriesColor[series] = cells[at("series")].dataset.fdColor;
        const path = columns.map(c => text(cells[c.j]));
        // A still row is drawn and counted but sends no dots: nothing is moving through it now.
        // A replayed row sets out at its data-fd-start (when the work was opened, say) and is delivered at
        // its data-fd-when.
        const when = tr.dataset.fdWhen ? Date.parse(tr.dataset.fdWhen) : NaN;
        const start = tr.dataset.fdStart ? Date.parse(tr.dataset.fdStart) : NaN;
        return { series, path, n: num(text(cells[at("weight")])), status: status || statuses[statuses.length - 1], still: tr.hasAttribute("data-fd-still"),
                 when, start, id: tr.dataset.id || [series, path[path.length - 1]].join("|") };
      });
      return { i, sec, table, rows, name: text(sec.querySelector(".fd-name")) || `Stage ${i + 1}`,
               when: text(sec.querySelector(".fd-when")), notes: notesIn(sec) };
    });
    const series = [...new Set(stages.flatMap(s => s.rows.map(r => r.series)))];
    // A fixed column keeps every node in one slot across stages, so a node never jumps when the tab changes.
    for (const c of columns) if (c.fixed) {
      const k = columns.indexOf(c);
      c.slots = [...new Set(stages.flatMap(s => s.rows.map(r => r.path[k])))];
    }
    // A <script type="application/json" class="fd-node-colors"> maps node names to colors: a CSS color, or
    // {"color": …, "label": false} to fill the node but leave its name in the text color.
    let nodeColor = {};
    try { nodeColor = JSON.parse(fig.querySelector("script.fd-node-colors")?.textContent || "{}"); } catch { console.warn("flow-dots: fd-node-colors is not JSON"); }
    // data-fd-replay="<seconds>" plays the rows through time, the whole span in that many seconds.
    const replay = Number(fig.dataset.fdReplay) || 0;
    // data-fd-color-by="target" colors each link, and each dot along it, by the node it flows into.
    const colorBy = fig.dataset.fdColorBy || "";
    // data-fd-fill="ends" keeps a replay's fill on the first and last columns only.
    const fillEnds = fig.dataset.fdFill === "ends";
    return { statuses, stages, series, seriesColor, seriesTitle, columns, weightUnit, weightOne, nodeColor, replay, colorBy, fillEnds, notes: notesIn(fig) };
  }

  function mount(fig) {
    const D = parse(fig);
    if (!D.stages.length || !D.columns || D.columns.length < 2) return;
    const K = D.columns.length;
    const X = D.columns.map((_, c) => 230 + c * (W - 230 - 210) / (K - 1));
    const middle = c => c > 0 && c < K - 1;
    const unit = n => `${fmt(n)} ${n === 1 ? D.weightOne : D.weightUnit}`;
    const dotsBy = fig.dataset.fdDots || (D.series.length > 1 ? "series" : "status");
    const state = { stage: Math.max(0, D.stages.findIndex(s => s.sec.hasAttribute("data-active"))), on: new Set(D.series), focus: null, pinned: false };
    const colors = { series: {}, status: {} };
    let layout = null;

    // Build the frame around the author's markup: tabs, the stage notes stacked in one cell (the
    // tallest sets the height, so switching never moves the chart), the summary, filters, the plot.
    fig.classList.add("fd-live");
    const make = (tag, cls, parent, before) => { const e = document.createElement(tag); if (cls) e.className = cls; (parent || fig).insertBefore(e, before === undefined ? null : before); return e; };
    const anchor = fig.querySelector(":scope > .fd-stage");
    let tabs = [];
    if (D.stages.length > 1) {
      const list = make("div", "fd-tabs", fig, anchor);
      list.setAttribute("role", "tablist");
      list.style.setProperty("--fd-stages", D.stages.length);
      tabs = D.stages.map((s, i) => {
        const b = make("button", "", list);
        Object.assign(b, { type: "button", id: `${fig.id || "fd"}-tab-${i}` });
        b.setAttribute("role", "tab");
        const name = make("b", "", b); name.textContent = s.name;
        if (s.when) { const w = make("span", "", b); w.textContent = s.when; }
        b.addEventListener("click", () => select(i));
        b.addEventListener("keydown", e => {
          const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
          const j = (i + d + tabs.length) % tabs.length; tabs[j].focus(); select(j);
        });
        return b;
      });
    }
    const stack = make("div", "fd-stack", fig, anchor);
    for (const s of D.stages) stack.append(s.sec);
    const summaries = make("div", "fd-stack fd-summaries", fig, stack.nextSibling);
    summaries.setAttribute("aria-live", "polite");
    const filters = make("fieldset", "fd-filter", fig, summaries.nextSibling);
    const plot = make("div", "fd-plot", fig, filters.nextSibling);
    const tip = make("div", "fd-tip", plot); tip.hidden = true; tip.setAttribute("role", "status");
    const svg = document.createElementNS(NS, "svg"); plot.append(svg);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `${D.columns.map(c => c.title).join(", then ")}; each ring splits what passes through it by status`);
    const canvas = make("canvas", "", plot); canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    // On paper the dots can't move and the tabs can't be pressed, so every stage prints, one after
    // another, as a sankey (paper() below). The stylesheet shows this block only in print.
    const printed = make("div", "fd-print", fig, plot.nextSibling);
    const focusLine = make("p", "fd-focus", fig, printed.nextSibling);
    focusLine.setAttribute("aria-live", "polite");
    const HINT = "Hover or tap a name to follow only its paths.";
    focusLine.textContent = HINT;
    const data = make("details", "fd-data", fig, focusLine.nextSibling);
    make("summary", "", data).textContent = "The numbers behind this chart";
    for (const s of D.stages) {
      // Each stage's table names its stage, since paper prints them all, one under another.
      if (D.stages.length > 1 && !s.table.caption) { const cap = s.table.createCaption(); cap.className = "fd-stage-cap"; cap.textContent = s.name; }
      data.append(s.table);
    }
    const legend = fig.querySelector(":scope > .fd-statuses");
    if (legend) fig.insertBefore(legend, data);
    const newKey = make("p", "fd-newkey", fig, data);

    if (D.series.length > 1) {
      make("legend", "", filters).textContent = "Show";
      D.series.forEach((name, i) => {
        const label = make("label", "", filters);
        const box = make("input", "", label); Object.assign(box, { type: "checkbox", checked: true, value: name });
        const sw = make("i", "", label); sw.style.setProperty("--c", D.seriesColor[name] || `var(--fd-s${Math.min(i, 4) + 1})`);
        label.append(name);
        box.addEventListener("change", () => { box.checked ? state.on.add(name) : state.on.delete(name); state.pinned = false; state.focus = null; draw(); });
      });
    } else filters.hidden = true;

    // Canvas needs a resolved color. Reading a custom property returns its declared text, which on a
    // page themed with light-dark() or color-mix() is not a color a canvas can paint; a computed
    // `color` always resolves, in the current scheme.
    const probe = make("i", "", fig); probe.hidden = true; probe.setAttribute("aria-hidden", "true");
    const resolve = value => { probe.style.color = ""; probe.style.color = value; return getComputedStyle(probe).color || "#888"; };
    const resolveColors = () => {
      D.series.forEach((s, i) => colors.series[s] = resolve(D.seriesColor[s] || `var(--fd-s${Math.min(i, 4) + 1})`));
      for (const s of D.statuses) colors.status[s.key] = resolve(`var(--fd-${s.tone})`);
    };
    const visible = stage => stage.rows.filter(r => state.on.has(r.series));

    function tally(stage) {
      const t = { total: 0 }; for (const s of D.statuses) t[s.key] = 0;
      for (const r of visible(stage)) { t[r.status.key] += r.n; t.total += r.n; }
      return t;
    }

    // What changed since the previous stage, matched by each row's id: weight that left a status
    // went to the statuses that gained it, best to best, so "3 audited → verified" reads directly.
    function changes(i) {
      if (!i) return null;
      const per = new Map();
      const add = (stage, side) => { for (const r of visible(stage)) { const m = per.get(r.id) || { was: {}, now: {}, rows: [] }; m[side][r.status.key] = (m[side][r.status.key] || 0) + r.n; if (side === "now") m.rows.push(r); per.set(r.id, m); } };
      add(D.stages[i - 1], "was"); add(D.stages[i], "now");
      const moves = new Map(), gainRow = new Map();
      let removed = 0;
      for (const m of per.values()) {
        const out = [], into = [];
        for (const s of D.statuses) {
          const d = (m.now[s.key] || 0) - (m.was[s.key] || 0);
          if (d < 0) out.push([s, -d]); else if (d > 0) into.push([s, d]);
        }
        const better = new Map();
        while (out.length && into.length) {
          const n = Math.min(out[0][1], into[0][1]), a = out[0][0], b = into[0][0];
          const k = `${a.key}>${b.key}`; moves.set(k, { a, b, n: (moves.get(k)?.n || 0) + n });
          if (b.rank < a.rank) better.set(b.key, (better.get(b.key) || 0) + n);
          if (!(out[0][1] -= n)) out.shift(); if (!(into[0][1] -= n)) into.shift();
        }
        for (const [s, n] of out) removed += n;
        for (const r of m.rows) { const left = better.get(r.status.key) || 0; if (left) { const n = Math.min(left, r.n); gainRow.set(r, n); better.set(r.status.key, left - n); } }
      }
      return { moves: [...moves.values()].sort((a, b) => b.n - a.n), removed, gainRow };
    }

    // The tallest column across every stage, so the chart keeps one height on every tab.
    function rowsNeeded() {
      let most = 6;
      for (const s of D.stages) for (let c = 0; c < K; c++) {
        const n = D.columns[c].slots ? D.columns[c].slots.length : new Set(visible(s).map(r => r.path[c])).size;
        most = Math.max(most, Math.ceil(n * (middle(c) ? 2.4 : 1)));
      }
      return most;
    }

    function build(stage) {
      const rows = visible(stage);
      const cols = D.columns.map(() => new Map());
      for (const r of rows) r.path.forEach((key, c) => {
        const m = cols[c];
        if (!m.has(key)) m.set(key, { key, col: c, total: 0, mix: {}, series: new Set() });
        const n = m.get(key); n.total += r.n; n.mix[r.status.key] = (n.mix[r.status.key] || 0) + r.n; n.series.add(r.series);
      });
      const H = TOP + rowsNeeded() * ROW + PAD;
      const link = new Map();
      for (const r of rows) for (let c = 0; c < K - 1; c++) {
        const k = `${c}|${r.path[c]}`; if (!link.has(k)) link.set(k, new Map());
        link.get(k).set(r.path[c + 1], (link.get(k).get(r.path[c + 1]) || 0) + r.n);
      }
      const center = (c, n) => { let sum = 0, w = 0; for (const [k, x] of link.get(`${c}|${n.key}`) || []) { sum += cols[c + 1].get(k).y * x; w += x; } return w ? sum / w : 0; };
      // The last column leads: most first, "Other" last. Each column to its left sits beside what it flows into.
      for (let c = K - 1; c >= 0; c--) {
        const list = [...cols[c].values()];
        const col = D.columns[c];
        if (col.slots) {
          const gap = (H - TOP - PAD) / col.slots.length;
          for (const n of list) n.y = TOP + gap * (col.slots.indexOf(n.key) + 0.5);
        } else {
          list.sort(c === K - 1
            ? (a, b) => isOther(a.key) - isOther(b.key) || b.total - a.total || a.key.localeCompare(b.key)
            : (a, b) => center(c, a) - center(c, b) || b.total - a.total);
          const gap = (H - TOP - PAD) / Math.max(list.length, 1);
          list.forEach((n, i) => n.y = TOP + gap * (i + 0.5));
        }
        for (const n of list) n.x = X[c];
      }
      const edges = new Map();
      const paths = rows.filter(r => r.n > 0).map(r => {
        const nodes = r.path.map((k, c) => cols[c].get(k));
        const segs = nodes.slice(1).map((b, c) => {
          const a = nodes[c], k = `${c}|${a.key}|${b.key}|${D.colorBy === "target" ? "" : r.series}`;
          const e = edges.get(k) || { a, b, series: r.series, n: 0, moving: false }; e.n += r.n; e.moving ||= !r.still; edges.set(k, e); return e;
        });
        return { row: r, nodes, segs };
      });
      return { H, cols, nodes: cols.flatMap(m => [...m.values()]), edges: [...edges.values()], paths };
    }

    const el = (name, attrs, parent) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
    const ring = (g, n, r) => {
      const total = n.total || 1, C = 2 * Math.PI * r; let at = 0;
      for (const s of D.statuses) {
        const v = n.mix[s.key]; if (!v) continue;
        const len = C * v / total;
        el("circle", { cx: n.x, cy: n.y, r, fill: "none", stroke: colors.status[s.key], "stroke-width": 3.2,
          "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": -at, transform: `rotate(-90 ${n.x} ${n.y})` }, g);
        at += len;
      }
    };
    const best = D.statuses[0];
    const worstOf = n => [...D.statuses].reverse().find(s => n.mix[s.key]);
    const describe = n => n.total
      ? `${n.key}: ${unit(n.total)}, ${Math.round(100 * (n.mix[best.key] || 0) / n.total)}% ${best.label.toLowerCase()}, worst ${worstOf(n).label.toLowerCase()}`
      : `${n.key}: idle in this stage`;

    function summarize(i) {
      const stage = D.stages[i], t = tally(stage), ch = changes(i);
      const base = Math.max(...D.stages.map(s => tally(s).total), 1);
      const first = tally(D.stages[0]).total;
      const gone = i ? Math.max(0, first - t.total) : 0;
      const segs = tt => D.statuses.map(s => tt[s.key] ? `<i class="seg" data-tone="${s.tone}" style="flex-basis:${(100 * tt[s.key] / base).toFixed(3)}%"></i>` : "").join("");
      const wrap = make("div", "fd-summary");
      const bar = make("div", "fd-bar", wrap);
      bar.innerHTML = segs(t) + (gone ? `<i class="seg gone" style="flex-basis:${(100 * gone / base).toFixed(3)}%"></i>` : "");
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", D.statuses.map(s => `${fmt(t[s.key])} ${s.label}`).join(", ") + (gone ? `, ${fmt(gone)} gone` : ""));
      if (i) { const ghost = make("div", "fd-bar fd-ghost", wrap); ghost.setAttribute("aria-hidden", "true"); const p = tally(D.stages[i - 1]); ghost.innerHTML = segs(p) + (i > 1 && first > p.total ? `<i class="seg gone" style="flex-basis:${(100 * (first - p.total) / base).toFixed(3)}%"></i>` : ""); }
      const key = make("p", "fd-counts", wrap);
      const head = make("span", "fd-muted", key); head.textContent = `${unit(t.total)}:`;
      for (const s of D.statuses) { const x = make("span", "", key); x.dataset.tone = s.tone; x.innerHTML = `<i></i><b>${fmt(t[s.key])}</b> `; x.append(s.label.toLowerCase()); }
      if (gone) { const x = make("span", "", key); x.dataset.tone = "gone"; x.innerHTML = `<i></i><b>${fmt(gone)}</b> gone`; }
      const moves = make("p", "fd-moves", wrap);
      if (!ch) moves.textContent = "The starting point; each later step shows what moved since the one before it.";
      else if (!ch.moves.length && !ch.removed) moves.textContent = `Nothing changes status since ${D.stages[i - 1].name}.`;
      else {
        make("span", "fd-muted", moves).textContent = `Since ${D.stages[i - 1].name}:`;
        for (const m of ch.moves) {
          const x = make("span", m.b.rank > m.a.rank ? "worse" : "", moves);
          x.innerHTML = `<b>${fmt(m.n)}</b> `; x.append(`${m.a.label.toLowerCase()} → `);
          const em = make("em", "", x); em.dataset.tone = m.b.tone; em.textContent = m.b.label.toLowerCase();
        }
        if (ch.removed) { const x = make("span", "", moves); x.innerHTML = `<b>${fmt(ch.removed)}</b> gone`; }
        make("span", "fd-muted", moves).textContent = "The thin bar is the step before.";
      }
      return wrap;
    }

    function draw() {
      if (heldDot) hold(null);  // a redraw clears the dots, so nothing stays held
      resolveColors();
      const i = state.stage, stage = D.stages[i];
      tabs.forEach((t, j) => { t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      D.stages.forEach((s, j) => { s.sec.toggleAttribute("data-active", j === i); s.table.hidden = j !== i; });
      summaries.replaceChildren(...D.stages.map((_, j) => { const s = summarize(j); s.toggleAttribute("data-active", j === i); return s; }));
      layout = build(stage);
      svg.setAttribute("viewBox", `0 0 ${W} ${layout.H}`);
      svg.textContent = "";
      D.columns.forEach((c, k) => { const t = el("text", { x: X[k], y: 14, class: "fd-col", "text-anchor": k === 0 ? "end" : k === K - 1 ? "start" : "middle" }, svg); t.textContent = c.title; });
      if (!layout.paths.length) { const t = el("text", { x: W / 2, y: layout.H / 2, "text-anchor": "middle", class: "fd-count" }, svg); t.textContent = "Nothing selected"; }
      if (D.replay) {
        const timed = layout.paths.filter(p => !p.row.still && !Number.isNaN(p.row.when));
        // The span runs from the first delivery to the last; work opened before it sets out at its start.
        replay.t0 = Math.min(...timed.map(p => p.row.when)); replay.t1 = Math.max(...timed.map(p => p.row.when));
        const from = p => Math.max(replay.t0, Number.isNaN(p.row.start) ? p.row.when : Math.min(p.row.start, p.row.when));
        replay.timed = timed.map(p => ({ p, from: from(p), to: p.row.when })).sort((a, b) => a.from - b.from);
        replay.at = 0; replay.next = 0; replay.hold = 0; replay.arrived = new Map();
        // The replay's date: as the first column drains, it says when the work set out. It is placed once
        // the nodes are (below).
        replay.clock = null; replay.day = "";
        if (timed.length && !reduceMotion.matches) {
          replay.clock = el("text", { class: "fd-clock", "aria-hidden": "true" }, svg);
          tick(replay.t0);
        }
      }
      for (const n of layout.nodes) { const spec = D.nodeColor[n.key]; n.c0 = spec ? resolve(spec.color || spec) : null; }
      const edgeColor = e => (D.colorBy === "target" && e.b.c0) || colors.series[e.series];
      const eg = el("g", {}, svg);
      // The date sits under a first column of one node, the chart's source; with several, under the column.
      if (replay.clock) {
        const one = layout.cols[0].size === 1 && [...layout.cols[0].values()][0];
        const at = one ? { x: one.x, y: one.y + 26, a: "middle" } : { x: X[0] - 15, y: layout.H - 3, a: "end" };
        for (const [k, v] of [["x", at.x], ["y", at.y], ["text-anchor", at.a]]) replay.clock.setAttribute(k, v);
      }
      const widest = Math.max(1, ...layout.edges.map(e => e.n));
      for (const e of layout.edges) {
        e.c = curve(e.a, e.b);
        e.el = el("path", { class: e.moving ? "fd-edge" : "fd-edge still", d: `M${e.c[0]},${e.c[1]} C${e.c[2]},${e.c[3]} ${e.c[4]},${e.c[5]} ${e.c[6]},${e.c[7]}`,
          stroke: edgeColor(e), "stroke-width": 1 + 9 * Math.sqrt(e.n / widest) }, eg);
      }
      // A node the previous stage didn't have is new: a filled halo marks it, so what a step adds stands out.
      const prev = i ? build(D.stages[i - 1]) : null;
      const ch = changes(i);
      const gain = new Map();
      if (ch) for (const p of layout.paths) { const n = ch.gainRow.get(p.row); if (n) for (const node of p.nodes) gain.set(node, (gain.get(node) || 0) + n); }
      let anyNew = false;
      const ng = el("g", {}, svg);
      for (const n of layout.nodes) {
        const g = el("g", { class: "fd-node", tabindex: "0", role: "button", "aria-label": describe(n) }, ng);
        const r = n.col === K - 1 ? 6 : 7.5, mid = middle(n.col);
        n.isNew = !!prev && !prev.cols[n.col].has(n.key);
        anyNew ||= n.isNew;
        if (n.isNew) { g.classList.add("new"); el("circle", { cx: n.x, cy: n.y, r: r + 7, class: "fd-halo" }, g); }
        el("circle", { cx: n.x, cy: n.y, r: r + 2, class: "fd-hole" }, g);
        if (n.total) ring(g, n, r);
        else { g.classList.add("idle"); el("circle", { cx: n.x, cy: n.y, r, class: "fd-idle" }, g); }
        const nc = n.c0, spec = D.nodeColor[n.key];
        const fill = nc ? el("circle", { cx: n.x, cy: n.y, r: r - 1.6, fill: nc }, g) : null;
        if (!nc && n.col === 0 && n.series.size === 1 && D.series.length > 1) el("circle", { cx: n.x, cy: n.y, r: 3, fill: colors.series[[...n.series][0]] }, g);
        // In a replay a node past the first column starts faint and fills like a glass, to the share of
        // its weight that has reached it; a first-column node starts full and drains as its dots leave.
        // The level moves only when a dot arrives or leaves.
        n.pie = null;
        if (D.replay && !reduceMotion.matches && !(D.fillEnds && middle(n.col))) {
          if (fill) fill.style.opacity = "0.22";
          const pc = nc || (n.series.size === 1 ? colors.series[[...n.series][0]] : resolve("var(--fd-ink)"));
          liquid(g, n, pc, r - 1.6);
          pie(n);
        }
        if (mid) {
          // Name and count on one line above the node, so a dense middle column doesn't run one node's
          // count into the next node's name.
          const t = el("text", { x: n.x, y: n.y - 13, "text-anchor": "middle" }, g); t.textContent = n.key;
          if (nc && spec.label !== false) { t.style.fill = nc; t.style.fontWeight = "650"; }
          el("tspan", { class: "fd-count", dx: 6 }, t).textContent = n.total ? fmt(n.total) : "idle";
        } else {
          const right = n.col === K - 1;
          const t = el("text", { x: right ? n.x + 13 : n.x - 15, y: n.y + 4, "text-anchor": right ? "start" : "end" }, g);
          t.textContent = n.key;
          if (nc && spec.label !== false) { t.style.fill = nc; t.style.fontWeight = "650"; }
          el("tspan", { class: "fd-count", dx: 6 }, t).textContent = n.total ? fmt(n.total) : "idle";
          if (gain.get(n)) el("tspan", { class: "fd-gain", dx: 6 }, t).textContent = `›${fmt(gain.get(n))}`;
        }
        if (mid && gain.get(n)) el("text", { class: "fd-gain", x: n.x + 13, y: n.y + 4 }, g).textContent = `›${fmt(gain.get(n))}`;
        n.el = g;
        const on = () => { clearTimeout(tipTimer); setFocus(n); };
        const off = () => { if (!state.pinned) tipTimer = setTimeout(() => { if (!tipHover) setFocus(null); }, 220); };
        g.addEventListener("mouseenter", on); g.addEventListener("mouseleave", off);
        g.addEventListener("focus", on); g.addEventListener("blur", off);
        g.addEventListener("click", () => { state.pinned = !(state.focus === n && state.pinned); setFocus(state.pinned ? n : null); });
      }
      newKey.replaceChildren();
      if (anyNew || ch?.gainRow.size) {
        if (anyNew) { const s = make("span", "", newKey); make("i", "fd-halo-key", s); s.append(`New since ${D.stages[i - 1].name}`); }
        if (ch?.gainRow.size) { const s = make("span", "", newKey); make("b", "fd-gain", s).textContent = "›n"; s.append(`moved to a better status since ${D.stages[i - 1].name}`); }
      }
      // Kept in the layout when empty, so a step without changes doesn't shift what follows.
      newKey.style.visibility = newKey.childNodes.length ? "" : "hidden";
      if (!newKey.childNodes.length) newKey.textContent = "\u00a0";
      state.focus = null; setFocus(null);
      sizeCanvas();
      dots.length = 0;
      paper();
    }

    // A stage as a sankey, for paper: each column's nodes are bars as tall as their weight, and each
    // link a ribbon as wide as its weight. Status takes the color, since paper has one color channel to
    // spend and status is what the ring carried; the series stay in the tables. Each bar takes the
    // colors of the ribbons where they touch it, so its split by status lines up with them. A node too
    // small to label gets room for its name, never a thicker bar.
    // The paper layout's node order, one for every stage so the printed stages compare: each node sits
    // near what it connects to (a few barycenter sweeps over every stage's weight), so ribbons from one
    // source stay together instead of crossing the chart. A fixed column keeps its slots.
    function paperOrder() {
      const w = new Map(), size = D.columns.map(() => new Map());
      for (const s of D.stages) for (const r of visible(s)) r.path.forEach((key, c) => {
        size[c].set(key, (size[c].get(key) || 0) + r.n);
        if (c < K - 1) { const e = `${c}|${key}|${r.path[c + 1]}`; w.set(e, (w.get(e) || 0) + r.n); }
      });
      const pos = size.map((m, c) => new Map((D.columns[c].slots || [...m.keys()].sort((a, b) => m.get(b) - m.get(a) || a.localeCompare(b))).map((k, i) => [k, i])));
      const center = (c, key, side) => {
        let sum = 0, n = 0;
        for (const [e, x] of w) {
          const [cc, a, b] = e.split("|"); if (+cc !== (side < 0 ? c - 1 : c)) continue;
          if (side < 0 && b === key) { sum += pos[c - 1].get(a) * x; n += x; }
          if (side > 0 && a === key) { sum += pos[c + 1].get(b) * x; n += x; }
        }
        return n ? sum / n : pos[c].get(key);
      };
      const sweep = (c, side) => {
        if (D.columns[c].slots) return;
        const keys = [...pos[c].keys()], at = new Map(keys.map(k => [k, center(c, k, side)]));
        keys.sort((a, b) => at.get(a) - at.get(b) || size[c].get(b) - size[c].get(a) || a.localeCompare(b));
        pos[c] = new Map(keys.map((k, i) => [k, i]));
      };
      for (let pass = 0; pass < 4; pass++) {
        for (let c = 1; c < K; c++) sweep(c, -1);
        for (let c = K - 2; c >= 0; c--) sweep(c, 1);
      }
      return pos;
    }

    function sankey(stage, pos) {
      const L = build(stage), rank = s => D.statuses.indexOf(s);
      const total = Math.max(1, ...L.cols.map(m => [...m.values()].reduce((s, n) => s + n.total, 0)));
      const BAR = 10, GAP = 5, MIN = 15, SPAN = 300, TOPS = 26, k = SPAN / total;
      const lists = L.cols.map((m, c) => [...m.values()].sort((a, b) => pos[c].get(a.key) - pos[c].get(b.key)));
      const tall = lists.map(list => list.reduce((y, n) => {
        n.h = n.total ? Math.max(n.total * k, 1.5) : 0;
        n.slot = Math.max(n.h, MIN);
        return y + n.slot + GAP;
      }, 0) - GAP);
      const H = Math.max(...tall);
      lists.forEach((list, c) => {
        let y = TOPS + (H - tall[c]) / 2;
        for (const n of list) { n.top = y + (n.slot - n.h) / 2; n.out = n.top; n.in = n.top; y += n.slot + GAP; }
      });
      const flows = new Map();
      for (const r of visible(stage)) if (r.n > 0) for (let c = 0; c < K - 1; c++) {
        const a = L.cols[c].get(r.path[c]), b = L.cols[c + 1].get(r.path[c + 1]), key = `${c}|${a.key}|${b.key}|${r.status.key}`;
        const f = flows.get(key) || { a, b, s: r.status, n: 0 }; f.n += r.n; flows.set(key, f);
      }
      const list = [...flows.values()];
      // Ribbons leave a node in the order of where they go, and arrive in the order of where they came
      // from, so they cross as little as the layout allows; status breaks ties.
      const by = (other) => (f, g) => f[other].top - g[other].top || rank(f.s) - rank(g.s);
      for (const f of [...list].sort(by("b"))) { f.y0 = f.a.out; f.a.out += f.n * k; f.a.outs = [...(f.a.outs || []), f]; }
      for (const f of [...list].sort(by("a"))) { f.y1 = f.b.in; f.b.in += f.n * k; f.b.ins = [...(f.b.ins || []), f]; }
      const sv = document.createElementNS(NS, "svg");
      sv.setAttribute("class", "fd-sankey");
      sv.setAttribute("viewBox", `0 0 ${W} ${TOPS + H + PAD}`);
      sv.setAttribute("role", "img");
      sv.setAttribute("aria-label", `${stage.name}: ${D.columns.map(c => c.title).join(", then ")}, each link as wide as its weight and colored by status`);
      D.columns.forEach((c, j) => { const t = el("text", { x: X[j], y: 14, class: "fd-col", "text-anchor": j === 0 ? "end" : j === K - 1 ? "start" : "middle" }, sv); t.textContent = c.title; });
      // Ribbons are opaque tints, widest first, so a thin ribbon crossing a wide one stays on top and
      // neighbors of one status don't leave seams where translucent edges overlap.
      const rg = el("g", {}, sv);
      for (const f of [...list].sort((f, g) => g.n - f.n)) {
        const w = f.n * k, x0 = f.a.x + BAR / 2, x1 = f.b.x - BAR / 2, mx = (x0 + x1) / 2;
        el("path", { class: "fd-ribbon", "data-tone": f.s.tone,
          d: `M${x0},${f.y0} C${mx},${f.y0} ${mx},${f.y1} ${x1},${f.y1} L${x1},${f.y1 + w} C${mx},${f.y1 + w} ${mx},${f.y0 + w} ${x0},${f.y0 + w} Z` }, rg);
      }
      // A bar is colored by the ribbons where they touch it: arrivals on its left half, departures on its
      // right (the whole bar at either end of the chart), so its split by status lines up with them.
      const strip = (g, fs, x, w, at) => { for (const f of fs || []) el("rect", { x, y: f[at], width: w, height: Math.max(f.n * k, 1.5), "data-tone": f.s.tone }, g); };
      for (const list of lists) for (const n of list) {
        const g = el("g", { class: "fd-bar-node" }, sv), x = n.x - BAR / 2;
        if (n.col === 0) strip(g, n.outs, x, BAR, "y0");
        else if (n.col === K - 1) strip(g, n.ins, x, BAR, "y1");
        else { strip(g, n.ins, x, BAR / 2, "y1"); strip(g, n.outs, n.x, BAR / 2, "y0"); }
        if (!n.total) el("line", { x1: n.x - BAR / 2, x2: n.x + BAR / 2, y1: n.top, y2: n.top, class: "fd-idle" }, g);
        const left = n.col === 0;
        const t = el("text", { x: left ? n.x - BAR / 2 - 6 : n.x + BAR / 2 + 6, y: n.top + n.h / 2 + 4, "text-anchor": left ? "end" : "start" }, g);
        t.textContent = n.key;
        el("tspan", { class: "fd-count", dx: 6 }, t).textContent = n.total ? fmt(n.total) : "idle";
      }
      return sv;
    }

    // Every stage for paper, in order: its name, its note, its summary, and its sankey.
    function paper() {
      const pos = paperOrder();
      printed.replaceChildren(...D.stages.map((s, j) => {
        const box = document.createElement("section");
        box.className = "fd-print-stage";
        if (D.stages.length > 1) {
          const h = document.createElement("h4");
          h.textContent = `${j + 1}  ${s.name}`;
          if (s.when) { const w = document.createElement("span"); w.textContent = s.when; h.append(w); }
          box.append(h);
        }
        const note = s.sec.querySelector(".fd-note");
        if (note) box.append(note.cloneNode(true));
        box.append(summarize(j), sankey(s, pos));
        return box;
      }));
    }

    let tipTimer = null, tipHover = false;
    tip.addEventListener("mouseenter", () => { tipHover = true; clearTimeout(tipTimer); });
    tip.addEventListener("mouseleave", () => { tipHover = false; if (!state.pinned) tipTimer = setTimeout(() => setFocus(null), 120); });
    const touches = (p, n) => p.nodes.includes(n);

    function showTip(n) {
      if (!n) { tip.hidden = true; return; }
      tip.replaceChildren();
      make("b", "", tip).textContent = n.key;
      const notes = D.stages[state.stage].notes.get(n.key) || D.notes.get(n.key) || [];
      for (const dd of notes) { const d = make("div", "fd-note", tip); d.append(...[...dd.childNodes].map(x => x.cloneNode(true))); }
      const list = make("ul", "", tip);
      for (const s of D.statuses) if (n.mix[s.key]) { const li = make("li", "", list); make("span", "", li).textContent = s.label; const v = make("span", "", li); v.dataset.tone = s.tone; v.textContent = fmt(n.mix[s.key]); }
      if (D.series.length > 1 && n.series.size > 1) {
        const by = new Map(); for (const p of layout.paths) if (touches(p, n)) by.set(p.row.series, (by.get(p.row.series) || 0) + p.row.n);
        for (const [s, v] of by) { const li = make("li", "fd-by", list); make("span", "", li).textContent = s; make("span", "", li).textContent = fmt(v); }
      }
      make("div", "fd-muted", tip).textContent = n.total ? `${unit(n.total)} in all` : "Nothing passes through it in this step.";
      const copy = make("button", "fd-copy", tip);
      Object.assign(copy, { type: "button", title: "Copy these details" });
      copy.setAttribute("aria-label", "Copy these details");
      copy.innerHTML = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
      copy.addEventListener("click", async () => {
        const lines = [n.key, ...notes.map(text), ...[...list.children].map(li => `- ${text(li.children[0])}: ${text(li.children[1])}`)];
        try { await navigator.clipboard.writeText(lines.join("\n")); copy.classList.add("done"); copy.setAttribute("aria-label", "Copied"); }
        catch { const r = document.createRange(); r.selectNodeContents(tip); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); copy.title = "Selected; copy with your keyboard"; }
      });
      tip.hidden = false;
      const sx = svg.getBoundingClientRect().width / W;
      let x = n.x * sx + 14, y = n.y * sx - 10;
      if (x + tip.offsetWidth > plot.clientWidth + plot.scrollLeft) x = n.x * sx - tip.offsetWidth - 14;
      tip.style.left = `${Math.max(4, x)}px`; tip.style.top = `${Math.max(4, Math.min(y, svg.getBoundingClientRect().height - tip.offsetHeight - 4))}px`;
    }

    function setFocus(n) {
      state.focus = n;
      svg.classList.toggle("focused", !!n);
      const paths = n ? layout.paths.filter(p => touches(p, n)) : [];
      const onEdges = new Set(paths.flatMap(p => p.segs)), onNodes = new Set(paths.flatMap(p => p.nodes));
      if (n) onNodes.add(n);
      for (const e of layout.edges) e.el.classList.toggle("on", onEdges.has(e));
      for (const x of layout.nodes) x.el.classList.toggle("on", onNodes.has(x));
      focusLine.textContent = n ? describe(n) : HINT;
      focusLine.classList.toggle("active", !!n);
      showTip(n);
    }

    function select(i) { state.stage = i; state.pinned = false; draw(); }

    let scale = 1;
    function sizeCanvas() {
      const r = svg.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      canvas.style.width = `${r.width}px`; canvas.style.height = `${r.height}px`;
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      scale = r.width / W;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    }

    // Dots: each path draws dots in proportion to its weight, so density is volume.
    const dots = [];
    let last = performance.now(), carry = 0, onScreen = true;
    new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }).observe(fig);
    // A replay's clock: seconds into the loop, the next row to send, and what each node has seen.
    const replay = { timed: [], at: 0, next: 0, hold: 0, arrived: new Map(), clock: null, day: "" };
    // A dot's trip grows with the log of how long its work was open: on the replay's own clock most
    // changes (open a day or so) would flash across in a frame, so a quick one takes about two seconds
    // and one open for months about nine, and the spread still reads.
    const PAUSE = 1.5, DAY = 864e5, trip = ms => 1.6 + 1.1 * Math.log2(1 + Math.max(0, ms) / DAY);
    // A node's liquid: a wave clipped to the node, whose surface sits just under the node when empty and
    // just over it when full. The level is a transform the stylesheet eases; the wave drifts in CSS, so
    // nothing runs per frame for it.
    let clips = 0;
    const clipId = `fd-clip-${Math.random().toString(36).slice(2, 8)}`;
    function liquid(g, n, color, R) {
      const id = `${clipId}-${clips++}`, L = R * 1.6, A = Math.max(0.6, R * 0.14), y0 = n.y + R + A;
      el("circle", { cx: n.x, cy: n.y, r: R }, el("clipPath", { id }, g));
      const level = el("g", { class: "fd-level" }, el("g", { "clip-path": `url(#${id})` }, g));
      const x0 = n.x - R - 2 * L;
      let d = `M ${x0} ${y0}`;
      for (let x = x0; x < n.x + R + L; x += L) d += ` q ${L / 4} ${-A} ${L / 2} 0 t ${L / 2} 0`;
      d += ` V ${y0 + 2 * R + 2 * A} H ${x0} Z`;
      el("path", { class: "fd-wave", d, fill: color, style: `--fd-wl: ${L.toFixed(2)}px` }, level);
      n.pie = level; n.pieH = 2 * R + 2 * A;
    }
    function pie(n) {
      if (!n.pie) return;
      const got = Math.min(1, (replay.arrived.get(n) || 0) / (n.total || 1));
      const f = n.col === 0 ? 1 - got : got;
      n.pie.style.transform = `translateY(${(-f * n.pieH).toFixed(2)}px)`;
    }
    // The date under the first column, rewritten only when the day changes, not on every frame.
    const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    function tick(time) {
      if (!replay.clock) return;
      const day = DATE.format(time);
      if (day !== replay.day) replay.clock.textContent = replay.day = day;
    }
    function reach(n, w) { replay.arrived.set(n, (replay.arrived.get(n) || 0) + w); pie(n); }
    function replayStep(dt) {
      if (!replay.timed.length) return;
      replay.at += dt;
      // Once the span has played and its last dot has landed, hold the full nodes a moment, then start over.
      if (replay.at > D.replay && !dots.length && (replay.hold += dt) > PAUSE) {
        replay.at = 0; replay.next = 0; replay.hold = 0; replay.arrived.clear();
        for (const n of layout.nodes) pie(n);
      }
      const span = Math.max(1, replay.t1 - replay.t0);
      const time = replay.t0 + Math.min(1, replay.at / D.replay) * span;
      tick(time);
      while (replay.next < replay.timed.length && replay.timed[replay.next].from <= time) {
        const { p, from, to } = replay.timed[replay.next++];
        reach(p.nodes[0], p.row.n);
        if (dots.length < MAX_DOTS) dots.push({ p, t: 0, hit: 0, speed: (K - 1) / trip(to - from), j: (Math.random() - 0.5) * 3 });
      }
    }
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (onScreen && layout && !document.hidden) {
        // Holding a dot pauses them all: nothing sets out, moves, or lands until it is let go.
        if (!reduceMotion.matches && heldDot) { /* paused */ }
        else if (!reduceMotion.matches) {
          if (D.replay) replayStep(dt);
          else {
          const pool = (state.focus ? layout.paths.filter(p => touches(p, state.focus)) : layout.paths).filter(p => !p.row.still);
          const sum = pool.reduce((s, p) => s + p.row.n, 0);
          carry += dt * Math.min(140, 18 + pool.length * 4);
          while (carry >= 1 && dots.length < MAX_DOTS && sum) {
            carry -= 1;
            let x = Math.random() * sum, p = pool[0];
            for (const q of pool) { x -= q.row.n; if (x <= 0) { p = q; break; } }
            dots.push({ p, t: 0, speed: 0.42 + Math.random() * 0.14, j: (Math.random() - 0.5) * 3 });
          }
          if (!sum) carry = 0;
          }
          for (const d of dots) {
            d.t += dt * d.speed;
            // A replayed dot counts toward each node as it reaches it.
            if (D.replay) for (const at = Math.min(Math.floor(d.t), K - 1); d.hit < at;) reach(d.p.nodes[++d.hit], d.p.row.n);
          }
          for (let k = dots.length - 1; k >= 0; k--) if (dots[k].t >= K - 1) dots.splice(k, 1);
        } else if (reduceMotion.matches) dots.length = 0;
        ctx.clearRect(0, 0, W, layout.H);
        // While a dot is held, the rest fall back: faint and soft, so the held one reads at a glance.
        const paint = (d, r) => {
          const s = Math.min(Math.floor(d.t), d.p.segs.length - 1), [x, y] = bez(d.p.segs[s].c, Math.min(1, d.t - s));
          ctx.fillStyle = (D.colorBy === "target" && d.p.nodes[s + 1].c0)
            || (dotsBy === "status" ? colors.status[d.p.row.status.key] : colors.series[d.p.row.series]);
          ctx.beginPath(); ctx.arc(x, y + d.j, r, 0, Math.PI * 2); ctx.fill();
        };
        const held = heldDot && dots.includes(heldDot) ? heldDot : null;
        ctx.globalAlpha = held ? 0.16 : 0.85;
        ctx.filter = held ? "blur(1.5px)" : "none";
        for (const d of dots) if (d !== held && !(state.focus && !touches(d.p, state.focus))) paint(d, 2.4);
        ctx.filter = "none";
        if (held) {
          const [x, y] = dotAt(held);
          ctx.globalAlpha = 1; paint(held, 4.5);
          ctx.lineWidth = 2; ctx.strokeStyle = resolve("var(--fd-ink)");
          ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
        }
      }
      requestAnimationFrame(frame);
    }

    // A dot under the pointer holds still and names the row it belongs to. The catch radius is wide
    // enough to take a moving dot, and stays wider while one is held so it doesn't slip away.
    let heldDot = null;
    const HIT = 12;
    const dotAt = d => { const s = Math.min(Math.floor(d.t), d.p.segs.length - 1), [x, y] = bez(d.p.segs[s].c, Math.min(1, d.t - s)); return [x, y + d.j]; };
    function showDotTip(d) {
      const row = d.p.row;
      tip.replaceChildren();
      const head = row.path[row.path.length - 1];
      make("b", "", tip).textContent = head;
      const list = make("ul", "", tip);
      const add = (k, v, tone) => { const li = make("li", "", list); make("span", "fd-muted", li).textContent = k; const x = make("span", "", li); x.textContent = v; if (tone) x.dataset.tone = tone; };
      if (row.series && D.series.length > 1 && row.series !== head) add(D.seriesTitle || "Series", row.series);
      D.columns.slice(0, -1).forEach((c, k) => add(c.title, row.path[k]));
      add("Status", row.status.label, row.status.tone);
      make("div", "fd-muted", tip).textContent = unit(row.n);
      tip.hidden = false;
      const [x, y] = dotAt(d);
      let left = x * scale + 14, top = y * scale - 10;
      if (left + tip.offsetWidth > plot.clientWidth + plot.scrollLeft) left = x * scale - tip.offsetWidth - 14;
      tip.style.left = `${Math.max(4, left)}px`; tip.style.top = `${Math.max(4, Math.min(top, svg.getBoundingClientRect().height - tip.offsetHeight - 4))}px`;
    }
    plot.addEventListener("pointermove", e => {
      if (!layout || state.pinned || e.target.closest(".fd-node, .fd-tip")) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
      const within = (d, px) => { const [dx, dy] = dotAt(d); return (dx - x) ** 2 + (dy - y) ** 2 <= (px / scale) ** 2; };
      let best = heldDot && dots.includes(heldDot) && within(heldDot, HIT * 1.6) ? heldDot : null;
      if (!best) {
        let bd = (HIT / scale) ** 2;
        for (const d of dots) {
          if (state.focus && !touches(d.p, state.focus)) continue;
          const [dx, dy] = dotAt(d), q = (dx - x) ** 2 + (dy - y) ** 2;
          if (q < bd) { bd = q; best = d; }
        }
      }
      if (best === heldDot) return;
      hold(best);
      if (best) showDotTip(best); else showTip(state.focus);
    });
    plot.addEventListener("pointerleave", () => { if (heldDot) { hold(null); showTip(state.focus); } });
    // Holding a dot dims and softens every link and node off its path, so the path stands alone.
    function hold(d) {
      heldDot = d;
      plot.classList.toggle("fd-on-dot", !!d);
      svg.classList.toggle("held", !!d);
      const segs = new Set(d ? d.p.segs : []), nodes = new Set(d ? d.p.nodes : []);
      for (const e of layout.edges) e.el.classList.toggle("path", segs.has(e));
      for (const n of layout.nodes) n.el.classList.toggle("path", nodes.has(n));
    }

    fig.addEventListener("keydown", e => { if (e.key === "Escape" && state.focus) { state.pinned = false; setFocus(null); } });
    new ResizeObserver(sizeCanvas).observe(svg);
    darkScheme.addEventListener("change", draw);
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    draw();
    requestAnimationFrame(frame);
  }

  document.querySelectorAll("figure.flowdots").forEach(mount);
})();
