---
name: render
description: This skill should be used when the user wants a document made from a fathom record, for one reader, such as "/fathom:render", "write this up for managers", "render the analysis", "make the RCA page", "an explainer for the product team", "a postmortem draft", "render all the views", "re-render as of the latest version", a view that needs a sankey, flow, or before-and-after diagram of how things move through stages, one that shows how long each of several things took and where the time went, or one that shows whether a level held its floor over time (capacity through a rolling restart, a run that held next to one that didn't). Renders a view from the record as of a version, an audience brief, a format, and a style; cites every fact, stamps the version and audience, and runs fathom check before the view is published.
argument-hint: "<brief> [as of v<N>] [<format>] [<style>] [<record name or dir>]"
---

# Render

A view is `render(record as of a version, audience brief, format, style)`. It
chooses, orders, phrases, and leaves out; it never adds a fact. Rendering is
cheap and repeatable, so a view that's wrong or stale is rendered again, never
patched.

Run the CLI as `${CLAUDE_PLUGIN_ROOT}/scripts/fathom`, written `fathom` below;
`fathom --help` documents every subcommand and exit code.

## 1. Pin the inputs

| Input | Default | Read with |
| --- | --- | --- |
| Record | the one this session uses | `fathom show <dir>` |
| Version | the latest | `fathom version <dir>` |
| Brief | the one the user names; ask with the kind's list when unclear | `fathom kind <dir>`, then `fathom brief --record <dir> <name>` |
| Format | an HTML page | the user's words: page, artifact, PDF, one-pager |
| Style | the house look of where it's going | the user's words; a named style below, or `fancy` for PDF |
| Visibility | the brief's `visibility` | where the user says the view goes: a public page, a channel the whole organization reads, the team's own space |

Named styles live in `${CLAUDE_PLUGIN_ROOT}/skills/render/styles/`: a
stylesheet each, whose header comment gives the markup it styles, and a script
when the style has one. Inline them in the view and write the body in that
markup. A style is only the look; how plainly a view reads is its brief's
framing (`eli`, `ste`), so a plain-words page in another look is the same brief
in another style.

| Style | Asked for as | Fits |
| --- | --- | --- |
| `how-to` | "how-to", "step by step", "like a wikiHow article", "a runbook" | A procedure the reader follows, which the `how-to` brief writes. Its level pill says who it's for: "Beginner" under `eli` framing. Step, part, and method numbers are CSS counters, so they need no `data-literal` |

Chart templates live in `${CLAUDE_PLUGIN_ROOT}/skills/render/charts/`: a
stylesheet and script each, with a guide (`<name>.md`) giving when to use it and
the markup it reads. Each draws from tables of cited rows in the view, so
`fathom check` reads every number the chart draws. Read the guide before
writing the chart, and pass `--chart <name>` to `fathom scaffold` (step 5).

| Chart | Reach for it when | Instead of |
| --- | --- | --- |
| `flow-dots` | Things move through two or more stages of a path (release → source → image → team, client → gateway → service) and the reader needs to see which of it is in trouble, or how it changes across the steps of the work | A sankey, alluvial, or network diagram; two sankeys side by side for before and after |
| `box-whiskers` | Several items each took a while to get done (builds to release, tickets to close, services to recover) and the reader needs to see how long each took, how much of it was the work and how much the waiting and retries, and where it failed | A Gantt chart, or a table of durations |
| `signal-trace` | A level (nodes serving, healthy hosts, error rate, queue depth) must stay above a floor or below a ceiling, and the reader needs to see whether it did, where and how far it crossed, and for how long, often comparing a run that held with one that didn't | A line chart with a threshold line; a table of minimums |

**Point at what matters, rarely.** When the bottom line rests on one thing a
reader could miss on the page (the breach that decides the verdict, the outlier
that changes the decision, the one cell that missed), mark it `data-redline`
and the `redline` template circles it in red. Read its guide (`redline.md`,
beside the charts) first: at most three per view and usually one, only on cited
elements, never on what already stands out. A ring on everything is a ring on
nothing, and `fathom check` warns past three.

Prefer `flow-dots` whenever a sankey comes to mind: it carries the same volume,
plus status at every node and the change between states on one fixed layout,
which a sankey can't show.

When several views are wanted, render every one from the same version unless
the user asks otherwise, so they agree by construction.

`fathom brief` prints the brief, any brief it extends, and every framing rule
they name. Follow all of it: the brief decides how the bottom line is framed,
what goes in, the tone, the depth, and what is left out.

## 2. Read the facts

```bash
fathom show <dir> --as-of <N> --full
```

Use only these rows. **When the brief needs a fact the record doesn't hold,
stop**: name the missing fact and record it first (`/fathom:record`), then
render from the new version. A number typed into a view is a fact the record is
missing.

A fact marked `superseded by` is history: state it only where the brief asks
for how the work changed, and say what replaced it. A fact marked
`contradicted by` is unsettled: a view that states it states the
contradiction too, or leaves both out. `fathom check` names any cited fact in
either state.

The output leads with the `lede`: the record's own bottom line, the facts it
rests on, and whether it is `stale`. **Start from the lede, not from the
facts.** Working the bottom line out again from every row lets whatever was
discussed last dominate it. When the record has no lede, or it is stale, stop
and revise it first (`/fathom:record`, step 4), then render from the new
version.

## 3. Vet each fact the view will state

`fathom check` proves a view says what the record says, not that the record is
right. Recording stays fast on purpose, so the render is the last stop before a
reader acts on a fact. Run the five checks in "Vetting a fact" in
`${CLAUDE_PLUGIN_ROOT}/guides/verification.md` (firsthand, read, earned,
consistent, confirmed) on every fact the view will state, and record what they
change before rendering. The guide is the same method `/fathom:proof` rules
with.

**Absence, limit, totality, and cause are facts of their own.** "Nothing
showed exploitation", "detection came only from the advisory", "every host",
"which is why it was safe": each claims more than the event or count it sits
beside, and a cited fact for the event doesn't carry it. State one only where a
cited row says it, and an absence only from a row whose basis names what was
searched ("searched the IIS logs 12:00-16:00, no hits"). When the brief asks for
a section the record can't fill, the section says **Not recorded**; never fill
it by inference. A gap the brief exposes is a finding for the reader, and the
fact to capture next time (`/fathom:record`).

## 4. Judge who may read each fact

One record feeds every audience, so each render is a chance to send a fact to
readers its source never had. Judge every fact the view will state against the
view's visibility, the way `${CLAUDE_PLUGIN_ROOT}/guides/visibility.md`
describes: state what is at or wider than the view, leave out what is narrower,
and ask once, for every unsure fact together, recording each answer with
`fathom classify` before writing the view. The same guide is what
`/fathom:slack` judges a post with.

## 5. Write the view as HTML

HTML is the form `fathom check` reads; PDF and published pages print from it.
Start from the skeleton the CLI prints, in the scratchpad:

```bash
fathom scaffold <brief> --record <dir> [--as-of <N>] [--visibility <level>] [--style <style>] [--chart <chart>] > <view.html>
```

It stamps `<head>` with the version, the audience, the visibility (the brief's
unless given), the named style, and any chart templates, inlining each one's
stylesheet and script.
It opens the body with the lede cited as `data-fact="lede"`, puts the view's
PDF block (`data-fathom-pdf`) after `<main>`, and closes with the "Rendered
from `<record title>` v`<N>` for `<audience>`" footer, marked `data-literal`.
Leave the PDF block as it is, below the content: `save` points it at the PDF
step 7 prints, and it hides itself when the page is printed. It refuses (exit 1) when the record has no lede as of that
version, or the lede is stale; revise the lede first (step 2).

- **Keep the stamps where the skeleton puts them.** The version stays out of
  the title, the headings, the eyebrow, and any meta line or grid at the top; a
  reader meets it once, in the footer (on paper, the foot of the last page).
  Add a style's font `<link>` from its header comment, and reshape the header
  into the markup that comment gives.
- **Cite every fact.** Wrap each rendered fact in an element carrying
  `data-fact="<key>"` (several keys space-separated when a sentence rests on
  more than one). A table row cites on the `<tr>`, and so does each row a
  chart template draws from; a hand-drawn chart cites on its container. Cite facts stated in words too ("the fix shipped"), not only
  numbers.
- **Mark non-facts sparingly.** A number that isn't a fact (a step number typed
  as text, a section count in a heading) goes in an element with
  `data-literal`. The check counts these; a view full of them is hiding facts.
