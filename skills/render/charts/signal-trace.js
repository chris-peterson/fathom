// The `signal-trace` chart: a level traced over time against a floor (or a ceiling), one screen per trace
// and every screen on one scale, so a run that held and a run that didn't read as two shapes side by
// side. Each stretch past the limit is drawn red, filled to the limit, and labeled with its worst value
// and how long it lasted. The one its author marks with data-redline is also circled.
// signal-trace.md says when to use it and the markup.
// fathom-requires: redline
//
// It reads everything from the figure's own tables of cited rows, so the values it draws are the
// values `fathom check` read, and a reader without the script, or on paper, still gets every table.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const text = el => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
  const MIN = 60000;
  const STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 360, 720, 1440, 2880, 10080].map(m => m * MIN);
  const num = cell => { const v = parseFloat(text(cell).replace(/,/g, "")); return Number.isNaN(v) ? null : v; };
  const took = ms => {
    const m = ms / MIN;
    if (m < 10) return `${(Math.round(m * 10) / 10).toString()}m`;
    const r = Math.round(m);
    if (r < 60) return `${r}m`;
    if (r < 1440) return `${Math.floor(r / 60)}h${r % 60 ? ` ${r % 60}m` : ""}`;
    return `${Math.floor(r / 1440)}d ${Math.floor((r % 1440) / 60)}h`;
  };
  const times = n => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
  const svg = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (parent) parent.append(e);
    return e;
  };
  let uid = 0;

  // A cell's time: a <time datetime> (or ISO text) is an instant; a bare number is minutes from the
  // trace's start, for samples recorded as elapsed time.
  const timeOf = cell => {
    if (!cell) return null;
    const t = cell.querySelector("time");
    const s = t ? (t.getAttribute("datetime") || text(t)) : text(cell);
    if (!s) return null;
    if (/^-?\d+(\.\d+)?$/.test(s)) return { ms: parseFloat(s) * MIN, rel: true };
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : { ms: d.getTime(), rel: false };
  };

  function parse(fig) {
    const roleMap = table => {
      const heads = table.tHead ? [...table.tHead.rows[0].cells] : [];
      const at = {}, th = {};
      heads.forEach((h, j) => { if (h.dataset.st) { at[h.dataset.st] = j; th[h.dataset.st] = h; } });
      return { at, th };
    };
    const tables = [...fig.querySelectorAll("table")];
    const sampleTable = tables.find(t => { const r = roleMap(t).at; return "trace" in r && "at" in r && "value" in r; });
    if (!sampleTable) return null;
    const traceTable = tables.find(t => t !== sampleTable && "trace" in roleMap(t).at);
    const rowsOf = t => [...t.tBodies].flatMap(tb => [...tb.rows]);
    const traces = new Map();
    const traceFor = name => {
      if (!traces.has(name)) traces.set(name, { name, floor: null, ceiling: null, of: null, note: "", samples: [] });
      return traces.get(name);
    };
    let T = null;
    if (traceTable) {
      T = roleMap(traceTable);
      for (const tr of rowsOf(traceTable)) {
        const c = [...tr.cells], get = role => (role in T.at ? c[T.at[role]] : null);
        const name = text(get("trace"));
        if (!name) continue;
        Object.assign(traceFor(name), { floor: num(get("floor")), ceiling: num(get("ceiling")), of: num(get("of")), note: text(get("note")), marked: tr.hasAttribute("data-redline") });
      }
    }
    const S = roleMap(sampleTable);
    for (const tr of rowsOf(sampleTable)) {
      const c = [...tr.cells], get = role => (role in S.at ? c[S.at[role]] : null);
      const name = text(get("trace")), at = timeOf(get("at")), v = num(get("value"));
      if (!name || !at || v === null) continue;
      traceFor(name).samples.push({ ...at, v, marked: tr.hasAttribute("data-redline") });
    }
    const list = [...traces.values()].filter(t => t.samples.length);
    for (const t of list) {
      t.samples.sort((a, b) => a.ms - b.ms);
      t.rel = t.samples.every(s => s.rel);
      t.t0 = t.rel ? 0 : t.samples[0].ms;
      t.span = t.samples[t.samples.length - 1].ms - t.t0;
    }
    const head = (M, role) => (M && M.th[role] ? text(M.th[role]) : "");
    return { traces: list, sampleTable, traceTable, valueName: head(S, "value") || "level",
             floorName: (head(T, "floor") || "floor").toLowerCase(), ceilingName: (head(T, "ceiling") || "ceiling").toLowerCase() };
  }

  // Where a trace runs past its limits: stretches of time, each with its side and worst value.
  // A step trace holds each value until the next sample; a line trace crosses its limit between two.
  function breaches(t, line) {
    const out = [];
    const s = t.samples;
    const limits = [];
    if (t.floor !== null) limits.push({ side: "below", at: t.floor, past: v => v < t.floor });
    if (t.ceiling !== null) limits.push({ side: "above", at: t.ceiling, past: v => v > t.ceiling });
    for (const L of limits) {
      const stretches = [];
      const add = (a, b, worst) => {
        const last = stretches[stretches.length - 1];
        if (last && a - last.b <= 0) { last.b = b; last.worst = L.side === "below" ? Math.min(last.worst, worst) : Math.max(last.worst, worst); }
        else stretches.push({ side: L.side, limit: L.at, a, b, worst });
      };
      for (let i = 0; i < s.length; i++) {
        const p = s[i], q = s[i + 1];
        if (!q) { if (L.past(p.v)) add(p.ms, p.ms, p.v); break; }
        if (!line || p.v === q.v) { if (L.past(p.v)) add(p.ms, q.ms, p.v); continue; }
        const pin = L.past(p.v), qin = L.past(q.v);
        if (!pin && !qin) continue;
        const cross = p.ms + (L.at - p.v) / (q.v - p.v) * (q.ms - p.ms);
        if (pin && qin) add(p.ms, q.ms, L.side === "below" ? Math.min(p.v, q.v) : Math.max(p.v, q.v));
        else if (pin) add(p.ms, cross, p.v);
        else add(cross, q.ms, q.v);
      }
      out.push(...stretches);
    }
    // The breaches its author marked: one holding a marked sample, or every breach of a marked trace,
    // since a trace is marked when its verdict, which counts them all, is what the bottom line rests on.
    const marks = s.filter(p => p.marked).map(p => p.ms);
    for (const b of out) b.marked = t.marked || marks.some(m => m >= b.a && m <= b.b);
    return out.sort((x, y) => x.a - y.a);
  }

  function mount(fig) {
    const D = parse(fig);
    if (!D || !D.traces.length) return;
    const line = fig.dataset.stShape === "line";
    // Wall-clock labels in UTC (the default), the reader's own zone ("local"), or a named one ("America/Los_Angeles").
    const tz = fig.dataset.stTz || "utc";
    const zoneOpt = tz === "local" ? {} : { timeZone: tz === "utc" ? "UTC" : tz };
    let clock;
    try { clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...zoneOpt }); }
    catch { clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }); }
    const zoneName = tz === "utc" ? "UTC" : (() => {
      try { return new Intl.DateTimeFormat("en-US", { timeZoneName: "short", ...zoneOpt }).formatToParts(new Date()).find(p => p.type === "timeZoneName").value; } catch { return tz; }
    })();
    const hm = ms => clock.format(new Date(ms));
    const make = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; };

    // One scale for every screen: the longest trace sets the time, all values and limits the level.
    const span = Math.max(...D.traces.map(t => t.span)) || MIN;
    const step = STEPS.find(s => span / s <= 8) || STEPS[STEPS.length - 1];
    const vals = D.traces.flatMap(t => [...t.samples.map(s => s.v), t.floor, t.ceiling, t.of].filter(v => v !== null));
    const range = Math.max(...vals) - Math.min(...vals) || 1;
    const ystep = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => range / s <= 5) || 10 ** Math.ceil(Math.log10(range / 5));
    const allPositive = Math.min(...vals) >= 0;
    let ylo = Math.floor(Math.min(...vals) / ystep) * ystep - ystep;
    if (allPositive) ylo = Math.max(0, ylo);
    const yhi = Math.ceil(Math.max(...vals) / ystep) * ystep + ystep;

    fig.classList.add("st-live");
    const anchor = fig.querySelector(":scope > table");
    const anyBelow = D.traces.some(t => t.floor !== null), anyAbove = D.traces.some(t => t.ceiling !== null);

    const key = make("ul", "st-key");
    const keyItem = (cls, label) => { const li = make("li", "", key); make("span", `st-k st-k--${cls}`, li).setAttribute("aria-hidden", "true"); li.append(label); };
    keyItem("trace", D.valueName);
    if (anyBelow) keyItem("limit", D.floorName);
    if (anyAbove) keyItem("limit", D.ceilingName);
    if (anyBelow || anyAbove) keyItem("breach", anyBelow && anyAbove ? `past the ${D.floorName} or ${D.ceilingName}` : anyBelow ? `below the ${D.floorName}` : `above the ${D.ceilingName}`);
    fig.insertBefore(key, anchor);

    const panels = make("div", "st-panels");
    fig.insertBefore(panels, anchor);

    D.traces.forEach((t, ti) => {
      const fmt = v => (t.of !== null ? `${v} of ${t.of}` : String(v));
      const B = breaches(t, line);
      const wall = fig.dataset.stClock === "wall" && !t.rel;
      const when = ms => (wall ? hm(ms) : `+${took(ms - t.t0)}`);

      const panel = make("div", "st-panel", panels);
      const side = make("div", "st-side", panel);
      make("span", "st-name", side).textContent = t.name;
      if (t.note) make("span", "st-note", side).textContent = t.note;
      const lowest = Math.min(...t.samples.map(s => s.v)), highest = Math.max(...t.samples.map(s => s.v));
      const facts = [];
      const say = [`${t.name}: ${D.valueName}`];
      if (t.floor !== null || t.ceiling !== null) {
        const v = make("p", `st-verdict st-verdict--${B.length ? "breach" : "held"}`, side);
        const below = B.filter(b => b.side === "below"), above = B.filter(b => b.side === "above");
        const lines = [];
        if (!B.length) {
          lines.push(t.floor !== null && t.ceiling !== null ? `Stayed between the ${D.floorName} and ${D.ceilingName}`
            : t.floor !== null ? `Never below the ${D.floorName}` : `Never above the ${D.ceilingName}`);
          facts.push(`lowest ${fmt(lowest)}`);
        }
        if (below.length) {
          lines.push(`Below the ${D.floorName} ${times(below.length)}`);
          facts.push(`lowest ${fmt(lowest)}`, `${took(below.reduce((n, b) => n + b.b - b.a, 0))} below in all`);
        }
        if (above.length) {
          lines.push(`Above the ${D.ceilingName} ${times(above.length)}`);
          facts.push(`highest ${fmt(highest)}`, `${took(above.reduce((n, b) => n + b.b - b.a, 0))} above in all`);
        }
        v.textContent = lines.join("; ");
        say.push(lines.join("; "));
      } else {
        facts.push(`lowest ${fmt(lowest)}`, `highest ${fmt(highest)}`);
      }
      const ul = make("ul", "st-facts", side);
      for (const f of facts) make("li", "", ul).textContent = f;
      say.push(...facts);

      const screen = make("div", "st-screen", panel);
      const s = svg("svg", { role: "img", "aria-label": say.join("; ") }, screen);
      const readout = make("div", "st-readout", screen);
      readout.hidden = true;
      const id = `st${++uid}`;

      const draw = () => {
        const w = s.clientWidth || 600, h = s.clientHeight || 150;
        const L = 30, R = 12, Tp = 12, Bt = 20;
        const X = ms => L + ((ms - t.t0) / span) * (w - L - R);
        const Y = v => Tp + (1 - (v - ylo) / (yhi - ylo)) * (h - Tp - Bt);
        s.setAttribute("viewBox", `0 0 ${w} ${h}`);
        s.replaceChildren();
        const defs = svg("defs", {}, s);
        const pat = svg("pattern", { id: `${id}-hatch`, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
        svg("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "st-hatch" }, pat);

        // Graticule: a line at each level, a division at each time step, minor ticks between.
        const g = svg("g", { "aria-hidden": "true" }, s);
        for (let v = ylo; v <= yhi + 1e-9; v += ystep) {
          svg("line", { x1: L, x2: w - R, y1: Y(v), y2: Y(v), class: "st-grid" }, g);
          svg("text", { x: L - 7, y: Y(v) + 4, "text-anchor": "end", class: "st-label" }, g).textContent = String(+v.toFixed(6));
        }
        const first = wall ? Math.ceil(t.t0 / step) * step : t.t0;
        // Every other division's label drops out where they would run together.
        const every = Math.max(1, Math.ceil(46 / ((w - L - R) * step / span)));
        for (let m = first, k = 0; m <= t.t0 + span + 1; m += step, k++) {
          svg("line", { x1: X(m), x2: X(m), y1: Tp, y2: h - Bt, class: "st-grid st-grid--major" }, g);
          const edge = X(m) > w - R - 24;
          if (k % every === 0) svg("text", { x: edge ? w - 2 : X(m), y: h - 5, "text-anchor": edge ? "end" : "middle", class: "st-label" }, g).textContent = wall ? hm(m) : (m === t.t0 ? "0" : took(m - t.t0));
          for (let k = 1; k < 5; k++) {
            const mx = X(m + (step * k) / 5);
            if (mx < w - R) svg("line", { x1: mx, x2: mx, y1: h - Bt - 4, y2: h - Bt, class: "st-minor" }, g);
          }
        }
        if (wall) svg("text", { x: w - R, y: Tp - 2, "text-anchor": "end", class: "st-label" }, g).textContent = zoneName;

        // The trace, held from each sample to the next.
        const pts = t.samples;
        let d = `M${X(pts[0].ms).toFixed(1)},${Y(pts[0].v).toFixed(1)}`;
        for (let i = 1; i < pts.length; i++) d += line ? `L${X(pts[i].ms).toFixed(1)},${Y(pts[i].v).toFixed(1)}` : `H${X(pts[i].ms).toFixed(1)}V${Y(pts[i].v).toFixed(1)}`;
        const x0 = X(pts[0].ms), x1 = X(pts[pts.length - 1].ms);

        // Past a limit: filled to the limit, hatched, and the trace turned red, clipped to that side.
        const limits = [];
        if (t.floor !== null) limits.push({ side: "below", at: t.floor, name: D.floorName });
        if (t.ceiling !== null) limits.push({ side: "above", at: t.ceiling, name: D.ceilingName });
        const clips = limits.map((lim, j) => {
          const clip = svg("clipPath", { id: `${id}-clip${j}` }, defs);
          const y = Y(lim.at);
          svg("rect", lim.side === "below" ? { x: 0, y: y + 1.5, width: w, height: Math.max(0, h - y) } : { x: 0, y: -h, width: w, height: Math.max(0, y - 1.5 + h) }, clip);
          return `url(#${id}-clip${j})`;
        });
        limits.forEach((lim, j) => {
          const area = `M${x0.toFixed(1)},${Y(lim.at).toFixed(1)}${d.replace(/^M/, "L")}L${x1.toFixed(1)},${Y(lim.at).toFixed(1)}Z`;
          svg("path", { d: area, class: "st-fill", "clip-path": clips[j] }, s);
          svg("path", { d: area, fill: `url(#${id}-hatch)`, "clip-path": clips[j] }, s);
        });
        const limitLabels = [];
        limits.forEach(lim => {
          svg("line", { x1: L, x2: w - R, y1: Y(lim.at), y2: Y(lim.at), class: "st-limit" }, s);
          // Named on the side away from the breach, where the trace runs least.
          const ly = lim.side === "below" ? Y(lim.at) + 14 : Y(lim.at) - 6;
          svg("text", { x: w - R - 4, y: ly, "text-anchor": "end", class: "st-limit-label" }, s).textContent = `${lim.name} ${fmt(lim.at)}`;
          limitLabels.push([w - R - 4 - `${lim.name} ${fmt(lim.at)}`.length * 6.2, w - R - 4]);
        });
        svg("path", { d, class: "st-trace" }, s);
        clips.forEach(c => svg("path", { d, class: "st-trace st-trace--breach", "clip-path": c }, s));

        // A ring around each breach its author marked, with its worst value and how long it lasted.
        const R_ = window.fathomRedline;
        const marked = R_ ? B.filter(b => b.marked) : [];
        const boxes = marked.map(b => {
          const xa = X(b.a), xb = X(b.b), ya = Y(b.limit), yb = Y(b.worst);
          return { x: xa, y: Math.min(ya, yb), w: xb - xa, h: Math.abs(yb - ya) };
        });
        const taken = [...boxes.map(R_ ? R_.extent : () => []), ...limitLabels];
        marked.forEach((b, j) => {
          const over = b.side === "below" ? `Below the ${D.floorName}` : `Above the ${D.ceilingName}`;
          const label = `${fmt(b.worst)} for ${took(b.b - b.a)}`;
          const el = R_.ring(s, boxes[j], {
            label, seed: j % 3, taken,
            title: `${over} of ${fmt(b.limit)} from ${when(b.a)} to ${when(b.b)} (${took(b.b - b.a)}), ${b.side === "below" ? "lowest" : "highest"} ${fmt(b.worst)}`,
            left: L, right: w - R, top: Tp + 10, bottom: h - Bt - 4,
          });
          // Rings side by side leave no room beside them: the label goes inside its breach instead.
          if (!el.frLabel) {
            const bx = boxes[j];
            svg("text", { x: bx.x + bx.w / 2, y: Math.min(h - Bt - 4, bx.y + bx.h / 2 + 4), "text-anchor": "middle", class: "st-breach-label" }, s).textContent = label;
          }
        });

        // Every other breach is labeled too, without a ring, beside its stretch where the label fits.
        B.filter(b => !b.marked).forEach(b => {
          const label = `${fmt(b.worst)} for ${took(b.b - b.a)}`, lw = label.length * 6.2;
          const xa = X(b.a), xb = X(b.b);
          const y = Math.min(h - Bt - 4, Math.max(Tp + 10, (Y(b.worst) + Y(b.limit)) / 2 + 4));
          const fits = ([a, z]) => a >= L && z <= w - R && taken.every(([p, q]) => z + 4 < p || a - 4 > q);
          const right = [xb + 6, xb + 6 + lw], left = [xa - 6 - lw, xa - 6];
          const at = fits(right) ? right : fits(left) ? left : right[1] <= w - R ? right : left;
          taken.push(at);
          const over = b.side === "below" ? `Below the ${D.floorName}` : `Above the ${D.ceilingName}`;
          const tx = svg("text", { x: at[0], y, class: "st-breach-label" }, s);
          tx.textContent = label;
          svg("title", {}, tx).textContent = `${over} of ${fmt(b.limit)} from ${when(b.a)} to ${when(b.b)} (${took(b.b - b.a)}), ${b.side === "below" ? "lowest" : "highest"} ${fmt(b.worst)}`;
        });

        // A cursor that reads the level wherever the reader points.
        const cursor = svg("line", { y1: Tp, y2: h - Bt, class: "st-cursor", visibility: "hidden" }, s);
        const hit = svg("rect", { x: L, y: 0, width: Math.max(0, w - L - R), height: h, class: "st-hit" }, s);
        const at = ms => {
          let v = pts[0].v;
          for (let i = 0; i < pts.length; i++) {
            if (pts[i].ms > ms) { if (line && i) { const p = pts[i - 1], q = pts[i]; v = p.v + (q.v - p.v) * (ms - p.ms) / (q.ms - p.ms); } break; }
            v = pts[i].v;
          }
          return v;
        };
        const move = e => {
          const r = s.getBoundingClientRect();
          const x = Math.min(x1, Math.max(x0, e.clientX - r.left));
          const ms = t.t0 + ((x - L) / (w - L - R)) * span;
          const v = at(ms);
          cursor.setAttribute("x1", x); cursor.setAttribute("x2", x); cursor.setAttribute("visibility", "visible");
          const shown = line ? +v.toFixed(2) : v;
          const out = (t.floor !== null && v < t.floor) || (t.ceiling !== null && v > t.ceiling);
          readout.replaceChildren(document.createTextNode(when(ms)));
          const bold = make("b", out ? "st-out" : "", readout); bold.textContent = fmt(shown);
          readout.hidden = false;
          const rw = readout.offsetWidth;
          readout.style.left = `${Math.min(w - rw - 4, Math.max(4, x + 10))}px`;
        };
        hit.addEventListener("pointermove", move);
        hit.addEventListener("pointerleave", () => { cursor.setAttribute("visibility", "hidden"); readout.hidden = true; });
      };
      new ResizeObserver(() => { draw(); }).observe(s);
    });

    const data = make("details", "st-data");
    make("summary", "", data).textContent = "The numbers behind this chart";
    if (D.traceTable) data.append(D.traceTable);
    data.append(D.sampleTable);
    fig.append(data);
  }

  const start = () => document.querySelectorAll("figure.signaltrace").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
