# The `flow-dots` chart

Things flowing through the stages of a path, drawn as dots travelling the links
between nodes. Each node wears a ring that splits what passes through it by
status, and tabs step through the states the work moves through: today, after
the fix, once it's done. Reach for it wherever a sankey would go.

`fathom scaffold <brief> --record <dir> --chart flow-dots` inlines
`flow-dots.css` and `flow-dots.js` and stamps the view with the chart's name,
so `fathom views` reports the view as stale when the template changes. Outside
fathom, inline the same two files in any page.

## Why it beats a sankey

A sankey answers one question: how much goes from here to there, once. Work
rarely needs only that. A flow-dots chart answers the same question and three
more, in the same space:

| The reader asks | A sankey | flow-dots |
| --- | --- | --- |
| How much goes where? | Ribbon widths, unreadable once ribbons cross | Link width and dot density; hover a name to see only its paths |
| Which of it is in trouble? | Nothing, unless color is spent on status and identity is lost | A ring at every node splits its weight by status, best first, so progress shows before the worst case clears |
| What is each thing? | One color channel, usually spent on the source | Dot color is the series (tool, language, team); rings carry status, so neither steals the other's channel |
| What changed? | Two sankeys side by side, laid out differently | Tabs on one fixed layout: a node keeps its place, new nodes wear a halo, `›n` counts what improved, and a bar shows the step before under this one |

Motion is the point, not decoration: density of moving dots reads as volume
before a reader looks at a number, and a path nobody uses goes still.

## When to use something else

- **One state, a handful of nodes, the exact split is the point**: a stacked bar
  or a table.
- **No path**: if things don't pass through two or more stages in order, it's a
  bar chart or a matrix.
- **Paper only**: on paper the chart degrades to a sankey per stage (see
  **On paper** below), which carries volume and status but not series or
  motion. If the reader will only ever see the PDF and the point is the series,
  a static chart drawn for paper reads better.
- **More than about 25 nodes in a column**: aggregate first ("Other teams"), or
  split into small multiples.

## Markup

The chart reads everything from the figure's markup, so every number it draws is
in a table `fathom check` has read. Each table row cites the fact that holds its
numbers; a row's text (a version, a count) must be digits that fact holds.

```html
<figure class="flowdots" id="exposure">
  <figcaption>
    <h3>Where the library reaches us, step by step</h3>
    <p>Each dot is a service build pulling the library, from the release on the left to the team
       that runs it. Each ring splits what passes through it by status.</p>
  </figcaption>
  <ol class="fd-statuses">
    <li data-status="patched"><b>Patched</b> on a release with the fix</li>
    <li data-status="mitigated"><b>Mitigated</b> the vulnerable feature is off; holds until someone turns it on</li>
    <li data-status="exposed"><b>Exposed</b> on a vulnerable release</li>
  </ol>
  <section class="fd-stage">
    <h4 class="fd-name">Find exposure</h4><p class="fd-when">done</p>
    <div class="fd-note" data-fact="note-found"><p>What this step found or changes.</p></div>
    <dl class="fd-notes"><dt>java-base image</dt><dd>A note shown when this node is hovered in this step.</dd></dl>
    <table>
      <thead><tr>
        <th data-fd="series">Language</th>
        <th data-fd="node">Library</th>
        <th data-fd="node" data-fd-order="fixed">Comes from</th>
        <th data-fd="node">Shipped in</th>
        <th data-fd="node">Team</th>
        <th data-fd="weight" data-fd-one="service">Services</th>
        <th data-fd="status">Status</th>
      </tr></thead>
      <tbody>
        <tr data-fact="found-01" data-id="Java|Payments|java-base image">
          <td>Java</td><td>logkit 2.14</td><td>Public registry</td><td>java-base image</td>
          <td>Payments</td><td>9</td><td data-status="exposed">exposed</td></tr>
      </tbody>
    </table>
  </section>
  <!-- one section per stage, with the same columns -->
  <dl class="fd-notes"><dt>Vendored copy</dt><dd>A note for every step.</dd></dl>
</figure>
```

