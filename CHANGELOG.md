# Changelog

## Unreleased

### Added

- **An "oscilloscope" chart for a level that must hold a certain signal shape.** `fathom scaffold --chart signal-trace` inlines a chart that traces a level over time (nodes serving, healthy hosts, error rate) against a floor or a ceiling, one screen per run on one clock and one scale, so a run that held and a run that didn't read as two shapes side by side. Each stretch past the limit turns red, is filled to the limit, and is labeled with its worst value and how long it lasted, so a second breach reads as plainly as the first; beside each screen a verdict says whether the run held, with its lowest value and its time under the floor. Pointing at a screen reads the level at that moment. It reads two tables of cited rows (the runs with their limits, and the samples), so `fathom check` covers every value it draws, and the tables stay as the chart on paper. `/fathom:render` reaches for it in place of a line chart with a threshold line. Runs of different sizes go in figures of their own: `fathom check` warns when a trace covers less than a quarter of the scale its figure shares, where its shape and breaches would flatten into a line, and `fathom save` refuses until that is fixed or accepted.
- **A redline to point at what matters.** Mark the one thing a view's bottom line rests on with `data-redline` (a sample in a `signal-trace` chart, a table cell, a key figure) and it is circled in red as with a pen, drawn on the first time it is seen, with a label from its cited rows: in `signal-trace`, the breach's worst value and how long it lasted. Marking a `signal-trace` run's row circles every breach its verdict counts, so "below the floor twice" points at both, and a circle with no room beside it carries its label inside the breach. It is meant to be rare: `fathom check` warns when a view circles more than three things, counting each circle a chart draws, or circles something no fact backs, and `fathom save` refuses until the warnings are dealt with or accepted. A chart template can now require another (`// fathom-requires: redline`), and `fathom scaffold --chart` inlines it ahead of the chart.

### Changed

- **`/fathom:render` looks at the page before saving.** `fathom check` reads the numbers a chart draws from, never the drawing, so a chart can pass and still hide its point: a breach without a label, a ring that never drew, a run flattened on a scale it shares. The render skill now screenshots each chart once its animation settles and reads it against what the view says before the view is saved.
- **The icon matches the marketplace's shared icon style.** Its three wedges are now green, cyan, and slate blue, on a slightly rounder tile. The docs site's favicon follows.

## 0.6.0

### Added