- **Reframe the lede for this reader.** The skeleton holds it as recorded;
  the brief's `bottom-line` says how to reframe it: the state of the work and
  the one ask for a manager, the mechanism named for an engineer. Keep
  `data-fact="lede"`, alongside any fact the sentence states beyond it. When the view's bottom line departs
  from the lede, say why in the view; a reframing that changes the conclusion
  means the lede is wrong, so revise it instead. Then the detail for the reader
  who reads on.
- **State certainty in the audience's terms**: the basis beside the claim for
  engineers, a label ("likely") for a manager, whatever the brief says.
- **Say what's left out and link the view that has it.** The brief's
  `leaves-out` and `links-to` name both. Link the other view's file or URL when
  it exists; otherwise name it and offer to render it.
- **Lay out a page meant to print** by `/fathom:pdf` step 4's design rules,
  and review its preview against that skill's design checks before saving.
- **Present, don't compute.** Converting a timestamp to the audience's zone and
  formatting a number are presentation. A difference, a sum, or a rate the
  view's text states is a new fact: record it as a `measure` first. A chart
  template is the one exception: it may draw arithmetic on its cited table
  rows (a total, an elapsed time), since every input is checked.

## 6. Check

```bash
fathom check <view.html> --record <dir>
```

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 | Every number sits in a citation, every citation resolves as of the stamped version, every cited number is held by a cited row, and no cited fact is narrower than the stamped visibility | Save it, then publish (step 7) |
| 3 | Each failure is printed with its text | Fix the view, or record the missing fact and render again. Never publish a failing view |
| 1 | No record, or no such version | Report it |