| Part | Role |
| --- | --- |
| `.fd-statuses` | The status key, **best first**. Tones follow position (good, then warning, serious, critical); set `data-tone` to `good`, `provisional`, `warning`, `serious`, `critical`, or `neutral` to choose. A temporary or by-hand state is `provisional`. Define every status in words: readers asked "what's the difference between at risk and unsafe?" until the key said |
| `.fd-stage` | One per state of the work, in order. Two or more become numbered tabs showing `.fd-name` and `.fd-when` |
| `data-fd="node"` columns | Two or more, left to right. The last column sorts by weight, largest first, with "Other …" last; each column to its left sits beside what it flows into. `data-fd-order="fixed"` gives every node one slot across all stages, for a column whose nodes come and go (sources, environments) |
| `data-fd="series"` | Optional: what a dot is (a tool, a language). Colors follow the series' order of first appearance and never repaint when a series is filtered off. With one series, dots take their row's status color instead; `data-fd-dots="series"` or `"status"` on the figure overrides |
| `data-fd="weight"` | The count the row carries. Its header names the unit; `data-fd-one` gives the singular |
| `data-id` | What a row *is* across stages, when its path changes (a service that moves from one image to another). Moves, `›n`, and "gone" match rows by it; the default is series plus the last column |
| A row of weight `0` | A node still present but unused, drawn as a dashed "idle" ring (a source kept for one-off use) |
| `data-fd-still` on a row | Drawn and counted, but sends no dots, and its links fade: nothing is moving through it now (a deployment on a build older than the window the view cares about). Weight still counts toward every ring, bar, and total |
| `data-fd-color` on a series cell | The host's own color for that series (a team or product palette), any CSS color, `var()` and `light-dark()` included. The first cell that names one wins. Without it, series take the reference order, which runs out after five |
| `.fd-notes` | Hover notes per node; a stage's own notes override the figure's |
| `script.fd-node-colors` | A JSON object in the figure mapping node names to colors (any CSS color, `light-dark()` included). The node fills with it and its name takes it; `{"color": …, "label": false}` fills the node but leaves the name in the text color, for a grey "mixed" node that shouldn't read as disabled |
| `data-fd-color-by="target"` on the figure | Each link, and each dot along it, takes the color of the node it flows into, in place of the row's series. Everything into a hub shares the hub's color, then fans out in its destinations' colors, so a dot changes color once, at the hub, rather than wearing a series color unrelated to either end |
| `data-fd-replay="<seconds>"` on the figure | Replays the rows through time instead of sending dots at random; see **Replay** below. Rows carry `data-fd-when` (an ISO time: when it was delivered) and optionally `data-fd-start` (when it was opened) |
| `data-fd-fill="ends"` on the figure | In a replay, fill only the first and last columns, for a hub in the middle that everything passes through and nothing stays in (one reviewer between teams and repos) |

## What the reader gets

Built by the script, no markup needed:

- **Tabs that don't move anything.** The chart's height is the tallest stage's,
  and every stage's text and summary stack in one cell, so switching steps
  shifts nothing on the page.
- **A status bar** across every stage at one scale, with the step before drawn
  thin beneath it, so progress reads as the boundaries moving right. Weight a
  later step drops shows hatched as "gone".
- **The moves since the step before**, matched row by row: "15 exposed →
  mitigated", a move to a worse status in red.
- **Change on the chart itself.** A node the step before didn't have wears a
  halo; `›n` beside a node counts the weight through it that moved to a better
  status.
- **Focus.** Hover, tap, or tab to a node: only its paths keep their dots and
  links, a card gives its notes and status split (with a copy button), and the
  line under the chart says it in words. Click pins it; Escape lets go.
- **Series filters** as chips, struck through when off, never mistaken for tabs.
- **Dots that answer.** Point at a moving dot and every dot stops. The held one
  grows and wears a ring, its path stays sharp, and everything off it (the
  other dots, links, and nodes) fades and softens, while a card names its row:
  series, each node on its path, status, and weight. Move off and the flow
  picks up where it stopped. The catch radius is wide enough to take a moving
  dot, and widens while one is held.
- **Colors from any theme.** Every color is resolved the way the browser paints
  it, so a host page that themes with `light-dark()` or `color-mix()` gets the
  same dots as its links.
- **The tables** in a "The numbers behind this chart" disclosure, the current
  step's only.
- Dark mode, reduced motion (no dots; links and rings stay), and print (a
  sankey per stage, below).

## On paper

Dots can't move on paper and tabs can't be pressed, so when the page prints,
the script's print block takes the place of the tabs, the live plot, and its
summary: **every stage, in order**, each with its name, its note, its status
bar and moves, and a sankey drawn from the same table.