- **`fathom export` writes a record as KDL.** `fathom export <record>` prints every row as a KDL v2 document, `--current` only the facts current as of the latest version (or `--as-of <N>`), and `-o <file>` writes it to a file; every row reads back exactly as the record holds it. `record.jsonl` stays the live record; the export is a copy for a bundle, an attachment, or a reader without fathom. The [export reference](https://chris-peterson.github.io/fathom/#/export) gives the document's shape with examples.
- **A flowing-dots chart can replay the work through time.** Give each row of a `flow-dots` table when it was delivered (`data-fd-when`) and, optionally, opened (`data-fd-start`), and set `data-fd-replay="<seconds>"` on the figure: each dot sets out when its work began and travels slower the longer it was open, so bursts on the chart are bursts in the work rather than chance. Nodes fill like a glass as their weight arrives and the first column drains as it leaves, with the date under the first column, then everything resets together; `data-fd-fill="ends"` keeps a hub in the middle unfilled.
- **Links and dots can take the color of where they're going.** `data-fd-color-by="target"` colors each link, and each dot along it, by the node it flows into, so everything into a hub shares one color and fans out in its destinations' colors.
- **Node colors.** A `script.fd-node-colors` JSON map in the figure fills named nodes and colors their labels, any CSS color, `light-dark()` included.
- **A flowing-dots chart prints as a sankey of every stage.** On paper the dots can't move and the tabs can't be pressed, so a printed `flow-dots` chart now draws each stage in order as a sankey from the same table, ribbons as wide as their weight and colored by status, nodes as bars split by status, each with its note and its status bar. Before, a PDF showed only the first stage's links, without their dots.

### Changed

- **Holding a flowing dot pauses the chart.** Pointing at a moving dot now stops every dot, not just that one, and fades and softens the dots, links, and nodes off its path, so the held dot and its path stand out while its card is read. Moving off resumes the flow where it stopped.
- **A middle column's name and count share one line** above the node, so a dense column no longer runs one node's count into the next node's name.

## 0.5.1

### Fixed

- **`/fathom:slack` and `/fathom:email` find the fathom CLI when given a view.** Both ran `fathom message` without saying where the plugin keeps the script, so converting a view stopped at "command not found"; they now run it from the plugin, as the other skills do.

## 0.5.0

### Breaking

- **A brief must name its `verbosity`.** A team's own brief without it is now refused like one missing any other front-matter field; add a `verbosity:` line to each, in words rather than a unit: how long or deep the view runs (`verbosity: one page`, `verbosity: one screen per section`). Every shipped brief already has one.

### Added

- **`/fathom:email` sends the last reply or a view as an email.** The subject is the bottom line, the body is judged against who receives it, and it lands on the clipboard as rich text a mail client renders, or plain text with each link spelled out (`--style plain`).
- **A view becomes a chat post or an email without being rewritten.** `fathom message <view> --record <dir>` turns a checked view into Markdown, refusing one that fails its check, with tables as one list item per row and charts left to their tables, and ends it with the record version, the audience, and a link to the full view where it was published. `/fathom:slack` and `/fathom:email` take a saved view as their source this way, through the same converters they use for the session's own text, so both refuse the same secrets and home-directory paths.
- **`fathom drift` says whether a published view was edited after it went out.** It compares the copy readers have (a file, or one passed with `--current`, such as an artifact read back) against what was published, ignoring markup differences between formats, prints each changed block, and names each number the edit adds that no fact holds, so it can be recorded and the view rendered again. `fathom publish --sent <file>` keeps the exact text of a chat post or email for that comparison.
- **An index of a record's views.** `fathom save` keeps `views/index.html` beside the saved views: a thumbnail of each view's latest render with its audience, the record version it was rendered at, its visibility, whether it is stale and why, and where it was published, linking every render and its PDF. `fathom index <record>` rebuilds it after facts move.
- **A saved view shows its sources.** Each saved copy carries a folded **Sources** list, left out of print, with each cited fact's row, certainty, when it was recorded, and its basis as of the view's version; pointing at a cited element shows the same.
- **`fathom views` names renders that disagree.** Two saved renders of one view from the same inputs that cite different facts are named with the facts only one of them cites.
- **An `estimated` certainty for projections.** A number worked forward from recorded facts under a stated assumption (`172 MRs × $0.39 = $67/month`), or an outcome expected but not yet seen, is now `estimated` rather than `inferred`, so a view's badge can say what it is and `fathom check` and `save` name estimated facts on their own line. Arithmetic with no assumption (a ratio of two measured rows) keeps the weakest certainty of its inputs. Existing records stay valid; correcting an `inferred` row to `estimated` is a new row, so views citing it report stale until rendered again.
- **A flowing dot says what it is.** In a `flow-dots` chart, pointing at a moving dot stops it, rings it, and names its row: series, the nodes on its path, status, and weight. The catch radius is wide enough to take a moving dot.
- **Rows that count but don't move.** Mark a `flow-dots` row `data-fd-still` and it keeps its weight in every ring, bar, and total, but sends no dots and its links fade, so the motion on the chart is only what is moving now.
- **Series in the host's own colors.** A `flow-dots` series cell can carry `data-fd-color` (any CSS color, `light-dark()` included), so a team palette its readers already know carries into the chart, past the five reference colors.
- **A flowing-dots chart, in place of a sankey.** `fathom scaffold --chart flow-dots` inlines a chart that draws things moving through the stages of a path as dots travelling between nodes, with a ring at each node splitting what passes through it by status, and a tab for each state of the work. Switching tabs keeps one layout: new nodes wear a halo, `›n` counts what moved to a better status, a bar shows this step over the one before, and the moves between them are listed. It draws only from the view's tables of cited rows, so `fathom check` covers every number on it, and readers without the script or on paper still get the tables. `/fathom:render` recommends it wherever a sankey would go, and `fathom views` reports a view stale when the chart template changes.
- **A box-and-whiskers chart for how long things took.** `fathom scaffold --chart box-whiskers` inlines a chart that draws each item on one shared clock: a box for the work that produced it, whiskers from its first activity to its end event, a cross at each failure, ticks for related events such as commits, the elapsed time at the end of each row, and a failure count beside it. It reads two tables of cited rows (the items, and optionally their events), so `fathom check` covers every time it draws, and the tables stay as the chart on paper. `/fathom:render` reaches for it in place of a Gantt chart or a table of durations.
- **`fathom check` warns when a view claims more than its facts say.** A cited sentence that states an absence ("nothing showed exploitation"), a limit ("only from the advisory"), a totality ("every host"), or a cause ("which is why") that none of its cited facts states gets a `WARN` line with its text, since every citation can resolve while the sentence around it still says something the record doesn't. The exit code is unchanged, but `fathom save` refuses while warnings remain unless given `--accept-warnings`. `/fathom:render` treats those words as facts that need their own row, and fills a section the brief requires but the record can't support with **Not recorded** instead of an inference. The `incident` kind now asks the record to capture, while the response is live, how the incident was detected, whether compromise was searched for and what the search found, and each takedown confirmed from the audit trail.

### Fixed

- **A map field refuses markup in its values**, as text and list fields already did.
- **A row without a visibility takes the one before it in the same addition**, not only from rows already recorded.
- **Reclassifying a cited fact no longer makes a view stale.** `fathom views` compares what each cited fact says, as the lede's staleness already did.
- **`fathom save` and `views --path` print absolute paths** wherever the record is, so the path opens from any terminal.
- **`fathom metrics` reports each hook on its own line**, `pre-compact` included.
- **`to-pdf.py` checks a stamped view passed as a URL**, `file://` or `https://`, where it used to print any URL unchecked.
- **`/fathom:slack` lists paste as Slack lists.** Every list marker (`-`, `+`, `*`) now comes out as `* `, which the composer turns into a real list, where a literal `•` only looked like one: it didn't indent, wrap, or continue when edited.
- **`flow-dots` dots paint on pages themed with `light-dark()`.** The chart read its colors as declared text, which a canvas can't paint when a host's tokens are `light-dark()` or `color-mix()`; it now resolves each the way the browser does, in the current scheme.

## 0.4.0

### Added

- **Every rendered page carries its own PDF.** `fathom scaffold` adds a block that embeds the view's PDF with a Download PDF button, `fathom save` points it at `v<N>.pdf` beside the saved view and prints that path, and `/fathom:render` prints the PDF there before a page on disk or an artifact goes out. Opened from disk, the browser's viewer shows the PDF; as a claude.ai artifact, whose frame blocks embedded PDFs and download links, the page draws it with pdf.js and saves it through the artifact's `downloads` capability. The block hides itself when the page is printed. The `/tack:end` recap is published this way instead of offering a PDF separately.

### Fixed

- **A one-pager's figures read with their labels.** Each number's label now sits right under it, at the same height as its neighbors', so a strip of figures no longer shows bare numbers. `/fathom:render` lays out pages meant to print by the same design rules and review as `/fathom:pdf`.

## 0.3.0

### Breaking

- **A record is now `record.jsonl`, one row per line, with the kind and title in its first row.** `fathom.yml` and `record.yml` are no longer read, and there is no converter: start a new record, or rewrite an old one's rows as JSON lines after a row 0 of `{"seq": 0, "record": {"kind": "<kind>", "title": "<title>"}}`.

### Added

- **`fathom scaffold` starts every view from stamps the check accepts.** It prints the view's HTML skeleton for a brief: the version, audience, visibility, and named style stamped in `<head>`, the style's stylesheet and script inlined, the lede cited first, and the version footer last. It refuses when the record has no lede or the lede is stale, so a render can't start from an outdated bottom line.
- **Saved views are easy to open.** `fathom save` prints the saved file's absolute path and the record's `views/` folder, `fathom views` ends with that folder, and `fathom views <record> --path <name>` prints the absolute path of a view's latest render, which `/fathom:pdf` now prints from instead of guessing `v<N>.html`. `/fathom:render` leads its report with the folder when it saves several views.
- **One guide for who may read a fact.** `guides/visibility.md` holds the judgment `/fathom:render` and `/fathom:slack` both make before something reaches new readers: the levels, what to keep, withhold, or ask about, and recording each answer with `fathom classify`.
- **A `session` kind keeps a record per tack.** When tack binds a session to a tack, fathom starts `<route>/<tack>` and asks Claude to record only where the work stands (the goal, outcomes, decisions, open actions), never the path. `/goal` updates the record's goal. On `/tack:end`, before the retrospective, it revises the lede and renders the `recap` brief as a polished page, published as an artifact, with a PDF and a link from the retro on offer. tack needs no change: fathom watches for it.
- **`fathom metrics` says what fathom costs**: CLI time from a log every run writes, and, from a session's transcript, the output spent writing fathom calls, the context their results added and how often it was re-read, and each hook's runs and duration.
- **`/fathom:compact` prunes a record, with your say-so.** It finds facts that are wrong, duplicated, or no longer relevant, groups them by theme, and asks about each theme with what it would cost: the saved views that cite those facts, the briefs that need them, and whether the lede rests on them. Only what you confirm is retracted, and only by appending rows, so every earlier version and every view stamped with one is unchanged. When Claude Code compacts the conversation, fathom asks the summary to carry the reasoning behind each record this session wrote, then starts the pass on exactly those records.
- **Facts can say how they bear on each other.** A fact names what it `supersedes`, `contradicts`, or `corroborates`. `show` prints both directions, a lede resting on a superseded or contradicted fact goes stale, `fathom check` names any cited fact in either state, and `fathom compact` offers each superseded group as one theme. An open contradiction now stays in the record instead of living only in the conversation.
- **A retraction says why**: `reason: wrong | duplicate | irrelevant`, so superseded history isn't later read as a fact found false.
- **`fathom show --cited`** lists the saved views citing each fact: what retracting it would make stale.
- **A record can be named `<route>/<tack>`**, as tack names a unit of work, and lives at `.fathom/<route>/<tack>/`.
- **`fathom touched`** lists the records a Claude session wrote, from a ledger fathom keeps outside the records.
- **A record keeps its own bottom line, the lede.** One `lede` fact states where the work stands, resting on named facts, and `/fathom:record` revises it out loud whenever new facts move it ("lede: X → Y, because Z"). `fathom show` leads with it and marks it stale when a fact it rests on changes; `fathom add` refuses a lede that isn't inferred, rests on a fact the record doesn't hold, or states a number those facts don't. Every view opens with the lede reframed for its reader, so a one-page status and a long analysis start from the same conclusion.
- **A `code` field type holds verbatim source**: a diff, a config file, a command's output. Unlike `text`, it may contain `<`, so an XML or HTML diff can be recorded exactly; views escape it.
- **Views are kept apart from the facts, with the inputs they came from.** `fathom save` checks a view and keeps it in the record's `views/<name>/v<N>.html`, logging the record version, the brief and style it was rendered with, and the visibility. A re-render at the same version sits beside the earlier one instead of replacing it. `/fathom:render` saves every view it writes.
- **`fathom views` says which documents are stale and why**: the cited facts that changed since each view's version, and whether its brief or style changed since.
- **`fathom publish` logs where a view went**, so a hand-edited copy can later be compared with what readers got.
- **`fathom retitle` changes a record's title as a new version**, so a view rendered earlier keeps the title it had.

### Changed

- **`/fathom:pdf` designs a one-pager instead of only fitting it.** It plans the layout around the shape the content already has (a chain as linked cards, a before and after as two columns, counts as a proportion bar) with the `frontend-design` skill, then reviews the preview for lopsided columns, labels or code lines that wrap, empty regions, and weak hierarchy, rendering again until the page reads well. fathom now depends on the `frontend-design` plugin from `claude-plugins-official`, which installs with it.
- **A view names its record version once, in a small footer at the end.** Rendered views and their PDFs keep the version out of the title, headings, and the header's metadata grid; it appears only in the "Rendered from" line at the foot of the last page.

### Fixed

- **Concurrent writes to one record no longer share a version.** `add`, `classify`, and `retitle` hold a lock on the record while they read its version and append, so two sessions, a hook, and a background agent can write to one record at once.
- **`fathom save` no longer loses a render.** A brief with invalid front matter made `save` copy the view and then stop with a traceback before logging it, and every later save reported the copy as "already saved", so `views` and `publish` never saw the render. `save` now settles everything it logs before writing anything, and logs a render an earlier save left unlogged. An invalid brief is reported in one line with its file, line, and column, and `fathom kind` lists every broken brief.
- **`/fathom:pdf` prints a multi-file artifact with its uploaded images and fonts.** They were left behind, so the PDF printed with them broken.
- **`/fathom:pdf` prints the view `fathom save` just wrote.** A re-save at the same record version lands beside the original as `v<N>-2.html`, and printing `v<N>.html` printed the earlier layout.

## 0.2.0

### Added

- **A `release` kind for announcing what a release shipped.** Its records hold each tool (new, released, or archived, with the job it helps with), each change a user would notice with whether it breaks, and the plans after the release on a rough timeline. Its `announcement` brief opens with what kind of release it is and what an existing user must do before upgrading, then cards for new tools, the major releases with breaking changes first, and the plans as a timeline. `sources.md` covers where release evidence comes from, including why a version is checked against its tag rather than a checkout.
- **A Markdown page can be the checked view.** On a site that renders inline HTML, such as docsify, `/fathom:render` writes the page itself with its stamps as `<meta>` tags and each fact in an element carrying `data-fact`, and `fathom check` reads the `.md` as written, so the file readers get is the one that passed.
- **`/fathom:proof` rules a claim true or false, with the evidence.** Ask "are you sure?" of the last reply, or name a claim, and it shows what the ruling rests on and how well each source is known. It weighs evidence by the same method `/fathom:render` vets a view's facts with, and when the session keeps a record, the ruling goes into it. It moves here from a private skill library.
- **`/fathom:wtf` rewrites the last reply so you can read it.** Name what was wrong (`wat` unintelligible, `wall` too long, `eli` too advanced, `ste` for Simplified Technical English) or let it diagnose, and add a percentage to cut the length. `eli` and `ste` are also framings a brief can name, so a rewrite and a view mean the same thing by "explain it plainly". It moves here from a private skill library.
- **A `how-to` brief and style for a procedure the reader follows**, such as an upgrade, a recovery, or a setup, one action per step, laid out the way popular how-to sites do.
- **`/fathom:slack` shares what the session said in Slack.** By default it rewrites the last reply for a channel reader. Ask for `transcript` to share the exchange itself: each prompt becomes a quote, tables become code blocks, and text the source cut off is marked rather than guessed. Before copying, it judges the post against who can read the channel, the way a view is judged: it withholds anything whose source had narrower readers, and any path on your machine, and never carries a secret. It moves here from a private skill library.

### Changed

- **A record named by a bare name lives in `.fathom/` at the repo root and stays out of commits.** `fathom init checkout-outage` makes `.fathom/checkout-outage/`, and `.fathom/` is git-ignored, so a record reaches a commit only when someone adds it on purpose. A record started elsewhere under a bare name is now reached by its path, such as `./checkout-outage`.

- **`/fathom:pdf` suggests one argument as you type, `[what to print]`.** The paper, page, and style options still work in your own words.
- **`/fathom:render` vets the facts before it writes the view.** A passing `fathom check` only shows the view says what the record says, so the render now checks the record too: that each fact's source is firsthand and was actually read, that a count or summary is marked `inferred` rather than `observed`, and that no two facts in the view contradict each other. Anything the bottom line, a breaking change, or a reader's next step rests on is confirmed against its primary source first. What the vetting corrects lands in the record, and the report says how many facts were confirmed and how many stay secondhand.
- **`fathom check` says how the cited facts are known**: a second line counts them as measured, observed, and inferred, and names the inferred ones.

### Fixed

- **A kind whose enum lists a bare `yes` or `no` is refused with the field named.** YAML reads those as booleans, so no row could match, and the error for the first row crashed instead of saying why. Quote the values.

## 0.1.0

### Added

- **`/fathom:record` keeps the facts of a piece of work in one versioned record.** Drop in evidence (a log export, a chat transcript, an audit trail) and it records each new fact with how it is known and what it rests on. A changed fact gets a new row and the old one stays, and evidence that contradicts a recorded fact is named before it is recorded.
- **`/fathom:render` writes a document for one reader from the record.** Each reader's brief sets the bottom line, the tone, the depth, and what to leave out. Every fact in the view cites the record, the view is stamped with the record version it came from, and `fathom check` fails any number the cited facts don't hold.
- **`/fathom:pdf` prints a view for readers outside Claude**, on one US Letter page by default. It refuses a view that fails `fathom check`.
- **Two kinds of work ship with fathom:** `base`, which fits any work, and `incident`, which adds causes, impact, and a blameless postmortem. A team adds or extends a kind from its own directory through `FATHOM_KINDS`.
- **The `fathom` CLI** starts a record, adds rows, reads the record as of any version, and checks a rendered view. It runs with uv and needs no install.
- **Docs at [chris-peterson.github.io/fathom](https://chris-peterson.github.io/fathom/).**
