import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cliPath = path.resolve(__dirname, '../chson.js')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chson-section-labels-'))

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

const named = { anchorLabel: 'Command', contentLabel: 'Description' }

function sheet(documentLabels, ...sectionLabels) {
  return {
    title: 'Git',
    publicationDate: '2026-02-15',
    description: 'Core git commands',
    ...documentLabels,
    sections: sectionLabels.map((labels, i) => ({
      title: `Section ${i}`,
      ...labels,
      entries: [{ anchor: 'git status', content: 'Show status' }],
    })),
  }
}

let fileCount = 0
function runCli(command, doc) {
  const filePath = path.join(tmpDir, `sheet-${fileCount++}.chson.json`)
  fs.writeFileSync(filePath, JSON.stringify(doc), 'utf8')
  const args = command === 'render' ? ['render', 'markdown', filePath] : ['validate', filePath]
  return { filePath, ...spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8' }) }
}

/** The header row of each table: the line above each `| --- | --- |`. */
function headers(doc) {
  const result = runCli('render', doc)
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
  const lines = result.stdout.split('\n')
  return lines.filter((_, i) => lines[i + 1] === '| --- | --- |')
}

describe('section column names: chson render markdown', () => {
  it('uses the document names in every section without an override', () => {
    expect(headers(sheet(named, {}, {}))).toEqual([
      '| Command | Description |',
      '| Command | Description |',
    ])
  })

  it('uses both section names only in the section that overrides them', () => {
    expect(headers(sheet(named, { anchorLabel: 'Key', contentLabel: 'Action' }, {}))).toEqual([
      '| Key | Action |',
      '| Command | Description |',
    ])
  })

  it('falls back on each name on its own when a section overrides only one', () => {
    expect(headers(sheet(named, { anchorLabel: 'Key' }, { contentLabel: 'Action' }))).toEqual([
      '| Key | Description |',
      '| Command | Action |',
    ])
  })

  it('falls back on the defaults when the document has no names', () => {
    expect(headers(sheet({}, {}, { anchorLabel: 'Key' }, { contentLabel: 'Action' }))).toEqual([
      '| Anchor | Content |',
      '| Key | Content |',
      '| Anchor | Action |',
    ])
  })

  it('escapes section names like document names', () => {
    expect(headers(sheet(named, { anchorLabel: 'a|b <c>' }))).toEqual(['| a\\|b &lt;c&gt; | Description |'])
  })
})

describe('section column names: chson validate', () => {
  it('accepts section names of up to 50 characters', () => {
    const result = runCli('validate', sheet(named, { anchorLabel: 'a'.repeat(50), contentLabel: 'b'.repeat(50) }))
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it.each(['anchorLabel', 'contentLabel'])('rejects a section %s over 50 characters', (field) => {
    const result = runCli('validate', sheet(named, {}, { [field]: 'a'.repeat(51) }))
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`  - /sections/1/${field}: must NOT have more than 50 characters`)
  })
})