The check works on facts, not wording: two renders of the same inputs can phrase
things differently and both pass. The one exception is a short list of words
that claim more than a fact usually holds, an absence ("no", "nothing",
"never", "not from"), a limit ("only"), a totality ("every", "all"), or a cause
("which is why", "because", "so that", "therefore"): a citing element that says
one when none of its cited facts does gets a `WARN` line. Warnings leave the
exit code alone; they are what step 3's rule missed.

**Look at the page before saving.** The check reads every number a chart draws
from, never the drawing. Open the view in a browser and screenshot each chart
once its animation settles (rings draw one after another, so wait for the
last), and read it against what the view says: every
breach the verdict counts is visible and labeled, every ring the bottom line
needs is drawn, no trace flattens into a line on a scale shared with something
bigger, and no label covers another. A chart that passes the check can still
hide its own point; fix the markup and render again. Load each new render at a
fresh URL (add a query string): a browser can serve the page it cached, with the
chart script that was inlined before.

Before saving, reread the view sentence by sentence against the facts each one
cites, with the five checks from step 3: a sentence passes when its cited facts
say all of it, not just its subject. Resolve every `WARN` by rewording, by
citing the fact that does say it, or by recording that fact and rendering again
from the new version. A reader who wants a ruling on one sentence can ask for
`/fathom:proof`.

Write the view in the scratchpad, then save it into the record:

```bash
fathom save <view.html> --record <dir> [--name <view name>] [--accept-warnings]
```

`save` checks the view again and refuses while it has failures or claim
warnings; pass `--accept-warnings` only once you have vetted each warning and
kept the wording on purpose. It copies it to `views/<name>/v<N>.html` in the
record, and logs the inputs it came from, so a later `fathom views <dir>` can
say what has moved since. It prints the saved file's absolute path and, under
it, the record's `views/` folder and the `pdf` path the view's PDF block now
points at (`v<N>.pdf` beside `v<N>.html`). The name defaults to the brief; give one when a brief
renders more than one view of the record (`--name upgrade-how-to`). A re-render
at the same version is kept beside the earlier one, never over it.

## 7. Publish in the format