- **Ribbons are as wide as their weight and colored by status.** Paper has one
  color channel to spend, and status is what the rings carried; the series
  stay in the tables.
- **Ribbons cross as little as the layout allows.** They leave a node in the
  order of where they go and arrive in the order of where they came from, drawn
  as opaque tints, widest first, so a thin ribbon stays visible on top.
- **Nodes are bars colored where the ribbons touch them**: arrivals on the left
  half, departures on the right, so a bar's split by status lines up with its
  ribbons.
- **Labels have no halo**, since some PDF viewers print a text halo as a smear;
  each label sits in clear space beside its bar.
- **Small nodes keep room for their name**, never a thicker bar, so the widths
  still read as volume.
- **One node order for every stage**, so the printed stages compare the way the
  tabs do: each node sits beside what it connects to, so ribbons from one
  source stay together rather than crossing the chart. A fixed column keeps its
  slots.

"The numbers behind this chart" prints every stage's table, each captioned with
its stage. Nothing needs adding to the markup; a page printed with `/fathom:pdf`
gets it.

## Replay

By default dots set out at random, weighted by each row's weight, so density is
volume but clumps mean nothing. When each row is a dated event (a merge request,
a deploy, a review), `data-fd-replay="20"` plays the year through in 20 seconds
instead, so a burst on the chart is a burst in the work:

- **A dot sets out when its work began.** It leaves at the row's `data-fd-start`
  (or its `data-fd-when` without one), and the span runs from the first
  delivery to the last.
- **Its trip says how long it was open.** On the replay's own clock most work
  (open a day or so) would flash across in a frame, so the trip grows with the
  log of the time open: about two seconds for a same-day change, about nine for
  one open for months.
- **Nodes keep score.** Every node past the first starts faint and fills like
  a glass, its level rising with the share of its weight that has reached it; a
  first-column node starts full and drains as its dots leave. A date says how far
  through the span the replay is, under the first column's node when it has one
  (the chart's source), else at the column's foot. When the span
  has played and the last dot has landed, the full chart holds a moment, then
  everything resets together.
- Holding a dot pauses the clock; reduced motion shows the static chart, nodes
  full.

```html
<figure class="flowdots" data-fd-replay="20" data-fd-color-by="target">
  …
  <tr data-fact="mr-412" data-fd-start="2026-03-02T17:04:00Z" data-fd-when="2026-03-04T21:40:00Z">…</tr>
```

## Design rules

These came from building the first one with its reader, one correction at a
time:

1. **Stages are tabs, filters are chips.** A reader took a row of toggles for
   tabs. Stage names follow one pattern: all verbs ("Assess exposure",
   "Minimize risk"), not a mix of states, dates, and project names.
2. **Show danger, not just volume.** The first draft had no way to see which
   flows were dangerous. The ring is that signal. Order statuses so the worst
   is last and make the bad ones warm.
3. **Progress is a continuum.** Rounding a node to its worst status hid the
   work done. The ring shows the split; the bar and `›n` count the movement.
4. **What a step adds should be obvious.** A thin outline around new nodes
   went unseen; a filled halo didn't.
5. **Co-locate.** Order each column by what it flows into, so a release sits
   beside the image that carries it, and the last column by size.
6. **Drop controls that don't carry weight.** A slider and a set of options
   that changed only how tidy the chart looked were cut. Stages and series
   filters earn their place; most other knobs don't.
7. **Two to five series, ideally three, unless the reader already knows the colors.** The series colors are the reference
   categorical order, which stays distinguishable for color-blind readers for
   three series; at four or more, the chips and the hover are what tell them
   apart. More than five: fold into "Other" or chart by status, unless each
   series already wears a color its readers know (a team's color across their
   tools); then give each cell its `data-fd-color` and let the chips name them.
9. **Motion means something is moving now.** Dots on every row read as "all of
   this is live". When some rows are settled (a release adopted months ago),
   mark them `data-fd-still`: they keep their weight in the counts and rings,
   and the dots show only what is in motion.
8. **Counts are arithmetic over the table.** The node totals, bar, and moves sum
   the cited rows on the reader's screen, like a bar's length. A total stated in
   the view's prose is still a fact: record it as a `measure` first.
10. **A clump should mean something.** Random dots bunch up and the reader
   reads the bunching as a burst. When rows are dated, replay them, so the
   bursts are real; and slow the trip by the log of time open rather than to
   scale, since to scale most dots flash past unseen.
