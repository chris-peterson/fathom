# `redline`

A red ring drawn as a pen would, around the one thing in a view its reader must
not miss, with a short label beside it: the move an engineer makes with a red
pen on a printed chart. It is how the renderer points at what matters, and it
works only while it is rare.

## When a redline is earned

Mark something only when the view's bottom line rests on it and a reader
scanning the page could miss it:

- the breach that decides the verdict (the dip below the floor, the run that
  didn't hold),
- the outlier that changes the decision (the one build that took a day, the
  node that never recovered),
- the number a reader would otherwise read past (the one cell in a table that
  missed).

Don't mark:

- **what the chart already says loudly.** The tallest bar, the red row, the
  only failure: it stands out already, and a ring adds noise.
- **everything that went wrong.** Ring the one that explains the outcome and let
  the chart show the rest. Two breaches the headline counts may both be ringed;
  ten may not.
- **for emphasis or decoration.** A ring is a claim that this is the thing to
  look at. If you can't name the sentence in the bottom line it supports, leave
  it off.

**At most three per view, and usually one.** `fathom check` warns past three,
and on any mark on an element no fact backs, and `fathom save` refuses while a
warning stands unless given `--accept-warnings`. A view with nothing that
needs pointing at has no redline.

## Markup

Two ways in, both with `data-redline`:

**On a row a chart reads.** A chart that uses redline names it in its script
(`// fathom-requires: redline`), so `fathom scaffold --chart <chart>` inlines it
ahead of the chart. The chart decides what a marked row rings and builds the
label from the cited rows; `signal-trace` rings the breach a marked sample falls
in, or every breach of a marked trace, labeled with its worst value and its
length. Each ring a chart draws counts toward the limit of three.

```html
<tr data-fact="run-a-serving" data-redline><td>Run A</td><td><time datetime="…">10:57</time></td><td>2</td></tr>
```

**On an element of the view itself.** Pass `--chart redline` to `fathom
scaffold` and mark the element: a table cell, a key figure, a line of text. The
ring is drawn around it. A note goes inside it, in a `data-redline-note`
element, as visible text, so `fathom check` reads every number it states; it
reads in red.

```html
<td data-fact="launch-wait" data-redline>8.9 min <small data-redline-note>slowest batch</small></td>
```

A `<tr>` is always left to the chart that reads its table; to ring a row of a
plain table, mark its cell.

## For a chart that uses it

`window.fathomRedline.ring(svg, box, options)` rings `box` (`{x, y, w, h}` in
the SVG's coordinates) and returns the ring. Options:

| Option | Role |
| --- | --- |
| `label` | Short text set beside the ring, right then left, where it fits |
| `title` | What a reader pointing at the ring is told |
| `taken` | Spans (`[[x0, x1], ...]`) the label must not cover; pass each planned ring's `extent(box)` first so no label lands on a later ring. The spans used are added |
| `left`, `right`, `top`, `bottom` | Bounds the label stays inside |
| `seed` | Varies the stroke, so two rings don't look stamped |

A host sets `--fr-red` and `--fr-halo` (the ground a label sits on) to its own
colors; the defaults follow the page's color scheme.

## What the reader gets

- **Rings that draw themselves once, one at a time**, in the order the reader
  comes to them: each starts when its chart scrolls into view and the one
  before it has finished, and its label appears as it closes, so the eye goes
  to each in turn. After that, on any redraw, with reduced motion, and on
  paper, they are simply there.
- **A label** beside it in the same red, placed clear of other rings and labels;
  a label with nowhere to go is dropped and the ring's title keeps it.
