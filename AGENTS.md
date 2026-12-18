# fathom

A Claude Code plugin that keeps the facts of a piece of work in one versioned
record and renders each audience's document from it. The idea and its
principles are in `docs/principles.md`.

`SPEC.md` is the requirement source of record. A change to behavior updates the
requirement in the same commit.

## Layout

```text
SPEC.md              requirements (EARS), the source of record for behavior
docs/principles.md   why documents are views, and the patterns this follows
docs/extending.md    how a team adds or extends a kind
scripts/fathom       the CLI: record, kinds, briefs, the view check, messages, and drift
scripts/exposure.py  what no message may carry (secrets, home paths), shared by the message converters
skills/              fathom:record, fathom:render, fathom:pdf, fathom:compact, fathom:proof, fathom:wtf, fathom:slack, fathom:email
hooks/               compaction (carry a record's reasoning through it, then compact), and the tack subscriber
guides/              long-form methods the skills name by path (verification, visibility)
skills/render/styles/ named view styles, one stylesheet each (how-to)
skills/render/charts/ chart templates a view inlines, each a stylesheet, script, and guide (flow-dots, box-whiskers, signal-trace), and redline, the ring a view uses to point at what matters
kinds/base/framing/  writing styles (eli, ste): a brief's framing and a /fathom:wtf mode
kinds/               the kinds fathom ships: base, session (one record per tack), and incident and release as examples
```

## Running it

Every script is a self-contained [uv](https://docs.astral.sh/uv/) script: its
dependencies sit in the `# /// script` header, so they run directly with no
install step. `skills/pdf/scripts/to-pdf.py` also needs Google Chrome installed,
since it prints through Playwright's `chrome` channel, and
`skills/slack/scripts/to-slack.py` and `skills/email/scripts/to-email.py` copy
with `pbcopy` (`--no-copy` only prints; rich email goes through macOS
`textutil`).

```bash
scripts/fathom --help                    # every subcommand and exit code
scripts/fathom kind --name <kind>        # what a kind resolves to, inheritance included
scripts/fathom brief --kind <kind> <brief>
```

Verify a change by exercising the CLI against a scratch record outside the repo:
`init`, pipe rows to `add`, then `show`, and `check` a hand-written view. The
`check` exit codes (0 pass, 3 failures) are what the skills route on.

## How the pieces fit

- **Record.** A directory with `record.jsonl`, an append-only file of rows, one
  JSON object per line; row 0 holds the kind and title, and a retitle adds a
  row like it. A row's `seq` is the record's version; reading
  as of version N takes each key's latest row with `seq <= N` and drops
  retractions. `add` validates every row against the kind's fact types and
  writes all of them or none. A bare kebab-case name in place of a directory
  resolves to `.fathom/<name>/` at the repo root, which `init` makes git ignore.
- **Lede.** The record's bottom line is a fact of type `lede` under the key
  `lede`, revised by `fathom:record` as facts arrive. `add` holds it to being
  inferred, resting on current facts, and stating only their numbers; `show`
  leads with it and marks it stale when a fact it rests on changes in content
  (a `classify` row doesn't count), or when one is superseded or contradicted.
  Each view opens with it, cited.
- **Export.** `fathom export` writes a record as KDL v2 (every row, or
  `--current` facts), lossless against `record.jsonl`, which stays the live
  format; `docs/export.md` is the document's reference.
- **Relations and compaction.** A row's `relates` names the current facts it
  supersedes, contradicts, or corroborates. Compaction only appends
  retractions (with a `reason`), and only what the user confirms; the hooks
  find a session's records through the ledger every write notes
  (`fathom touched`).
- **tack.** `hooks/tack.sh` watches tack without tack knowing: a `tack session
  <route> <sid> --tack <tack>` command starts the `session` record
  `<route>/<tack>`, `/goal` updates its goal, and `/tack:end` (typed or invoked)
  asks for the recap before the retro. It must stay silent and fast on every
  other prompt and Bash call; `fathom metrics --transcript` shows its cost.
- **Kinds.** Resolution through `FATHOM_KINDS`, `extends`, and brief stacking is
  in `docs/extending.md`. `fathom brief` prints the resolved stack plus every
  framing rule it names, and that output is what `fathom:render` follows.
- **Views.** `fathom:render` starts from `fathom scaffold`, which prints a
  skeleton with the lede cited and the footer, and writes HTML stamped with
  `<meta name="fathom-version">`, `<meta name="fathom-audience">`, and
  `<meta name="fathom-visibility">`, wrapping each fact in `data-fact="<key>"`
  and non-fact numbers in `data-literal`. A chart template (`scaffold
  --chart`) draws only from the view's tables of cited rows, so the check
  covers what it draws. `fathom check` parses that HTML and fails any visible
  number whose digits none of its cited rows hold as of the
  stamped version, and any cited row whose `visibility` is narrower than the
  view's. `fathom save` checks a view, copies it to the record's
  `views/<name>/v<N>.html`, points the scaffold's PDF block at `v<N>.pdf`
  beside it (which the render prints, so every page and artifact embeds its
  PDF with a download button), and logs its inputs (brief, style, and chart
  digests included) to `views/renders.jsonl`, adds a folded Sources list of
  each cited row, and rebuilds `views/index.html` (`fathom index` rebuilds it
  alone); `publish` logs where it went, and
  `views` reports what has moved since each render (`views --path <name>`
  prints the latest render's absolute path). `to-pdf.py` refuses a
  stamped view unless given `--record`, and runs the check before printing.
- **Messages and drift.** `fathom message` turns a checked view into Markdown
  for `to-slack.py` or `to-email.py`, refusing one that fails its check and
  ending it with the version, audience, and link; each converter takes the
  session's text the same way. `publish --sent` keeps the exact text a message
  carried, and `fathom drift` compares the published copy (a local file, or one
  passed with `--current`) against it, exit 4 when it was edited, naming numbers
  the record doesn't hold.
- **Plugin root.** Skills call the CLI as `${CLAUDE_PLUGIN_ROOT}/scripts/fathom`;
  run from a checkout, the script falls back to its own parent directory to find
  `kinds/`.

Requirements in `SPEC.md` carry stable IDs (`RECORD-04`, `CHECK-02`), each a
linkable heading. The `README.md` Status section tracks which requirement groups
are not built yet.

## Conventions

- This is a public repo: no internal hosts, private paths, or company names in
  committed files. Examples from real work are described without them.
- The suite's conventions apply: `plugin.yml` becomes the source of record for
  metadata once the plugin ships, and every command is namespaced
  `fathom:<skill>`.
