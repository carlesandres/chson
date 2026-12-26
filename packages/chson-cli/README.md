# @chson/cli

[![npm version](https://img.shields.io/npm/v/@chson/cli)](https://www.npmjs.com/package/@chson/cli)
[![license](https://img.shields.io/npm/l/@chson/cli)](https://github.com/carlesandres/chson/blob/main/LICENSE)

CLI for validating and rendering
[ChSON](https://chson.dev) cheatsheet files.

## Install

```bash
npm install -g @chson/cli
```

Or run directly with npx:

```bash
npx @chson/cli --help
```

## Requirements

- Node.js 20+

## Commands

### `chson validate`

Validate `.chson.json` files against the ChSON schema, then check what the schema cannot: an `intro` must be one paragraph of inline Markdown within a limit of visible characters (the rule is in ADR 003, `docs/adr/003-intro.md`), and `updated` must not be earlier than `publicationDate` (ADR 004, `docs/adr/004-updated-date.md`). Accepts files or directories (scans recursively for `*.chson.json`).

```bash
# Validate a single file
chson validate path/to/file.chson.json

# Validate all cheatsheets in a directory
chson validate cheatsheets/
```

Exits with code 1 if any file fails validation.

### `chson render markdown`

Render cheatsheets as Markdown tables. Outputs to stdout by default.

The header shows `Published:` and, when set, `Updated:`. An `intro` is written as Markdown just before the first section. Every intro and `updated` date is checked first, as `chson validate` does; if any fails, the command prints the errors, writes nothing and exits with code 1.

```bash
# Render to stdout
chson render markdown path/to/file.chson.json

# Render all files in a directory to an output folder
chson render markdown cheatsheets/ --out build/markdown/
```

**Options:**

| Flag | Description |
|------|-------------|
| `--out <dir>` | Write rendered Markdown files to a directory |

## Project Usage

Add to a project as a dev dependency:

```bash
npm install --save-dev @chson/cli
```

Then add scripts to `package.json`:

```json
{
  "scripts": {
    "validate": "chson validate cheatsheets/",
    "render": "chson render markdown cheatsheets/"
  }
}
```

## Related Packages

- [`@chson/schema`](https://www.npmjs.com/package/@chson/schema) — JSON Schema
  and TypeScript types
- [`@chson/registry`](https://www.npmjs.com/package/@chson/registry) — Curated
  collection of ChSON cheatsheets

## License

MIT
