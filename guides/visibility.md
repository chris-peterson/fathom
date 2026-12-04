# Judging who may read a fact

fathom sends one record's facts to many readers, so every output is a chance to
send a fact to readers its source never had. This guide is the one judgment the
places that write for readers share:

- `/fathom:render` judges every fact a view will state.
- `/fathom:slack` judges every item a post will carry.

The rule underneath is "no write-down" (`docs/principles.md`, principle 13):
something may only go where its source's readers could already see it.
Recording stays fast by leaving most facts unclassified, so the scrutiny happens
here, once per output, against where that output goes.

## The levels

A fact, a view, and a post each carry one of three levels, the ones a GitLab
project uses, widest first:

| Level | Who can read it | Typical destination |
| --- | --- | --- |
| `public` | Anyone | A public page, a channel shared with another organization, a public community |
| `internal` | Anyone in the organization | A channel the whole organization can join, an internal wiki |
| `private` | The people on the work | The team's own space, a private channel, a group DM, a DM |

An output's level is set by where it goes, not by what it holds: a view takes
its brief's `visibility` unless the user says where it is published, and a post
takes its channel's.

## Judge each item

For each fact or item the output would carry (a value, a name, a host, a path, a
figure, a quoted line):

| The item | Do |
| --- | --- |
| A secret value (a token, a password, a key) | Never. Name the secret instead |
| A path on this machine, a scratchpad file | Withhold it, or link the forge file in its place. No reader can open it, and a home directory names its user |
| A fact carrying a visibility at or wider than the output's | Keep it |
| A fact carrying a narrower visibility | Leave it out |
| From a source narrower than the output (a private repo, a DM, a ticket only the team sees) | Leave it out |
| Unclassified, and its basis and fields are plainly fine for these readers | Keep it |
| Unsure: a customer, a person, an internal host or account, a cost, a security detail, evidence from a source the readers can't open | Ask |

## Ask once, then record the answer

Ask once, for every unsure item together, with `AskUserQuestion`: name each
item by key (when it is a fact) with the value the output would show and where
it came from, and offer the levels. When the item is a fact in a fathom record,
record each answer before writing, so no later render or post asks again:

```bash
fathom classify <dir> <visibility> <key>...
```

`classify` adds a row per key carrying the visibility, so a view renders from
the new version. A later correction of the fact keeps its visibility.

## When the point rests on a withheld item

When the bottom line, or the point of a post, rests on an item narrower than
the output, say so and let the user choose: leave it out, or narrow the output
(and so where it can go). Report every item left out, so the user knows what
the readers won't see.
