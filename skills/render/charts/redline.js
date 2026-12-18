// `redline`: a red ring drawn as a pen would, around the one thing in a view its reader must not
// miss, with a short label beside it. redline.md says when it is earned and the markup.
//
// Two ways in:
//   - A chart calls window.fathomRedline.ring(svg, box, options) for a mark its author asked for
//     (a table row carrying data-redline); the chart decides what the box is.
//   - Any other element of a view carrying data-redline (a table cell, a key figure) gets a ring
//     around it. Its note is visible text inside it, in a [data-redline-note] child, so `fathom
//     check` reads every number it states. A <tr> is left to the chart that reads its table.
(() => {
  const NS = "http://www.w3.org/2000/svg";

  // A ring as a pen would draw it: a little past a full turn, swelling as it goes so the ends cross.
  const path = (cx, cy, rx, ry, seed) => {
    const start = -2.5 + seed * 0.4, sweep = Math.PI * 2 + 0.55, n = 56;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = start + sweep * f;
      const k = 1 + 0.035 * Math.sin(3 * a + seed * 2) + 0.07 * f;
      d += `${i ? "L" : "M"}${(cx + Math.cos(a) * rx * k).toFixed(1)},${(cy + Math.sin(a) * ry * k).toFixed(1)}`;
    }
    return d;
  };

  // Rings draw on one at a time, in the order the reader comes to them: an SVG's rings join the
  // queue the first time it is seen, each ring draws, its label appears, and only then the next
  // starts. A ring made after its SVG has drawn (a redraw on resize) is simply there.
  const DRAW = 700, GAP = 200;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const queue = [];
  let running = false;
  const reveal = el => { delete el.dataset.frWait; delete el.dataset.frGo; if (el.frLabel) delete el.frLabel.dataset.frWait; };
  const settle = svg => { if (!svg.querySelector(".fr-ring[data-fr-wait], .fr-ring[data-fr-go]")) svg.dataset.frDrawn = ""; };
  const next = () => {
    const el = queue.shift();
    if (!el) { running = false; return; }
    if (!el.isConnected || !("frWait" in el.dataset)) { next(); return; }
    running = true;
    // Held now: a redraw mid-stroke replaces the ring, and a removed ring has no SVG to settle.
    const svg = el.ownerSVGElement;
    delete el.dataset.frWait;
    el.dataset.frGo = "";
    setTimeout(() => { reveal(el); settle(svg); setTimeout(next, GAP); }, DRAW);
  };
  const enqueue = els => {
    if (still.matches) { els.forEach(reveal); return; }
    queue.push(...els);
    if (!running) next();
  };
  const seen = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.dataset.frSeen = "";
      seen.unobserve(e.target);
      enqueue([...e.target.querySelectorAll(".fr-ring[data-fr-wait]")]);
    }
  }, { threshold: 0.4 }) : null;
  const watched = new WeakSet();
  const watch = svg => {
    if (watched.has(svg)) return;
    watched.add(svg);
    if (seen) seen.observe(svg); else svg.dataset.frSeen = "";
  };

  const shape = box => ({ cx: box.x + box.w / 2, cy: box.y + box.h / 2, rx: Math.max(15, box.w / 2 + 11), ry: Math.max(12, box.h / 2 + 10) });
  // The span a ring around this box covers across, with its overshoot: [x0, x1].
  const extent = box => { const { cx, rx } = shape(box); return [cx - rx * 1.08, cx + rx * 1.08]; };

  // ring(svg, {x, y, w, h}, {label, title, seed, taken, left, right, top, bottom})
  // Rings the box with a margin, and sets the label beside it, right then left, where it clears the
  // bounds and every span in `taken` ([[x0, x1], ...]). A chart drawing several rings passes each
  // one's extent() in `taken` first, so no label lands on a later ring; the spans used are added.
  function ring(svg, box, o = {}) {
    watch(svg);
    const { cx, cy, rx, ry } = shape(box);
    const [x0, x1] = extent(box);
    const taken = o.taken || [];
    const el = document.createElementNS(NS, "path");
    el.setAttribute("d", path(cx, cy, rx, ry, o.seed || 0));
    el.setAttribute("class", "fr-ring");
    svg.append(el);
    const len = el.getTotalLength ? el.getTotalLength() : 400;
    el.style.setProperty("--fr-len", len.toFixed(0));
    if (o.title) { const t = document.createElementNS(NS, "title"); t.textContent = o.title; el.append(t); }
    if (!taken.some(([p, q]) => p === x0 && q === x1)) taken.push([x0, x1]);
    if (o.label) {
      const lw = o.label.length * 6.6;
      const lo = o.left ?? -Infinity, hi = o.right ?? Infinity;
      const clear = (a, z) => a > lo && z < hi && taken.every(([p, q]) => z + 4 < p || a - 4 > q);
      const spots = [[x1 + 6, "start", x1 + 6, x1 + 6 + lw], [x0 - 6, "end", x0 - 6 - lw, x0 - 6]];
      const spot = spots.find(([, , a, z]) => clear(a, z));
      if (spot) {
        const t = document.createElementNS(NS, "text");
        t.setAttribute("x", spot[0]);
        t.setAttribute("y", Math.min(o.bottom ?? Infinity, Math.max(o.top ?? -Infinity, cy + 4)));
        t.setAttribute("text-anchor", spot[1]);
        t.setAttribute("class", "fr-label");
        t.textContent = o.label;
        svg.append(t);
        el.frLabel = t;
        taken.push([spot[2], spot[3]]);
      }
    }
    // Waits its turn unless its SVG has already drawn its rings.
    if (!("frDrawn" in svg.dataset)) {
      el.dataset.frWait = "";
      if (el.frLabel) el.frLabel.dataset.frWait = "";
      if ("frSeen" in svg.dataset) enqueue([el]);
    }
    return el;
  }

  // An element of the view: an overlay sized to it, redrawn when it resizes.
  function mark(el) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "fr-overlay");
    svg.setAttribute("aria-hidden", "true");
    el.append(svg);
    new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.replaceChildren();
      ring(svg, { x: 0, y: 0, w, h }, { seed: 1 });
    }).observe(el);
  }

  window.fathomRedline = { ring, extent };
  const start = () => document.querySelectorAll("[data-redline]:not(tr)").forEach(el => { if (!el.closest("svg")) mark(el); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
