import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

import { INTRO_MAX_VISIBLE_CHARACTERS, checkIntro, countVisibleCharacters, parseIntro } from '../intro.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cliPath = path.resolve(__dirname, '../chson.js')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chson-intro-'))

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

function sheet(fields = {}) {
  return {
    title: 'Git',
    publicationDate: '2026-01-01',
    description: 'Core git commands',
    retrievalDirection: 'mechanism-to-meaning',
    ...fields,
    sections: [{ title: 'Basics', entries: [{ anchor: 'git status', content: 'Show status' }] }],
  }
}

let fileCount = 0
function writeSheet(doc) {
  const filePath = path.join(tmpDir, `sheet-${fileCount++}.chson.json`)
  fs.writeFileSync(filePath, JSON.stringify(doc), 'utf8')
  return filePath
}

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8' })
}

function validateIntro(intro) {
  const filePath = writeSheet(sheet({ intro }))
  return { filePath, ...runCli(['validate', filePath]) }
}

function renderIntro(intro) {
  const filePath = writeSheet(sheet({ intro }))
  return { filePath, ...runCli(['render', 'markdown', filePath]) }
}

/** Strips unist positions so trees parsed from different sources compare equal. */
function withoutPositions(node) {
  const { position: _position, ...rest } = node
  if (rest.children) rest.children = rest.children.map(withoutPositions)
  return rest
}

const fail = (message) => `  - /intro: ${message}`

describe('intro: chson validate', () => {
  it('accepts inline Markdown with nested marks', () => {
    const result = validateIntro(
      'Commands from **[the `git` docs](https://git-scm.com/docs)**, *grouped* by task. Mail [us](mailto:a@example.com).',
    )
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it.each([
    ['heading', '# Git', 'must not contain a heading'],
    ['list', '- one\n- two', 'must not contain a list'],
    ['blockquote', '> quoted', 'must not contain a blockquote'],
    ['code block', '```\ngit status\n```', 'must not contain a code block'],
    ['image', 'See ![logo](https://example.com/logo.png)', 'must not contain an image'],
    ['inline HTML', 'Some <b>bold</b> text', 'must not contain HTML'],
    ['block HTML', '<div>text</div>', 'must not contain HTML'],
    ['two paragraphs', 'First.\n\nSecond.', 'must be a single paragraph, found 2'],
    ['hard break (spaces)', 'One  \ntwo', 'must not contain a hard line break'],
    ['hard break (backslash)', 'One\\\ntwo', 'must not contain a hard line break'],
    ['strikethrough', 'Not ~~this~~', 'must not contain strikethrough'],
    ['footnote', 'Text[^1]\n\n[^1]: Note', 'must not contain a footnote'],
    ['relative link', 'See [docs](./docs.md)', 'link must use http, https or mailto: ./docs.md'],
    [
      'javascript link',
      'See [docs](javascript:alert(1))',
      'link must use http, https or mailto: javascript:alert(1)',
    ],
    ['blank', '   ', 'must not be blank'],
  ])('rejects %s', (_name, intro, message) => {
    const result = validateIntro(intro)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`✗ ${result.filePath}`)
    expect(result.stderr).toContain(fail(message))
  })

  it('reports a schema error, not a Markdown error, for a non-string intro', () => {
    const result = validateIntro(42)
    expect(result.status).toBe(1)
    expect(result.stderr.trim().split('\n')).toEqual([
      `✗ ${result.filePath}`,
      '  - /intro: must be string',
    ])
  })

  it(`rejects ${INTRO_MAX_VISIBLE_CHARACTERS + 1} visible characters with the count and the limit`, () => {
    const result = validateIntro('a'.repeat(INTRO_MAX_VISIBLE_CHARACTERS + 1))
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(
      fail(`must have at most 300 visible characters, found 301`),
    )
  })

  it('accepts exactly 300 visible characters with a long link address and Markdown symbols', () => {
    const longUrl = `https://example.com/${'x'.repeat(500)}`
    const intro = `**${'a'.repeat(100)}** [${'b'.repeat(100)}](${longUrl}) \`${'c'.repeat(98)}\``
    expect(intro.length).toBeGreaterThan(800)
    const result = validateIntro(intro)
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it('counts graphemes and collapses whitespace', () => {
    expect(countVisibleCharacters(parseIntro('👨‍👩‍👧 é'))).toBe(3)
    expect(countVisibleCharacters(parseIntro('  a \n  b  '))).toBe(3)
  })

  it('keeps the limit in one constant', () => {
    expect(INTRO_MAX_VISIBLE_CHARACTERS).toBe(300)
    expect(checkIntro('a'.repeat(INTRO_MAX_VISIBLE_CHARACTERS))).toEqual([])
  })

  it('leaves documents without an intro alone', () => {
    const result = runCli(['validate', writeSheet(sheet())])
    expect(result.status).toBe(0)
  })
})

describe('intro: chson render markdown', () => {
  it('writes the intro unescaped as its own paragraph before the first section', () => {
    const intro = 'Commands from **[the `git` docs](https://git-scm.com/docs)**, *grouped* by task.'
    const result = renderIntro(intro)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain(
      `*Retrieval direction: mechanism-to-meaning*\n\n${intro}\n\n## Basics\n`,
    )
  })

  it('renders an intro that parses back to the same nodes', () => {
    const intro = 'A *soft*\nbreak, `a | b`, [**bold `code` link**](https://example.com/a_b?x=1) and www.example.com.'
    const result = renderIntro(intro)
    expect(result.status).toBe(0)

    const rendered = parseIntro(result.stdout).children
    const firstSection = rendered.findIndex((node) => node.type === 'heading' && node.depth === 2)
    const expected = parseIntro(intro).children.map(withoutPositions)
    expect(rendered.slice(firstSection - 1, firstSection).map(withoutPositions)).toEqual(expected)
  })

  it('keeps the output byte-for-byte the same without an intro', () => {
    const result = runCli(['render', 'markdown', writeSheet(sheet())])
    expect(result.status).toBe(0)
    expect(result.stdout).toBe(
      [
        '# Git',
        '',
        'Published: 2026-01-01',
        '',
        'Core git commands',
        '',
        '*Retrieval direction: mechanism-to-meaning*',
        '',
        '## Basics',
        '',
        '| Anchor | Content |',
        '| --- | --- |',
        '| <pre>git status</pre> | Show status |',
        '',
      ].join('\n'),
    )
  })

  it.each([
    ['a heading', '# Git', 'must not contain a heading'],
    ['301 visible characters', 'a'.repeat(301), 'must have at most 300 visible characters, found 301'],
    ['a javascript link', '[x](javascript:alert(1))', 'link must use http, https or mailto: javascript:alert(1)'],
  ])('fails on %s with the validate error and writes nothing', (_name, intro, message) => {
    const result = renderIntro(intro)
    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain(`✗ ${result.filePath}`)
    expect(result.stderr).toContain(fail(message))
  })

  it('writes no file with --out when any intro is bad', () => {
    const inDir = fs.mkdtempSync(path.join(tmpDir, 'in-'))
    const outDir = path.join(tmpDir, 'out')
    fs.writeFileSync(path.join(inDir, 'good.chson.json'), JSON.stringify(sheet({ intro: 'Fine.' })))
    fs.writeFileSync(path.join(inDir, 'bad.chson.json'), JSON.stringify(sheet({ intro: '- list' })))
    const result = runCli(['render', 'markdown', inDir, '--out', outDir])
    expect(result.status).toBe(1)
    expect(fs.existsSync(outDir)).toBe(false)
  })
})
