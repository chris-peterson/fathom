---
name: email
description: This skill should be used when the user wants something sent as an email, such as "/fathom:email", "email this to the team", "turn the status view into an email", "draft an email from this", "send the recap to leadership", or "write this up as a plain-text email for the list". Writes the last reply, or a checked fathom view, as an email for its readers, takes the subject from the bottom line, withholds what the recipients may not see, and copies the body to the clipboard as rich or plain text.
argument-hint: "[what to send, and to whom]"
background: false
---

# Email

An email is a view in the message format: pasted into a composer rather than
opened, read by people who have none of the session's context. Like
`/fathom:slack`, the result lands on the clipboard, and it passes the same
visibility judgment `/fathom:render` makes before a view reaches new readers.
Its subject is its bottom line: a reader who reads only the inbox row should
know where things stand.

For a fathom view, run the CLI as `${CLAUDE_PLUGIN_ROOT}/scripts/fathom`,
written `fathom` below.

## 1. Pick the source

| The user asked for | Source |
| --- | --- |
| nothing in particular ("email this", a bare `/fathom:email`) | The previous reply |
| something named in the conversation ("the plan", "the test results") | That. When it isn't in the conversation, say so and stop |
| a fathom view ("email the status view", "send the recap") | The view's latest saved render: `fathom views <record> --path <name>` |
| pasted text | The paste |

**A view is converted, not rewritten.** Its facts were vetted and checked
against the record, so the email carries each fact as the view states it and no
fact it doesn't. `fathom message` refuses a view that fails its check, so fix
or render the view again (`/fathom:render`) rather than sending around it. When
the email needs a different reader than the view's brief, render a view for
that reader first.

Take the facts from what was already said or done; don't investigate anew. The
email goes out under the user's name and carries their accountability.

## 2. Judge who may read each item

Set the email's visibility from its recipients:

| Recipients | Visibility |
| --- | --- |
| Not named, or a list the whole organization is on | `internal` |
| Named people on the work, or a team list | `private` |
| Anyone outside the organization | `public` |

For a view, compare that with the view's stamped visibility (`ACCESS-08`): when
the recipients are wider, stop and ask whether to render again at the wider
visibility or send to fewer people. For any other source, judge every item the
way `${CLAUDE_PLUGIN_ROOT}/guides/visibility.md` describes, asking once for
every unsure item together, and record each answer with `fathom classify` when
the item is one of a record's facts.

## 3. Write the draft

**From a view**, let the CLI write it. It prints the view's text as Markdown
(tables as one list item per row, charts left to their tables) and ends with
the record version, the audience, and a link to the full view where its render
was published at a URL (`--link <url>` names one):

```bash
fathom message <view.html> --record <dir> [--link <url>] > <draft.md>
fathom message <view.html> --record <dir> --subject
```

The second prints the view's bottom line, the subject. Shorten it only by
cutting words, never by changing what it says.

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 | The Markdown, or the subject | Step 4 |
| 3 | The view fails its check; the failures are printed. Nothing was converted | Render the view again from the record; never send around the check |
| 1 | No record, or the view cites no `lede` for a subject | Report it |

**From anything else**, write the draft in ordinary Markdown in the scratchpad:

- **The subject is the bottom line**, under about 70 characters: the outcome or
  the ask, not the topic ("Checkout restored; rollback held overnight", not
  "Checkout incident update").
- **The first paragraph repeats it with what the reader should do**, if
  anything, and by when.
- **Then the detail**, short paragraphs and lists, each link written as
  `[text](url)`. Replace terminal references (`file.py:42`, scratchpad files)
  with forge links, or drop them.
- **End with where to find more**: the full view, the issue, the thread.

The arguments shape it the way `/fathom:slack` step 2 describes (`summarize`,
`audience: <who>`, `unvetted`).

## 4. Convert and copy

```bash
uv run --script ${CLAUDE_PLUGIN_ROOT}/skills/email/scripts/to-email.py --subject "<subject>" [--style plain] < <draft.md>
```

`--style rich` (the default) copies the body as rich text a mail client renders;
`--style plain` copies plain text with every link spelled out, for a list or
client that strips formatting, or when the user asks for it.

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 | Copied; stdout is the subject and the body as text | Step 5 |
| 2 | stderr names lines that can't go: a value shaped like a secret, a path under a home directory. Nothing was copied | Rewrite those lines (step 2) and rerun |
| 1 | `pbcopy` or `textutil` is missing or failed | Report it; rerun with `--style plain`, or with `--no-copy` when the session runs where the user's clipboard isn't, and say the clipboard wasn't set |

The script's checks are a floor; step 2 is still the judgment.

## 5. Report and log

Show the subject on its own line, then the body in a raw fenced block, and one
line: that the body is on the clipboard (rich or plain), or that it isn't and
why, and each item withheld.

For a view, once the user says it was sent, log it with the exact text, so
drift is measured against what the recipients got:

```bash
fathom publish <view name> --record <dir> --to "email: <list or recipients>" --sent <draft.md>
```
