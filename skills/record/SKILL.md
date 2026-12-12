---
name: record
description: This skill should be used when the user is gathering the facts of a piece of work (an incident, an investigation, a migration, a test campaign) and wants them kept in one place every document can be rendered from, such as "/fathom:record", "start a record for this incident", "add this to the record", "here's the audit log export", "what does this change in the timeline", "keep track of what we know", or when the user pastes a blob of evidence (a log export, a chat transcript, an API dump) into a session that already has a fathom record. Extracts what's new, records each fact with its certainty and basis, and surfaces contradictions instead of silently revising.
argument-hint: "[<record name or dir>] [--kind <kind>] | <evidence to add>"
---

# Record

Keep the facts of a piece of work in one versioned record while the work
happens, before anyone knows which documents will be needed. Every document
later renders from this record (`/fathom:render`), so a fact that never reaches
the record never reaches a reader. The idea and its principles are in the
plugin's `docs/principles.md`.

Run the CLI as `${CLAUDE_PLUGIN_ROOT}/scripts/fathom`, written `fathom` below;
`fathom --help` documents every subcommand and exit code.

## 1. Find or start the record

A record is a directory holding `record.jsonl` (its rows, the first naming its
kind and title) and `views/` (what was rendered from it). Look for one the
session already uses
(`ls .fathom/` at the repo root). Otherwise start one under a short kebab-case
name for the work, without asking where it should live:

```bash
fathom init <name> --kind <kind> --title "<title>"
```

A bare name puts the record in `.fathom/<name>/` at the root of the repo the
session is in, and every other subcommand finds it by the same name. `init`
makes git ignore `.fathom/`, so the record never lands in a commit by accident.
Pass a path instead only when the user names a place, such as a folder the team
already shares. To commit a record the team should keep, the user adds it on
purpose (`git add -f .fathom/<name>`). The record is the durable artifact; views
are disposable.

Pick the kind from the work: `fathom kind --name <kind>` shows a kind's fact
types, briefs, and sources. `base` fits any work; `incident` extends it for
outages. A team's own kinds come first through `FATHOM_KINDS` (see
`docs/extending.md`). Read the kind's `sources.md` files, which `fathom kind`
lists, before gathering evidence.

## 2. Incorporate, don't restate

The value of a record kept through a session is that the user can drop in a raw
blob (a transcript, an API dump, an audit-log export, a hallway summary) and ask
a narrow question without re-establishing context. For each blob:

1. **Extract what's new.** Read `fathom show <dir>` first, and compare.
2. **Record it.** One row per fact (step 3), written in one `fathom add` call.
3. **Answer the narrow question** with the new facts in place.

Don't ask the user where a fact fits; work it out from the record. Don't
re-summarize what the record already holds; report what changed, what is now
more precise, and what is newly evidenced.

**When new data contradicts a recorded fact, say so before recording it.** An
identifier that doesn't match a recorded wildcard, an audit timestamp an hour
off a recorded event: name the fact key, both values, and both sources. When the
new evidence settles it, record the correction as a new row of the same key
with a basis that explains it; the record keeps both rows, and the user learns
which views it changes. When it doesn't settle it, record the new fact under
its own key with `relates: {contradicts: [<key>]}`, so the open contradiction
outlives the conversation. A silent revision corrupts the record the user
relies on.

## 3. Write rows

`fathom add <dir>` reads YAML (or JSON) rows from stdin, validates all of them
against the kind's schema, and appends them all or none. Each row:

```yaml
- key: <kebab-case name for the fact, stable across corrections>
  type: <a fact type from the kind's schema>
  certainty: <measured | observed | estimated | inferred>
  basis: <the record or reasoning the fact rests on>
  fields: {<field>: <value>, ...}
```

| Certainty | Means | Basis names |
| --- | --- | --- |
| `measured` | A reproduction or a direct measurement | the measurement and how it was taken |
| `observed` | Records from the work itself | the record: the audit event, the log line, the job |
| `estimated` | A projection: arithmetic on recorded facts under a stated assumption, or an expected outcome | the input facts by key and the assumption; what measurement would replace it |
| `inferred` | Timing or a pattern | the reasoning; put what would confirm it in the claim's `confirm-by` |

Arithmetic on recorded rows with no assumption (a ratio, a sum) keeps the
weakest certainty of its inputs, with the formula in `basis`. Once an
assumption enters, it is `estimated`.

Certainty says how the fact is known, not how plausible it is. Where evidence
comes from, and the order to trust it in, is in
`${CLAUDE_PLUGIN_ROOT}/guides/verification.md`.

