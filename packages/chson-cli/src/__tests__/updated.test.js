import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import schema from '@chson/schema' with { type: 'json' }
import Ajv from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { afterAll, describe, expect, it } from 'vitest'

import { checkUpdated, compareDocumentDates, parseDocumentDate } from '../dates.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cliPath = path.resolve(__dirname, '../chson.js')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chson-updated-'))

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

function sheet(fields = {}) {
  return {
    title: 'Git',
    publicationDate: '2026-02-15',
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

function validateDates(fields) {
  const filePath = writeSheet(sheet(fields))
  return { filePath, ...runCli(['validate', filePath]) }
}

const orderError = (publicationDate, updated) =>
  `  - /updated: must not be earlier than publicationDate "${publicationDate}", found "${updated}"`

describe('updated: chson validate', () => {
  it('accepts a document without updated', () => {
    const result = validateDates({})
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it.each([
    ['equal dates', '2026-02-15', '2026-02-15'],
    ['a later date', '2026-02-15', '2026-03-01'],
    ['equal date-times', '2026-02-15T10:00:00Z', '2026-02-15T10:00:00Z'],
    ['a later date-time', '2026-02-15T10:00:00Z', '2026-02-15T10:00:01Z'],
    ['the same instant written with different offsets', '2026-02-15T10:00:00+02:00', '2026-02-15T08:00:00Z'],
    // 09:00 UTC is later than 08:00 UTC, even though the written clock time is earlier.
    ['a later instant with an earlier written time', '2026-02-15T10:00:00+02:00', '2026-02-15T09:00:00Z'],
    // At least one plain date: only the written calendar dates count, so the same day is valid.
    ['a date-time on the same day as the date', '2026-02-15', '2026-02-15T00:30:00+05:00'],
    ['a date on the same day as the date-time', '2026-02-15T23:00:00-08:00', '2026-02-15'],
    ['a date the day after the date-time', '2026-02-15T23:00:00Z', '2026-02-16'],
  ])('accepts %s', (_name, publicationDate, updated) => {
    const result = validateDates({ publicationDate, updated })
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it.each([
    ['an earlier date', '2026-02-15', '2026-02-14'],
    ['an earlier year', '2026-02-15', '2025-12-31'],
    ['an earlier date-time', '2026-02-15T10:00:00Z', '2026-02-15T09:59:59Z'],
    ['an earlier fraction of a second', '2026-02-15T10:00:00.5Z', '2026-02-15T10:00:00.25Z'],
    // 06:00 UTC is earlier than 08:00 UTC, even though the written clock time is later.
    ['an earlier instant with a later written time', '2026-02-15T10:00:00+02:00', '2026-02-15T11:00:00+05:00'],
    ['a date-time on the day before the date', '2026-02-15', '2026-02-14T23:59:59Z'],
    ['a date the day before the date-time', '2026-02-15T00:00:00Z', '2026-02-14'],
    ['an earlier date-time with a tab before the time', '2026-02-15T10:00:00Z', '2026-02-14\t10:00:00Z'],
    ['an earlier date-time with a newline before the time', '2026-02-15T10:00:00Z', '2026-02-14\n10:00:00Z'],
    ['a leap second just before the next minute', '2017-01-01T00:00:00Z', '2016-12-31T23:59:60Z'],
  ])('rejects %s', (_name, publicationDate, updated) => {
    const result = validateDates({ publicationDate, updated })
    expect(result.status).toBe(1)
    expect(result.stderr).toBe(`✗ ${result.filePath}\n${orderError(publicationDate, updated)}\n`)
  })

  it('compares the written calendar dates, not UTC, when one value is a date', () => {
    // In UTC this updated is 2026-02-14T19:30:00Z, the day before; as written it is the same day.
    const result = validateDates({ publicationDate: '2026-02-15', updated: '2026-02-15T00:30:00+05:00' })
    expect(result.status).toBe(0)
    // In UTC this updated is 2026-02-15T07:00:00Z, the same day; as written it is the day before.
    const earlier = validateDates({ publicationDate: '2026-02-15', updated: '2026-02-14T23:00:00-08:00' })
    expect(earlier.status).toBe(1)
    expect(earlier.stderr).toContain(orderError('2026-02-15', '2026-02-14T23:00:00-08:00'))
  })

  it.each([
    ['not a date', 'last week'],
    ['an impossible date', '2026-02-30'],
    ['a date-time without an offset', '2026-02-10T10:00:00'],
    ['a number', 20260210],
    ['an empty string', ''],
  ])('reports only the schema error when updated is %s', (_name, updated) => {
    const result = validateDates({ updated })
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/\/updated: must match format|\/updated: must be string/)
    expect(result.stderr).not.toContain('earlier than publicationDate')
  })

  it.each([
    ['not a date', 'soon'],
    ['an impossible date', '2026-13-01'],
  ])('reports only the schema error when publicationDate is %s', (_name, publicationDate) => {
    const result = validateDates({ publicationDate, updated: '2000-01-01' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('/publicationDate: must match format')
    expect(result.stderr).not.toContain('earlier than publicationDate')
  })

  it('reports only the missing field when publicationDate is absent', () => {
    const doc = sheet({ updated: '2000-01-01' })
    delete doc.publicationDate
    const filePath = writeSheet(doc)
    const result = runCli(['validate', filePath])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain("must have required property 'publicationDate'")
    expect(result.stderr).not.toContain('earlier than publicationDate')
  })

  it('reports the order error next to an intro error', () => {
    const result = validateDates({ intro: '# Heading', updated: '2026-02-01' })
    expect(result.status).toBe(1)
    expect(result.stderr).toBe(
      `✗ ${result.filePath}\n  - /intro: must not contain a heading\n${orderError('2026-02-15', '2026-02-01')}\n`,
    )
  })
})

describe('updated: chson render markdown', () => {
  it('writes an Updated line after Published', () => {
    const filePath = writeSheet(sheet({ updated: '2026-03-01T09:30:00+01:00' }))
    const result = runCli(['render', 'markdown', filePath])
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('Published: 2026-02-15\nUpdated: 2026-03-01T09:30:00+01:00\n')
  })

  it('writes no Updated line without updated', () => {
    const filePath = writeSheet(sheet())
    const result = runCli(['render', 'markdown', filePath])
    expect(result.status).toBe(0)
    expect(result.stdout).not.toContain('Updated:')
  })

  it('writes nothing when updated is earlier than publicationDate', () => {
    const good = writeSheet(sheet({ updated: '2026-03-01' }))
    const bad = writeSheet(sheet({ updated: '2026-02-01' }))
    const outDir = path.join(tmpDir, 'out')
    const result = runCli(['render', 'markdown', good, bad, '--out', outDir])
    expect(result.status).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toBe(`✗ ${bad}\n${orderError('2026-02-15', '2026-02-01')}\n`)
    expect(fs.existsSync(outDir)).toBe(false)
  })

  it('does not order an invalid date, as it does not run the schema', () => {
    const filePath = writeSheet(sheet({ updated: 'last week' }))
    const result = runCli(['render', 'markdown', filePath])
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })
})

describe('updated: date comparison', () => {
  it('reads dates and date-times in every form the schema accepts', () => {
    expect(parseDocumentDate('2026-02-15')).toEqual({ calendarDate: '2026-02-15', instant: null })
    const instant = parseDocumentDate('2026-02-15T10:00:00Z').instant
    for (const same of [
      '2026-02-15t10:00:00z',
      '2026-02-15 10:00:00Z',
      '2026-02-15T11:00:00+01',
      '2026-02-15T11:00:00+0100',
      '2026-02-15T11:00:00+01:00',
      '2026-02-15T10:00:00-00:00',
      '2026-02-15T10:00:00.000Z',
      '2026-02-15\t10:00:00Z',
      '2026-02-15\n10:00:00Z',
      '2026-02-15\u00a010:00:00Z',
    ]) {
      expect(parseDocumentDate(same).instant, same).toEqual(instant)
    }
    expect(parseDocumentDate('2026-02-15T10:00:00')).toBeNull()
    expect(parseDocumentDate('soon')).toBeNull()
  })

  it('keeps years below 100 as written', () => {
    expect(compareDocumentDates('0050-01-01T00:00:00Z', '1950-01-01T00:00:00Z')).toBeLessThan(0)
  })

  it('orders a leap second after the second before it and before the next minute', () => {
    expect(compareDocumentDates('2016-12-31T23:59:60Z', '2016-12-31T23:59:59.999Z')).toBeGreaterThan(0)
    expect(compareDocumentDates('2016-12-31T23:59:60.5Z', '2016-12-31T23:59:60.25Z')).toBeGreaterThan(0)
    expect(compareDocumentDates('2016-12-31T23:59:60Z', '2017-01-01T00:00:00Z')).toBeLessThan(0)
    expect(compareDocumentDates('2017-01-01T00:59:60+01:00', '2016-12-31T23:59:60Z')).toBe(0)
  })

  it('reads every value the schema accepts, so no valid pair escapes the check', () => {
    const ajv = new Ajv({ strict: false })
    addFormats(ajv)
    const isValid = ajv.compile(schema.properties.updated)
    const separators = ['T', 't', ' ', '\t', '\n', '\r', '\f', '\v', '\u00a0', '\u2003', '\u2028', '\ufeff']
    const offsets = ['Z', 'z', '+01', '-0130', '+05:45', '-00:00']
    const accepted = ['2024-02-29']
    for (const separator of separators) {
      for (const offset of offsets) {
        accepted.push(`2024-02-29${separator}10:20:30.123${offset}`, `2024-02-29${separator}00:00:00${offset}`)
      }
      // The schema accepts a leap second only at 23:59:60 UTC.
      accepted.push(`2016-12-31${separator}23:59:60Z`, `2017-01-01${separator}00:59:60+01:00`)
    }
    for (const value of accepted) {
      expect(isValid(value), JSON.stringify(value)).toBe(true)
      expect(parseDocumentDate(value), JSON.stringify(value)).not.toBeNull()
    }
  })

  it('compares fractions of a second of different lengths', () => {
    expect(compareDocumentDates('2026-02-15T10:00:00.5Z', '2026-02-15T10:00:00.500Z')).toBe(0)
    expect(compareDocumentDates('2026-02-15T10:00:00.10Z', '2026-02-15T10:00:00.09Z')).toBeGreaterThan(0)
  })

  it('returns no problem for values the schema rejects', () => {
    expect(checkUpdated('soon', '2026-02-15')).toEqual([])
    expect(checkUpdated('2026-02-15', 'soon')).toEqual([])
  })
})
