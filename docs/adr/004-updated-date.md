# ADR 004: An Optional Updated Date

**Status:** Accepted  
**Date:** 2026-12-26  
**Relates to:** ADR 002 (draft until freeze)

## Context

`publicationDate` was described as "when this document was published or last updated", so a reader could not tell whether a date meant first publication or the last edit, and an author who refreshed it lost the original date.

## Decision

### 1. `publicationDate` means first publication only

It stays required and keeps its formats. Authors keep it when the content changes.

### 2. A document may have an optional `updated`

`updated` records when the content last changed in a meaningful way. It is left out while the content has not changed since publication. It accepts the same formats as `publicationDate`: a `date` (`YYYY-MM-DD`) or a `date-time` with an offset.

### 3. `updated` must not be earlier than `publicationDate`

The two values are compared this way:

- When both are date-times, their instants are compared, so the offsets count.
- When at least one is a plain date, only the calendar dates as written are compared. A plain date has no time zone, so converting either value to UTC could move it to another day; comparing the written dates keeps the same day always valid.

### 4. `chson validate` enforces the order

JSON Schema cannot compare two fields, so the schema states the rule in the description of `updated`, and `chson validate` checks it next to the intro checks (ADR 003), reporting `/updated: must not be earlier than publicationDate "<publicationDate>", found "<updated>"`. When either date fails the schema, or `publicationDate` is missing, the order is not checked, so the schema error is the only one reported. `chson render markdown` runs the same check before writing anything. The code is in `packages/chson-cli/src/dates.js`.

### 5. Renderers show `updated` where they show `publicationDate`

`chson render markdown` writes an `Updated:` line after `Published:`, and the website's cheatsheet page shows `Updated:` after `Published:` in its header. The `@chson/ui` renderer shows neither date. The registry `index.json` lists `updated`, or `null` when it is absent.

## Consequences

- A document that passes JSON Schema validation can still fail `chson validate` because of its dates.
- No registry cheatsheet sets `updated` yet, and their `publicationDate` values are kept as they are.
- Changing the comparison rule before the freeze is a schema change under ADR 002.