**Check the destination first.** Who can read where the view is going has to be
within its stamped visibility. A shared artifact, a PDF sent to a list, and a
chat post each reach whoever holds the link or the channel. When the
destination is wider, stop and ask: render again at the wider visibility (step
4 leaves out what can't go), or publish somewhere narrower.

**An HTML page always carries its PDF.** Before a page on disk or an artifact
goes out, print the saved view to the `pdf` path `save` reported, so the page's
PDF block shows it and its Download PDF button saves it:

```bash
${CLAUDE_PLUGIN_ROOT}/skills/pdf/scripts/to-pdf.py <saved view.html> <its pdf path> --record <dir>
```

It re-checks the view and fits one US Letter page by default. On exit 3 (too
long for one page) print it again with `--paginate`: this PDF is a copy of the
page, so it keeps every section rather than condensing. On exit 4 (content runs
past the margin) fix the width with a `--css` override as `/fathom:pdf` step 3
describes.

| Format | How |
| --- | --- |
| A page on disk | The saved file in `views/`, with its PDF beside it; under `.fathom/` both stay out of commits with the record. Opened from disk, the browser's own viewer embeds the PDF, and the button opens it in a new tab to save |
| A shared web page | Publish the saved HTML with the `Artifact` tool, with `files: {"<pdf file name>": "<its pdf path>"}` (the name the block points at, as `v<N>.pdf`) and `capabilities: {downloads: true}`. The artifact frame blocks embedded PDFs and download links, so the block draws the PDF's pages with pdf.js and saves it through the `downloads` capability |
| PDF on its own | `/fathom:pdf` with the saved view and `--record`; it re-checks before printing |
| A Markdown page on a site that renders its inline HTML (docsify, for one) | Write the page itself as the view, and check the `.md`: the stamps go in as `<meta>` tags, each fact in an HTML element carrying its `data-fact` (a block, or a `<span>` inside a heading), so the published file is the checked one. A plain `#` line holding a number fails the check; cite it with a `<span>`, and strip the tags wherever the site reads the heading as text. Save the `.md` too |
| A chat post or an email | `/fathom:slack` or `/fathom:email` with the saved view as the source: `fathom message` converts the checked view, refusing one that fails, and ends it with the version, audience, and a link to the full view |
| Other Markdown, slides, a word-processor document | Convert from the checked HTML, keeping every fact as the view states it, and say in the report that the converted copy is outside the check |

Once it is out, log where it went, so drift is measured against what readers
got:

```bash
fathom publish <view name> --record <dir> --to <url, channel, or list>
```

To find what needs rendering again, `fathom views <dir>` lists each view's
latest render and what has moved since: the cited facts that changed, and
whether its brief or style did. Render a stale view again rather than editing
it. It also names two renders of one view from the same inputs that cite
different facts: one of them left a fact out or took one in, so vet both
against the brief and keep the right one.

`save` keeps `views/index.html` beside the saved views: a thumbnail of each
view's latest render with its audience, version, visibility, staleness, and
where it went, linking every render and its PDF. `fathom index <dir>` rebuilds
it, after facts move, without saving a view. Each saved copy also carries a
folded **Sources** list, left out of print, giving each cited fact's row,
certainty, when it was recorded, and basis; pointing at a cited element shows
the same.

A view published once and later edited by hand has drifted from the record.
When a view's published copy may have been edited (the user brings it back, or
asks whether readers still have what went out), compare it with what was
published:

```bash
fathom drift <view name> --record <dir> [--current <file> | --current -] [--to <destination>]
```

It compares against the saved render, or the exact text a message carried
(`publish --sent`), and reads the destination itself when it is a file here.
For an artifact, read it with `read_artifact` and pass the HTML with
`--current`; for a post or email, ask the user to paste it. It ignores markup
differences between formats.

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 | The copy says what was published | Report it |
| 4 | Each removed and added block is printed, and each number the edit adds that no fact holds | Offer to record what the edit adds (`/fathom:record`, with the edited copy as the basis), then render again; never edit the saved view to match |
| 1 | No publish logged, or the copy can't be read from where it went | Ask for the copy; never report no drift without reading it |

## 8. Report

Name each view with its brief, version, visibility, and format, linked to where
it lives, with its PDF's path, the `fathom check` result line, what each view leaves out with the
view that carries it, and each fact left out for its visibility. Then the vet:
how many cited facts were confirmed against a primary source, how many stay
secondhand or inferred, and each contradiction found with how it was resolved.

When the run saved more than one view, lead the report with the folder that
holds them, the `in <folder>` line `fathom save` printed, on a line of its own
and wrapped in backticks, so a terminal makes it a link that opens in Finder.
Name each saved view by the absolute path `save` printed for it.
