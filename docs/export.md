# Exporting a record

A record lives in `record.jsonl`: one JSON row per line, appended as facts
arrive. That suits a record being kept while the work happens. To hand the
record to someone else, or ship it with a bundle or a printed view, export it
as [KDL](https://kdl.dev) instead. KDL is a document language that reads as
easily as YAML, and keeps every value's type.

```bash
fathom export checkout-outage                  # every row, as KDL, to stdout
fathom export checkout-outage --current        # only the facts current now
fathom export checkout-outage --as-of 12       # every row up to version 12
fathom export checkout-outage -o outage.kdl    # write a file, print its path
```

The export is a copy. `record.jsonl` stays the record, and a fact added later
reaches the export only when you export again. Every row in the export reads
back exactly as the record holds it, so nothing is lost on the way out.

## Two shapes

| Shape | Asked for with | Holds | Use it when |
| --- | --- | --- | --- |
| History | the default | Every row in version order: each correction, retraction, and retitle | The reader should see how the understanding changed, or you need the record back |
| Current | `--current` | One node per fact current as of the version, with retractions and replaced rows left out | The reader needs what is true now, such as a bundle beside a status view |

## An example

A record of kind `incident`, exported with every row:

```kdl
/- kdl-version 2
// Checkout outage: a fathom record of kind incident, as of v5, every row, in seq order. Reading as of version N takes each key's latest row with seq <= N, dropping retractions.
record seq=0 kind="incident" title="Checkout outage" recorded="2026-03-02T17:04:00+00:00"
fact seq=1 key="api" type="entity" certainty="observed" visibility="internal" recorded="2026-03-02T17:06:12+00:00" {
    basis "Service catalog entry for the checkout API"
    fields {
        name "checkout-api"
        role "takes payment for every order"
        ids {
            "instance" "i-0abc123"
            "host name" "checkout-api-7"
        }
    }
}
fact seq=2 key="error-rate" type="measure" certainty="measured" recorded="2026-03-02T17:20:41+00:00" {
    basis "Load balancer 5xx count over requests, 17:00-17:15 UTC"
    fields {
        subject "checkout requests that failed"
        value 12.5
        unit "%"
        over "17:00-17:15 UTC"
    }
}
fact seq=3 key="cause" type="claim" certainty="inferred" recorded="2026-03-02T17:31:05+00:00" {
    basis "The failures began a minute after the 16:58 deploy"
    fields {
        statement "The 16:58 deploy broke payment calls"
        confirm-by "roll back and watch the error rate"
    }
}
fact seq=4 key="lede" type="lede" certainty="inferred" recorded="2026-03-02T17:32:10+00:00" {
    basis "First conclusion the facts support"
    fields {
        statement "12.5% of checkouts are failing, likely since the 16:58 deploy"
        (list)rests-on "error-rate" "cause"
    }
}
record seq=5 title="Checkout outage, 2 March" recorded="2026-03-02T18:00:00+00:00"
```

The same record with `--current`. Row 0 and the retitle merge into one
`record` node, which says which version the facts are current as of:

```kdl
/- kdl-version 2
// Checkout outage, 2 March: a fathom record of kind incident, as of v5, its current facts.
record kind="incident" title="Checkout outage, 2 March" version=5
fact seq=1 key="api" type="entity" certainty="observed" visibility="internal" recorded="2026-03-02T17:06:12+00:00" {
    ...
}
```

## Schema

The document is a list of top-level `record` and `fact` nodes. The first line,
`/- kdl-version 2`, marks the KDL version. The `/-` comments the node out, so it
is a marker, not data. The comment line after it names the record, its kind,
the version, and which shape the export is.

### `record`

| Shape | Properties | Meaning |
| --- | --- | --- |
| History | `seq` (integer), `kind` (string), `title` (string), `recorded` (timestamp) | Row 0: the record's kind and title. `seq` is always `0` |
| History | `seq`, `title`, `recorded` | A retitle: the record's title from this version on |
| Current | `kind`, `title`, `version` (integer) | The kind and title as of `version`, the version the facts are current as of |

### `fact`

One node per row of a fact.

| Property | Type | Always | Meaning |
| --- | --- | --- | --- |
| `seq` | integer | yes | The row's version. Rows run in `seq` order |
| `key` | string | yes | The fact's stable kebab-case name. A later row of the same key replaces it |
| `type` | string | yes | A fact type from the record's kind: `event`, `measure`, `claim`, `entity`, `decision`, `action`, `gap`, `source`, `lede`, or a team's own (`fathom kind --name <kind>` lists them) |
| `certainty` | string | yes | How the fact is known: `measured`, `observed`, `estimated`, or `inferred` |
| `visibility` | string | no | Who may read it: `public`, `internal`, or `private`. A row without one keeps its key's earlier visibility |
| `retracted` | boolean | no | `#true` when this row retracts the fact; reading past it drops the key |
| `recorded` | string | yes | When the row was written, as an ISO 8601 timestamp with its UTC offset |

| Child | Holds | Always |
| --- | --- | --- |
| `basis` | The record or reasoning the fact rests on, as one string | yes |
| `reason` | Why a retraction was made, as one string | on a retraction |
| `fields` | The fact's fields, one child each, as its type defines them | yes |
| `relates` | The newer fact's links to current ones: `supersedes`, `contradicts`, `corroborates`, each a `(list)` of keys | no |

### Values

Inside `fields` and `relates`, each JSON value becomes one node, named for its
field:

| In `record.jsonl` | In the export | Example |
| --- | --- | --- |
| A string | The node's one argument, always quoted | `statement "The deploy broke payments"` |
| A number | Its one argument, unquoted | `value 12.5` |
| `true`, `false`, `null` | `#true`, `#false`, `#null` | `still #true` |
| A list of plain values | `(list)` before the node's name, its items as arguments | `(list)rests-on "error-rate" "cause"` |
| A list holding maps or lists | `(list)` before the node's name, one child named `"-"` per item | `(list)steps { "-" { name "drain" }; "-" { name "restart" } }` |
| A map | One child per key | `ids { "host name" "checkout-api-7" }` |

The `(list)` annotation makes a list of one item read back as a list, not a
plain value. A name that isn't a plain identifier, such as one with a space,
starting with a digit, or spelling a keyword like `null`, is quoted. Strings
escape backslashes, quotes, and control characters, so any text in the record
survives the trip.

### Reading it back

To read an export back as `record.jsonl` rows:

1. Make one row per `fact` node from its properties.
2. Add each child to the row under its name: `basis` and `reason` as strings,
   `fields` and `relates` by the value table above.
3. Make one row per history-shape `record` node: `{"seq": …, "record": {kind,
   title}, "recorded": …}`.

Version N of the record is then the latest row of each key with `seq <= N`, with
retracted keys dropped. That is the same rule the CLI follows, and the rule a
current-shape export has already applied.
