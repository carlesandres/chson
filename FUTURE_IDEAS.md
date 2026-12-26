# ChSON Future Ideas (Backlog)

This file is intentionally a dumping ground for ideas we may add to ChSON later.
The current goal is: **keep ChSON simple**, but capture future directions so we
can iterate without losing context.

## Decisions Made So Far

- **Name**: ChSON
- **Canonical home (assumed)**: `chson.dev`
- **Schema URL**: `https://chson.dev/api/schema.json`
- **JSON Schema dialect**: Draft 2020-12
- **Document schema pointer**: ChSON documents include a `$schema` field pointing to the canonical schema URL.
- **Core structure** — based on cognitive retrieval theory (see `research/cognitive-foundations.md`):
  - Top-level: `title`, optional `version`, `publicationDate`, optional `updated`, `description`, `retrievalDirection`, `metadata`, `sections`
  - Section: `title`, optional `description`, `entries`
  - Entry: `anchor` (retrieval anchor), `content` (associated content), optional `details` (extended text), `url`
- **Retrieval direction**: `"mechanism-to-meaning"` (scan by command/syntax) or `"intent-to-mechanism"` (scan by action/intent)
- **Keep flexibility**: allow unknown fields (`additionalProperties: true`) everywhere.
- **Dates**: `publicationDate` (first published) and optional `updated` (last meaningful change) accept either `date` or `date-time`; `updated` must not be earlier.
- **Registry file extension**: use `.chson.json`.
- **First renderer target**: 2-column Markdown tables (`Anchor` / `Content`).

## Postponed / Future Additions

### 1) Explicit ChSON format version

Even if the schema URL implies `v1`, we may want an explicit field such as:

- `chson: "1"`
- or `formatVersion: "1"`

Rationale: helps tools interpret documents if/when ChSON evolves beyond additive changes.

### 2) Stable identifiers

Potential additions:

- Top-level `id` (URI, slug, or any stable identifier)
- `id` for sections and items

Rationale: enables deep links, deduplication, diffing, sync, and references.

### 3) Standard extension mechanism

We currently use free-form `metadata` for custom top-level fields. We may later
define a formal extension convention such as:

- `x-...` fields (OpenAPI-style)
- `_...` fields (JSON Feed-style)

Rationale: avoids collisions and clarifies what consumers should ignore.

### 4) Item typing (keyboard shortcuts vs commands vs config)

Introduce `item.type` and a `oneOf` schema per type, e.g.:

- `shortcut`
- `command`
- `config`

Rationale: makes rendering and conversion (web/PDF/flashcards) reliable without heuristics.

### 5) Rich text conventions

Decide whether `description` fields are:

- plain text only
- or CommonMark Markdown (like OpenAPI/AsyncAPI)

Rationale: consistent rendering and security expectations.

### 6) Tags and search metadata

Possible fields:

- `tags` at sheet/section/item
- `aliases` / `keywords`

Rationale: better filtering and search UX for websites and personal databases.

### 7) Applicability / context

Cheats often depend on:

- OS (`macOS`, `Windows`, `Linux`)
- shell (`bash`, `zsh`, `powershell`, `fish`)
- environment (`docker`, `k8s`, `ci`)
- product/version ranges

Possible addition:

- `appliesTo` at item/section

### 8) Examples and outputs

For commands and configs, tools may want:

- `examples` arrays
- `output` samples
- `language` / `syntax` hints

Rationale: reliable code formatting + flashcard generation.

### 9) Safety / risk annotations

Optional structure for destructive actions, e.g.:

- `dangerLevel`
- `warnings`
- `requiresAdmin`

Rationale: enables consumers to highlight risky cheats.

### 10) Attribution and licensing

Potential additions:

- `license` (SPDX identifier)
- `authors` / `contributors`
- `sourceUrl`

Rationale: easier sharing/reuse in the community.

### 11) Localization

Potential additions:

- `language` (BCP 47 tag like `en`, `en-GB`)
- translation strategy (later)

Rationale: international/community adoption.

## Non-Goals (For Now)

- Perfectly typed/validated per-cheat structures.
- References between cheatsheets.
- Multi-file splitting/merging mechanisms.