Rules the schema enforces, so a refusal explains itself: keys are kebab-case and
keep their type; timestamps carry a UTC offset; text fields hold Markdown inline
at most (code, bold, links), never HTML, since presentation belongs to views.

Rules the schema can't enforce:

- **Record numbers a view will state.** A duration, a percentage, a count, a
  difference between two timestamps: if a reader will see it, it's a `measure`
  row. A view can't compute it, and `fathom check` fails a number no cited row
  holds.
- **Keep precise identifiers precise.** Once a version, tag, or ID is pinned,
  record it exactly; don't generalize it back to a wildcard.
- **Record names under every alias.** An `entity` row's `ids` map holds each
  name sources use for the thing (instance ID, host name, IP, log host). This is
  the identifier map every timeline needs.
- **Name secrets, never their values.** A token, password, or key in the
  evidence is recorded as the name it has in its secret store. A record is read
  by every render, so a value written here can reach any view.
- **Leave visibility to the render.** A row may carry `visibility: <public |
  internal | private>` when the source states it (a document marked
  confidential, an export only admins can pull). Otherwise record the fact
  without one; `/fathom:render` judges it and asks the user when unsure.
- **Relate facts only when it changes what a reader should believe.** A row may
  carry `relates`, written on the newer fact: `supersedes` (a decision or
  design that replaces an older one), `contradicts` (evidence the record can't
  yet settle), `corroborates` (an independent source agreeing). Each names
  current keys. `show` prints both directions; the lede goes stale when a fact
  it rests on is superseded or contradicted; `/fathom:compact` offers
  superseded facts as one theme. Don't link facts that are merely about the
  same thing.
- **Retract rather than delete.** A fact found false gets a row with
  `retracted: true` and a basis saying why. Views as of later versions drop it;
  views as of earlier ones still render it, stamped with their version.

## 4. Keep the lede current

The lede is the record's bottom line up front: one statement of where the work
stands, which every view opens with, reframed for its reader. Judge it here,
while the session still knows how much each new fact matters, not at render
time, when the last thing discussed crowds out the rest.

After each `fathom add`, ask whether the batch moves the bottom line: a new
cause, a scope that grew or shrank, a fix that landed, a fact the lede rests on
corrected or retracted. When it does, add a new row of the key `lede`:

```yaml
- key: lede
  type: lede
  certainty: inferred
  basis: <what moved it: the facts that changed and why they change the conclusion>
  fields:
    statement: <one sentence: where the work stands, in plain words>
    rests-on: [<the keys of the facts the statement depends on>]
```

`add` refuses a lede that isn't `inferred`, names a key the record doesn't
hold, or states a number none of its `rests-on` facts holds; record the number
as a fact first. Say where the work stands, not what any one reader should do
about it: a brief turns the lede into its reader's bottom line.

**Revise it out loud.** Report every change as `lede: <old> → <new>, because
<why>`, the way a contradiction is surfaced. The lede never changes silently.
Start one as soon as the facts support a conclusion; `fathom show` leads with
the lede, or says the record has none yet, and marks it stale when a fact it
rests on has changed since.

## 5. Climb the fidelity ladder

Evidence arrives at different precisions. For each precise-sounding fact ("at
18:13:36 the job pruned 42 records"), ask what the actual source is, and reach
for the next rung when the fact outpaces its evidence. The ladder, the
practices that make a timeline hold up, and the boundary on touching production
systems are in **`references/evidence.md`**. Read it before gathering evidence
for a timeline.

**Record the facts a later document will need while they still exist.** A
render can't state what the record never held, and some facts are gone once the
response ends. For an incident, capture as it happens, from a source rather than
chat alone where one exists:

- **How it was detected**, including which monitors fired and which stayed
  quiet.
- **Whether compromise was looked for**: the search, its window, and its
  result. "Nothing found" is a fact only with that search as its basis.
- **Each takedown, confirmed** from the audit trail or inventory, beside the
  chat report of it.

The kind's `sources.md` names where each comes from. When one can't be
captured, record that as a `gap`, so the view says "Not recorded" rather than
guessing.

## 6. Report

After each `fathom add`, report the version it reached (`v<N>`), the keys added
or corrected, any contradiction surfaced, whether the lede moved (old → new,
and why), and any `inferred` fact on the causal chain with what would confirm
it. Offer `/fathom:render` when a reader is
waiting on a document.

## Additional resources

- **`references/evidence.md`**: the fidelity ladder, timeline practices, and
  the production-systems boundary.
- **`${CLAUDE_PLUGIN_ROOT}/docs/extending.md`**: adding a kind, or extending one
  with a team's own sources and briefs.
