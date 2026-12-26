# ADR 005: Column Names for One Section

**Status:** Accepted  
**Date:** 2026-12-26  
**Relates to:** ADR 002 (draft until freeze)

## Context

A document names its two columns once, with `anchorLabel` and `contentLabel`. Some cheatsheets mix kinds of entries: a Git commands cheatsheet may have one section of config keys, where "Command" is the wrong name for the anchor column. The only way out was a second document.

## Decision

### 1. A section may have optional `anchorLabel` and `contentLabel`

They have the same type and limit as the document fields: a string of at most 50 characters, counted the way JSON Schema `maxLength` counts. They override the document's names for that section only, and authors leave them out when they are the same as the document's.

### 2. Each name falls back on its own

A section's anchor column shows the section's `anchorLabel`, else the document's, else `Anchor`. The content column does the same with `contentLabel` and `Content`. So a section may override only one of the two. A name counts as set only when it is a non-empty string.

### 3. The rule lives in one place

`resolveColumnLabels(document, section)` in `packages/chson-schema/lib/column-labels.js`, exported as `@chson/schema/column-labels` with hand-written types next to it. `@chson/schema` is the only package that both `@chson/cli` and `@chson/ui` already depend on, so this adds no dependency. `chson render markdown` calls it for each section's table header; `getLabels(data, section)` in `@chson/ui/core` wraps it, and the `Cheatsheet` renderer, which the website uses, calls it per section.

### 4. No field hides or collapses content

ChSON has no field for content that is hidden or collapsed by default. Documents ship fully shown; hiding or collapsing sections is left to the reader app.

## Consequences

- `@chson/schema` now ships a small JavaScript module next to the schema and generated types.
- `chson render markdown` used `??` for the document names, so an empty `anchorLabel` printed an empty header; it now falls back to `Anchor`, as `@chson/ui` already did. No registry cheatsheet has an empty name, and every registry cheatsheet renders byte for byte as before.
- No registry cheatsheet sets section names yet.
- Changing the fallback rule before the freeze is a schema change under ADR 002.
