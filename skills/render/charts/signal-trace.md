# The `signal-trace` chart

A level traced over time against the line it must not cross, like a trace on
an oscilloscope: one screen per run, every screen in a figure on one clock and
one scale, so a run that held and a run that didn't read as two shapes, one
above the other. Each stretch past the line is drawn red, filled to the line,
and labeled with its worst value and how long it lasted; the one the bottom line
rests on can also be circled with a [redline](redline.md). Reach for it when the
question is "did it stay above the floor, and when it didn't, how far and for
how long?"

`fathom scaffold <brief> --record <dir> --chart signal-trace` inlines
`signal-trace.css` and `signal-trace.js`, with `redline` ahead of them, and
stamps the view with both names, so `fathom views` reports the view as stale
when either template changes. Outside fathom, inline the four files in any
page, redline first.

## Why it beats a line chart with a threshold

| The reader asks | A line chart with a threshold | A table of minimums | signal-trace |
| --- | --- | --- | --- |
| Did it hold? | Find where the line dips under another line | One number per run | A verdict beside each screen: held, or how many times it didn't |
| Where, how far, how long? | Read it off the axes | Nothing | Each breach red, filled to the floor, and labeled with its worst value and its length; the one that matters circled |
| Is this run's shape the good one? | Two runs overlaid tangle; two charts have two scales | Nothing | One screen per run on one clock and one scale, so shapes compare at a glance |
| What was it at 10:58? | Hover, if the chart has it | Nothing | Point anywhere on a screen and the cursor reads the level there |

## When to use something else

- **No floor or ceiling matters**: a plain line chart; `signal-trace` draws without
  one, but its point is the breach.
- **Several items each took a while**: `box-whiskers`.
- **Things move through stages of a path**: `flow-dots`.
- **More than about six runs**: chart the ones that differ and say how many the
  rest were.
- **Runs of different sizes** (4 nodes in stage, 16 in production; a queue of
  tens beside one of thousands): one figure per size, each with its own scale,
  in the same section. On one shared scale the small runs flatten into a line
  near the bottom and their breaches vanish. `fathom check` warns when a trace
  covers less than a quarter of its figure's scale.

## Markup

The chart reads everything from the figure's tables, so every value it draws is
in a table `fathom check` has read. Each row cites the fact that holds its
values. Put the exact instant in `<time datetime>`, which the chart reads and
the check skips; a bare number in the `at` cell is minutes from the run's
start.

```html
<figure class="signaltrace" id="serving">
  <figcaption>
    <h3>Run A went below the floor twice; runs B and C never did</h3>
    <p>Point at a screen to read the count at that moment.</p>
  </figcaption>
  <table>
    <thead><tr>
      <th data-st="trace">Run</th>
      <th data-st="floor">Floor</th>
      <th data-st="of">Of</th>
      <th data-st="note">Setup</th>
    </tr></thead>
    <tbody>
      <tr data-fact="run-a-setup"><td>Run A</td><td>3</td><td>4</td><td>300s default warmup</td></tr>
      <tr data-fact="run-b-setup"><td>Run B</td><td>3</td><td>4</td><td>900s warmup</td></tr>
    </tbody>
  </table>
  <table>
    <thead><tr><th data-st="trace">Run</th><th data-st="at">When (PT)</th><th data-st="value">Nodes serving</th></tr></thead>
    <tbody>
      <tr data-fact="run-a-serving"><td>Run A</td><td><time datetime="2026-12-17T18:44:00Z">10:44</time></td><td>4</td></tr>
      <tr data-fact="run-a-serving"><td>Run A</td><td><time datetime="2026-12-17T18:47:51Z">10:47</time></td><td>3</td></tr>
      <tr data-fact="run-a-serving" data-redline><td>Run A</td><td><time datetime="2026-12-17T18:57:46Z">10:57</time></td><td>2</td></tr>
    </tbody>
  </table>
</figure>
```

