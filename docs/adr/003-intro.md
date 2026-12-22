# ADR 003: An Optional Intro of Inline Markdown

**Status:** Accepted  
**Date:** 2026-12-22  
**Relates to:** ADR 002 (draft until freeze)

## Context

A cheatsheet often needs a sentence or two before its first section: what it covers, what it assumes, where the full docs are. `description` cannot carry that. It is a plain summary of at most 150 characters that listings, search results and page metadata reuse, so it must stay short and free of markup.

The website will apply the same rule to its Markdown cheatsheets, so the rule has to be defined by a parser both formats share, not by whatever each renderer happens to accept.

## Decision

### 1. A document may have an optional `intro`

`intro` is a non-empty string. `description` does not change: required, plain text, at most 150 characters.

### 2. The intro is one paragraph of inline Markdown

It is parsed with `mdast-util-from-markdown` and the GitHub-Flavored Markdown extensions (`micromark-extension-gfm`, `mdast-util-gfm`). The parser turns Markdown into mdast, a syntax tree in which each piece of Markdown is a node with a type such as `paragraph` or `link`. The tree must hold one paragraph whose descendants are only these node types: `text`, `inlineCode`, `strong`, `emphasis` and `link`.

Nothing else is allowed: no headings, lists, blockquotes, code blocks, images, HTML, hard line breaks, horizontal rules, reference links (`[text][name]` with a `[name]: url` line), strikethrough, footnotes or second paragraph. Link addresses must use `http`, `https` or `mailto`.

### 3. The intro has at most 300 visible characters

Visible characters are counted on the rendered text: take the text with `mdast-util-to-string`, collapse whitespace, trim, and count graphemes with `Intl.Segmenter`. A grapheme is what a reader sees as one character, even when it is made of several code points, such as an accented letter or a family emoji. Link addresses and Markdown symbols do not count.

The limit is one constant, `INTRO_MAX_VISIBLE_CHARACTERS` in `packages/chson-cli/src/intro.js`, and the check and the tests read it. The schema description and the website docs (`schema-reference.mdx`, `cli.mdx`) repeat the number for readers; a CLI test fails if the schema description disagrees with the constant, but the docs must be updated by hand. 300 is a first guess and may change before the freeze.

### 4. `chson validate` enforces the rule

JSON Schema alone cannot parse Markdown or count graphemes, so the schema declares `intro` as a non-empty string and states the rule in its description. `chson validate` checks the rest and reports problems in its usual style, giving the actual count and the limit for the length error. `chson render markdown` runs the same check before writing anything and exits non-zero instead of writing a bad intro.

### 5. Renderers show the intro before the first section

`chson render markdown` writes the intro unescaped as its own paragraph before the first section, so it parses back to the same nodes. The `@chson/ui` cheatsheet renderer shows it above the section cards, with links passed through `safeExternalUrl`. Without an intro, both render exactly what they did before.

## Consequences

- The CLI gains four direct dependencies, all already in the lockfile: `mdast-util-from-markdown`, `mdast-util-gfm`, `mdast-util-to-string` and `micromark-extension-gfm`.
- A document that passes JSON Schema validation can still fail `chson validate` because of its intro. Editors that only know the schema will not flag intro problems.
- `@chson/ui` renders the intro through Streamdown, the React Markdown component it already uses for entry `details`, which uses the same parser versions. It also unwraps any element outside the allowed set, so an unchecked intro degrades to text rather than rendering blocks.
- No registry cheatsheet has an intro yet.
- Changing the allowed node types or the 300 limit before the freeze is a schema change under ADR 002. After the freeze, neither can change.
