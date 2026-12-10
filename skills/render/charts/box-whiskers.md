# The `box-whiskers` chart

How long each item took from its first activity to done, one row per item on a
shared clock. The box is the work itself: the time it would have taken had the
first attempt worked. The whiskers are everything around it, from the first
activity to the end event, with each failure marked on them and related events
(commits, retries, approvals) ticking above. Reach for it when the question is
"why did this take so long, and where did the time go?"

`fathom scaffold <brief> --record <dir> --chart box-whiskers` inlines
`box-whiskers.css` and `box-whiskers.js` and stamps the view with the chart's
name, so `fathom views` reports the view as stale when the template changes.
Outside fathom, inline the same two files in any page.

## Why it beats a Gantt chart or a table of durations

| The reader asks | A table of durations | A Gantt chart | box-whiskers |
| --- | --- | --- | --- |
| How long did each take? | One number per row | Bar length | The elapsed time, printed at the end of the row |
| How much of that was the work, and how much the waiting? | Two numbers, compared by hand | One bar, the split invisible | The box against the whisker, on every row at one scale |
| Where did it go wrong? | A failure count | Nothing | A cross on the whisker at each failure, at the time it happened, and a count column |
| What else was going on? | Nothing | Nothing | Ticks above the row (commits, approvals), and every row on one clock, so overlaps line up |

## When to use something else

- **One item**: a timeline, not a chart.
- **Only the totals matter**: a sorted bar of elapsed times.
- **Items flow through stages of a path**: `flow-dots`.
- **More than about 25 items**: group them, or chart the slowest and say how
  many the rest were.

## Markup

The chart reads everything from the figure's tables, so every time it draws is
in a table `fathom check` has read. Each row cites the fact that holds its
times; a cell's visible text (`16:26`) must be digits that fact holds. Put the
exact instant in `<time datetime>`, which the chart reads and the check skips.

```html
<figure class="boxwhiskers" id="builds">
  <figcaption>
    <h3>How long each image took to reach production</h3>
    <p>The box is the build that made it; the whiskers are the attempts and the
       waiting around it, from the first commit to the in-production tag.</p>
  </figcaption>
  <ul class="bw-kinds">
    <li data-kind="failure"><b>Failed</b> a build attempt that failed</li>
    <li data-kind="tick"><b>Commit</b> a change to the image's source</li>
  </ul>
  <table>
    <thead><tr>
      <th data-bw="item">Image</th>
      <th data-bw="start">First activity</th>
      <th data-bw="work-start">Build started</th>
      <th data-bw="work-end">Build done</th>
      <th data-bw="end">In production</th>
      <th data-bw="count">Failed</th>
    </tr></thead>
    <tbody>
      <tr data-fact="build-core-2019">
        <td>Core 2019</td>
        <td><a href="https://…/pipelines/1"><time datetime="2026-12-09T16:26:17Z">16:26</time></a></td>
        <td><time datetime="2026-12-09T22:49:36Z">22:49</time></td>
        <td><time datetime="2026-12-09T23:23:52Z">23:23</time></td>
        <td><time datetime="2026-12-09T23:51:53Z">23:51</time></td>
        <td>3</td>
      </tr>
    </tbody>
  </table>
  <table>
    <thead><tr><th data-bw="item">Image</th><th data-bw="at">When</th><th data-bw="kind">Kind</th><th data-bw="label">What</th></tr></thead>
    <tbody>
      <tr data-fact="build-core-2019-fail-1">
        <td>Core 2019</td><td><time datetime="2026-12-09T20:17:15Z">20:17</time></td>
        <td>failure</td><td><a href="https://…/pipelines/2">monitor job failed</a></td></tr>
    </tbody>
  </table>
</figure>
```

| Part | Role |
| --- | --- |
| `data-bw="item"` | What a row is. The events table matches its rows to items by this text |
| `data-bw="work-start"`, `"work-end"` | The box: the work that produced the result. Required; a row without both is skipped |
| `data-bw="start"` | Optional: the first activity, where the whisker begins. Without it, the earliest of the work and the item's events. A link in the cell makes the cap a link |
| `data-bw="end"` | Optional: the end event (released, deployed, approved), drawn as a diamond; the elapsed time runs from the first activity to it. A link in the cell makes the diamond a link. Without it, the row ends at the work's end and reads "not done" |
| `data-bw="count"` | Optional: the number in the right-hand column, headed by this column's name. Without it, and with an events table, the column counts each item's `failure` events |
| `data-bw="note"` | Optional: a short note under the item's name ("build 1 of 2") |
| Events table | Optional, matched by item. `kind` is `failure` (a cross on the whisker), `tick` (a mark above the row), or anything else (a ring on the whisker). A link in the `label` or `at` cell makes the mark a link |
| `.bw-kinds` | Optional: names each event kind for the key, with what it means |
| `data-bw-tz="local"` | On the figure: show times in the reader's zone instead of UTC. Either way the axis names the zone |
| `data-bw-order="table"` | On the figure: keep the table's row order instead of ordering by first activity |

## What the reader gets

Built by the script, no markup needed:

- **One clock for every row**, gridlines at a step that keeps about a dozen of
  them, labels every other one when the chart runs narrow, and the last quarter
  of the axis kept clear so each row's elapsed time fits beside its end.
- **Rows in order of first activity**, so what started first reads first.
- **The elapsed time** from first activity to the end event, printed after it.
- **A count column** of failures, a cross and the number, a muted 0 where there
  were none.
- **A key in words**: each mark beside what it means, named from the table's
  column headers and the `.bw-kinds` list.
- **Hover titles and a spoken summary** for every mark and row, so the times
  read without the table.
- **The tables** in a "The numbers behind this chart" disclosure.
- Dark mode, and print (the chart and the tables, no scrolling).

## Design rules

These came from building the first one with its reader:

1. **The box is the ideal case.** It's the one attempt that worked, so the
   distance from the left cap to the box is the cost of everything else.
2. **Start where the work started.** A row that opened at its first build hid
   the commits that came before it; the first activity is the earliest of
   commits, attempts, and the work.
3. **Show elapsed per row, not a median.** Readers asked how long *this* one
   took; the medians were dropped.
4. **Leave out what you can't explain.** Canceled attempts with no recorded
   reason were noise; leave them out of the events table rather than mark them.
5. **An item that shipped twice gets two rows.** When a first fix and a fuller
   one were both in use, one row with two boxes hid the second build's own
   wait; each build is its own row, noted "build 1 of 2".
6. **Shape carries the meaning.** The cap, box, diamond, cross, and tick are
   distinct shapes, and the key names each, so nothing reads by color alone.
