// The `box-whiskers` chart: how long each item took from its first activity to done, one row per
// item on a shared clock. The box is the work itself, the time it would have taken had the first
// attempt worked; the whiskers are everything around it, from the first activity to the end event.
// Failures sit on the whisker as crosses, related events tick above the row, and each row ends with
// its elapsed time. box-whiskers.md says when to use it and the markup.
//
// It reads everything from the figure's own tables of cited rows, so the times it draws are the
// times `fathom check` read, and a reader without the script, or on paper, still gets every table.
(() => {
  const text = el => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
  const pad = n => String(n).padStart(2, "0");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const STEPS = [15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY];

  // A cell's time: a <time datetime> inside it, else its text as an ISO date.
  const timeOf = cell => {
    if (!cell) return null;
    const t = cell.querySelector("time");
    const s = t ? (t.getAttribute("datetime") || text(t)) : text(cell);
    if (!s) return null;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const linkOf = cell => (cell && cell.querySelector("a[href]")) || null;
  const took = ms => {
    const m = Math.max(1, Math.round(ms / MIN));
    if (m < 60) return `${m}m`;
    if (m < 24 * 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
    return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  };

  function parse(fig) {
    const zone = fig.dataset.bwTz === "local" ? "local" : "utc";
    const parts = d => zone === "local"
      ? [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]
      : [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()];
    const hm = d => { const p = parts(d); return `${pad(p[3])}:${pad(p[4])}`; };
    const md = d => { const p = parts(d); return `${MONTHS[p[1]]} ${p[2]}`; };
    const zoneName = zone === "utc" ? "UTC" : (() => {
      try { return new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(new Date()).find(p => p.type === "timeZoneName").value; } catch { return "local"; }
    })();

    const roleMap = table => {
      const heads = table.tHead ? [...table.tHead.rows[0].cells] : [];
      const at = {}; const th = {};
      heads.forEach((h, j) => { if (h.dataset.bw) { at[h.dataset.bw] = j; th[h.dataset.bw] = h; } });
      return { at, th };
    };
    const tables = [...fig.querySelectorAll("table")];
    const mainTable = tables.find(t => { const r = roleMap(t).at; return "item" in r && "work-start" in r && "work-end" in r; });
    if (!mainTable) return null;
    const eventTable = tables.find(t => t !== mainTable && "at" in roleMap(t).at);
    const M = roleMap(mainTable);
    const cells = tr => [...tr.cells];
    const items = [...mainTable.tBodies].flatMap(tb => [...tb.rows]).map((tr, order) => {
      const c = cells(tr);
      const get = role => (role in M.at ? c[M.at[role]] : null);
      const countCell = get("count");
      return {
        order, name: text(get("item")),
        start: timeOf(get("start")), startLink: linkOf(get("start")),
        workStart: timeOf(get("work-start")), workEnd: timeOf(get("work-end")),
        end: timeOf(get("end")), endLink: linkOf(get("end")),
        count: countCell ? parseFloat(text(countCell).replace(/,/g, "")) : null,
        note: text(get("note")), events: [],
      };
    }).filter(it => it.name && it.workStart && it.workEnd);

    const kinds = new Map();
    for (const li of fig.querySelectorAll(":scope > .bw-kinds > li")) {
      kinds.set((li.dataset.kind || "").toLowerCase(), { label: text(li.querySelector("b")) || li.dataset.kind, about: text(li).replace(text(li.querySelector("b")), "").trim() });
    }
    if (eventTable) {
      const E = roleMap(eventTable);
      for (const tr of [...eventTable.tBodies].flatMap(tb => [...tb.rows])) {
        const c = cells(tr);
        const get = role => (role in E.at ? c[E.at[role]] : null);
        const at = timeOf(get("at"));
        const it = items.find(x => x.name === text(get("item")));
        if (!at || !it) continue;
        const kind = (text(get("kind")) || "event").toLowerCase();
        it.events.push({ at, kind, label: text(get("label")), link: linkOf(get("label")) || linkOf(get("at")) });
      }
    }
    for (const it of items) {
      // First activity: the start column when given, else whichever came first of the work and its events.
      const times = [it.workStart, ...it.events.map(e => e.at)];
      if (it.start) times.push(it.start);
      it.first = new Date(Math.min(...times.map(t => t.getTime())));
      it.failures = it.events.filter(e => e.kind === "failure");
      if (it.count === null || Number.isNaN(it.count)) it.count = eventTable ? it.failures.length : null;
    }
    const header = role => (M.th[role] ? text(M.th[role]) : "");
    return { items, mainTable, eventTable, hm, md, zoneName, kinds, header, hasCount: "count" in M.at || !!eventTable,
             countLabel: header("count").toLowerCase() || (kinds.get("failure")?.label ?? "failed").toLowerCase() };
  }

  function mount(fig) {
    const D = parse(fig);
    if (!D || !D.items.length) return;
    const make = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; };
    const ordered = fig.dataset.bwOrder === "table" ? D.items : [...D.items].sort((a, b) => a.first - b.first || a.order - b.order);

    // The clock: from the earliest first activity to the latest end, with the last quarter kept
    // clear for the elapsed labels, snapped to a step that gives at most a dozen gridlines.
    const lo = Math.min(...ordered.map(it => it.first.getTime()));
    const hiData = Math.max(...ordered.flatMap(it => [it.workEnd, it.end, ...it.events.map(e => e.at)].filter(Boolean).map(d => d.getTime())));
    const step = STEPS.find(s => (hiData - lo) / 0.75 / s <= 12) || STEPS[STEPS.length - 1];
    const t0 = Math.floor(lo / step) * step;
    const t1 = Math.ceil((t0 + (hiData - t0) / 0.75) / step) * step;
    const pct = d => (100 * ((d instanceof Date ? d.getTime() : d) - t0) / (t1 - t0)).toFixed(3) + "%";
    const span = (a, b) => (100 * (b.getTime() - a.getTime()) / (t1 - t0)).toFixed(3) + "%";

    fig.classList.add("bw-live");
    const anchor = fig.querySelector(":scope > table, :scope > .bw-kinds");

    // The key, in words, so no mark is read by color alone.
    const key = make("ul", "bw-key");
    const keyItem = (cls, label) => { const li = make("li", "", key); make("span", `bw-k bw-k--${cls}`, li).setAttribute("aria-hidden", "true"); li.append(label); };
    const ws = D.header("work-start"), we = D.header("work-end"), st = D.header("start"), en = D.header("end");
    keyItem("whisker", `${st || "first activity"} to ${en || we || "done"}`);
    keyItem("box", ws && we ? `${ws} to ${we}` : "the work itself");
    if (ordered.some(it => it.end)) keyItem("end", en || "done");
    // Event kinds in the order .bw-kinds names them, then any it doesn't, as they appear.
    const named = [...D.kinds.keys()];
    const kindsSeen = [...new Set(ordered.flatMap(it => it.events.map(e => e.kind)))]
      .sort((a, b) => (named.indexOf(a) + 1 || 1e9) - (named.indexOf(b) + 1 || 1e9));
    for (const k of kindsSeen) keyItem(k === "failure" ? "failure" : k === "tick" ? "tick" : "event", D.kinds.get(k)?.label || k);
    fig.insertBefore(key, anchor);

    const scroll = make("div", "bw-scroll");
    fig.insertBefore(scroll, anchor);
    const chart = make("div", "bw-chart", scroll);
    if (!D.hasCount) chart.classList.add("bw-chart--nocount");
    const axis = make("div", "bw-axis", chart); axis.setAttribute("aria-hidden", "true");
    let k = 0;
    for (let t = t0; t <= t1; t += step, k++) {
      const tick = make("span", `bw-tick${k % 2 ? " bw-tick--odd" : ""}`, axis);
      tick.style.left = pct(t);
      const d = new Date(t);
      make("span", "", tick).textContent = step >= DAY ? D.md(d) : D.hm(d);
    }
    const zoneLabel = make("span", "bw-zone", axis); zoneLabel.textContent = D.zoneName;
    if (D.hasCount) { const h = make("span", "bw-count-head", chart); h.textContent = D.countLabel; h.setAttribute("aria-hidden", "true"); }

    for (const it of ordered) {
      const row = make("div", "bw-row", chart);
      const name = make("span", "bw-name", row);
      make("span", "bw-name-text", name).textContent = it.name;
      if (it.note) make("span", "bw-name-note", name).textContent = it.note;
      const track = make("div", "bw-track", row);
      const endAt = it.end || it.workEnd;
      const elapsed = it.end ? took(it.end - it.first) : null;
      const say = [`${it.name}, times in ${D.zoneName}: ${st || "first activity"} ${D.hm(it.first)}`,
                   `${ws || "work started"} ${D.hm(it.workStart)}`, `${we || "work done"} ${D.hm(it.workEnd)}, ${took(it.workEnd - it.workStart)} of work`];
      say.push(it.end ? `${en || "done"} ${D.hm(it.end)}, ${elapsed} in all` : `no ${en || "end"} yet`);
      if (it.count) say.push(`${it.count} ${D.countLabel}`);
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", say.join("; "));

      for (const e of it.events.filter(e => e.kind === "tick")) {
        const m = make(e.link ? "a" : "span", "bw-tick-mark", track);
        m.style.left = pct(e.at);
        m.title = `${D.hm(e.at)} ${D.zoneName}${e.label ? ` ${e.label}` : ""}`;
        if (e.link) Object.assign(m, { href: e.link.href, target: e.link.target || "" });
      }
      const whisker = make("span", "bw-whisker", track);
      whisker.style.left = pct(it.first); whisker.style.width = span(it.first, endAt);
      const cap = make(it.startLink ? "a" : "span", "bw-cap", track);
      cap.style.left = pct(it.first);
      cap.title = `${st || "First activity"} ${D.hm(it.first)} ${D.zoneName}`;
      if (it.startLink) Object.assign(cap, { href: it.startLink.href, target: it.startLink.target || "" });
      const box = make("span", "bw-box", track);
      box.style.left = pct(it.workStart); box.style.width = `max(0.4%, ${span(it.workStart, it.workEnd)})`;
      box.title = `${ws || "Work"} ${D.hm(it.workStart)} to ${D.hm(it.workEnd)} ${D.zoneName}, ${took(it.workEnd - it.workStart)}`;
      if (it.end) {
        const end = make(it.endLink ? "a" : "span", "bw-end", track);
        end.style.left = pct(it.end);
        end.title = `${en || "Done"} ${D.hm(it.end)} ${D.zoneName}`;
        if (it.endLink) Object.assign(end, { href: it.endLink.href, target: it.endLink.target || "" });
      }
      for (const e of it.events.filter(e => e.kind !== "tick")) {
        const m = make(e.link ? "a" : "span", `bw-mark bw-mark--${e.kind === "failure" ? "failure" : "event"}`, track);
        m.style.left = pct(e.at);
        m.title = `${D.kinds.get(e.kind)?.label || e.kind} ${D.hm(e.at)} ${D.zoneName}${e.label ? `: ${e.label}` : ""}`;
        if (e.kind === "failure") m.textContent = "✕";
        if (e.link) Object.assign(m, { href: e.link.href, target: e.link.target || "" });
      }
      const label = make("span", "bw-elapsed", track);
      label.style.left = pct(endAt);
      label.textContent = elapsed || "not done";
      if (D.hasCount) {
        const c = make("span", `bw-count${it.count ? "" : " bw-count--none"}`, row);
        c.textContent = it.count === null ? "" : String(it.count);
        c.title = `${it.count ?? 0} ${D.countLabel}`;
      }
    }

    const data = make("details", "bw-data");
    make("summary", "", data).textContent = "The numbers behind this chart";
    data.append(D.mainTable);
    if (D.eventTable) data.append(D.eventTable);
    fig.append(data);
    const kindsList = fig.querySelector(":scope > .bw-kinds");
    if (kindsList) data.append(kindsList);
  }

  const start = () => document.querySelectorAll("figure.boxwhiskers").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