| Part | Role |
| --- | --- |
| Samples table | Required: `data-st="trace"`, `"at"`, and `"value"`. One row per change in the level; the trace holds each value until the next row, so a sample is needed only where the level moves, plus one at the end |
| `data-st="trace"` | What a row belongs to. The traces table matches its rows to samples by this text |
| Traces table | Optional, one row per trace, in the order the screens appear. Without it, each trace is a screen in the order its samples first appear, with no limits |
| `data-st="floor"` | Optional: the level a trace must not go under. Each stretch under it is a breach |
| `data-st="ceiling"` | Optional: the level a trace must not go over. A trace can have both |
| `data-st="of"` | Optional: the whole the values are out of, so they read "2 of 4" |
| `data-st="note"` | Optional: a short line under the trace's name (the setup that differed) |
| `data-redline` | Optional, rarely: on a sample, circle the breach it falls in; on a trace's row, circle every breach of that trace, the ones its verdict counts. Only for what the bottom line rests on: mark the trace when the headline counts its breaches ("below the floor twice"), a sample when it rests on one of them. Each circle counts toward the view's limit; [redline.md](redline.md) says when one is earned |
| `data-st-shape="line"` | On the figure: join samples with straight lines, for a level that moves continuously (latency, queue depth), instead of holding each value. Breaches then start and end where the line crosses the limit |
| `data-st-clock="wall"` | On the figure: label each screen's axis with the time of day instead of the time since the trace began. Every screen still spans the same length of time |
| `data-st-tz` | On the figure, with `wall`: the zone of the axis, `utc` (the default), `local` for the reader's own, or a zone name such as `America/Los_Angeles`. The screen names its zone |

The column headers name things on the chart: the value column's header is the
trace in the key, and the floor and ceiling headers name the dashed lines
("floor 3 of 4") and the verdicts.

## What the reader gets

Built by the script, no markup needed:

- **One screen per trace**, every one on the same clock (as long as the longest
  trace) and the same scale (spanning every value and limit), with a graticule:
  a line at each level, a division at each time step, minor ticks between.
- **A verdict beside each screen**: a check and "Never below the floor", or a
  cross and how many times it went under, with the lowest value and the time
  under the floor in all.
- **Each breach red and labeled**: the trace turns red past the limit, the gap
  between it and the limit is filled and hatched, and its worst value and length
  sit beside it ("2 of 4 for 2.2m"), so a second breach reads as plainly as the
  first.
- **A ring on the breach that matters**, where a row is marked `data-redline`:
  drawn on once, one ring after another, the first time its screen scrolls into
  view, with the worst value and length appearing beside it ("2 of 4 for
  2.2m").
- **A cursor**: pointing at a screen draws a line and reads the time and level
  there, red when it's past the limit.
- **A key in words** and **a spoken summary** of each screen (its verdict, its
  lowest value, its time past the limit), and a title on each ring naming when
  its breach started and ended.
- **The tables** in a "The numbers behind this chart" disclosure.
- Dark mode (a phosphor trace on a dark screen), and print (white screens, no
  glow, every ring drawn).

## Design rules

1. **Every breach shows and says how bad; one is pointed at.** Red, a hatched
   fill, and a label mark each breach, so it reads at a glance and without
   color, and none is left for the reader to measure. A ring is the renderer
   saying "this one", so it goes only where the bottom line needs it: ringing
   every breach would make none of them stand out.
2. **One scale for every screen in a figure, and one size of run per figure.**
   Shapes are only comparable when a minute and a node are the same size on
   every screen; a run that took longer is a longer trace, not a squeezed one.
   But a run of 4 beside a run of 16 is not a comparison of shapes: the scale
   the large one needs flattens the small one. Give each size its own figure.
3. **At the floor is not under it.** A trace that sits on the floor holds it;
   only a value under the floor (or over the ceiling) is a breach, and only
   that part of the trace turns red.
4. **Every number is a row or arithmetic on rows.** The worst value is a
   sample; the time under the floor is a sum of differences between sample
   times; the verdict counts breaches. Nothing is drawn the tables don't hold.
