import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const schemaPath = path.resolve(__dirname, '../schema/chson.schema.json')
const registryDir = path.resolve(__dirname, '../../chson-registry/cheatsheets')

/**
 * Collect all .chson.json files recursively from a directory
 */
function collectChsonFiles(dir) {
  const results = []
  
  function walk(currentPath) {
    const stat = fs.statSync(currentPath)
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(currentPath)) {
        walk(path.join(currentPath, entry))
      }
      return
    }
    if (stat.isFile() && currentPath.endsWith('.chson.json')) {
      results.push(currentPath)
    }
  }
  
  walk(dir)
  return results
}

describe('ChSON Schema', () => {
  let schema
  let validate

  beforeAll(() => {
    schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'))
    const ajv = new Ajv({ allErrors: true, strict: false })
    addFormats(ajv)
    validate = ajv.compile(schema)
  })

  describe('Schema structure', () => {
    it('has correct $schema draft', () => {
      expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
    })

    it('has correct $id', () => {
      expect(schema.$id).toBe('https://chson.dev/api/schema.json')
    })

    it('requires title, publicationDate, description, sections', () => {
      expect(schema.required).toContain('title')
      expect(schema.required).toContain('publicationDate')
      expect(schema.required).toContain('description')
      expect(schema.required).toContain('sections')
    })

    it('defines retrievalDirection enum correctly', () => {
      const enumValues = schema.properties.retrievalDirection.enum
      expect(enumValues).toContain('intent-to-mechanism')
      expect(enumValues).toContain('mechanism-to-meaning')
      expect(enumValues.length).toBe(2)
    })

    it('defines section with required title and entries', () => {
      const sectionDef = schema.$defs.section
      expect(sectionDef.required).toContain('title')
      expect(sectionDef.required).toContain('entries')
    })

    it('defines entry with required anchor and content', () => {
      const entryDef = schema.$defs.entry
      expect(entryDef.required).toContain('anchor')
      expect(entryDef.required).toContain('content')
    })

    it('does not document a comments field on entries', () => {
      // Removed from v1 documented fields; additionalProperties still allows
      // unknown keys so legacy documents validate, but the field is not standard.
      expect(schema.$defs.entry.properties.comments).toBeUndefined()
      expect(schema.$defs.entry.properties).toHaveProperty('details')
      expect(schema.$defs.entry.properties).toHaveProperty('url')
    })

    it('requires at least one section', () => {
      expect(schema.properties.sections.minItems).toBe(1)
    })

    it('requires at least one entry per section', () => {
      expect(schema.$defs.section.properties.entries.minItems).toBe(1)
    })
  })

  describe('Character limits', () => {
    it('limits title to 80 characters', () => {
      expect(schema.properties.title.maxLength).toBe(80)
    })

    it('limits description to 150 characters', () => {
      expect(schema.properties.description.maxLength).toBe(150)
    })

    it('limits section title to 100 characters', () => {
      expect(schema.$defs.section.properties.title.maxLength).toBe(100)
    })

    it('limits anchor to 100 characters', () => {
      expect(schema.$defs.entry.properties.anchor.maxLength).toBe(100)
    })

    it('limits content to 150 characters', () => {
      expect(schema.$defs.entry.properties.content.maxLength).toBe(150)
    })

    it('limits anchorLabel to 50 characters', () => {
      expect(schema.properties.anchorLabel.maxLength).toBe(50)
    })

    it('limits contentLabel to 50 characters', () => {
      expect(schema.properties.contentLabel.maxLength).toBe(50)
    })

    it('does NOT limit details (progressive disclosure)', () => {
      // details should NOT have maxLength to support extended explanations
      expect(schema.$defs.entry.properties.details.maxLength).toBeUndefined()
    })

  })

  describe('Format validation', () => {
    it('validates homepage as URI', () => {
      expect(schema.properties.homepage.format).toBe('uri')
    })

    it('validates entry.url as URI', () => {
      expect(schema.$defs.entry.properties.url.format).toBe('uri')
    })

    it('validates publicationDate as date or date-time', () => {
      const dateSchema = schema.properties.publicationDate
      expect(dateSchema.anyOf).toBeDefined()
      const formats = dateSchema.anyOf.map(s => s.format)
      expect(formats).toContain('date')
      expect(formats).toContain('date-time')
    })
  })

  describe('Validation behavior', () => {
    it('rejects title over 80 characters', () => {
      const invalid = {
        title: 'A'.repeat(81),
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects description over 150 characters', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'D'.repeat(151),
        sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects anchor over 100 characters', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{ title: 'S', entries: [{ anchor: 'A'.repeat(101), content: 'b' }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects content over 150 characters', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'C'.repeat(151) }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('allows unlimited details length', () => {
      const valid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{
          title: 'Section',
          entries: [{
            anchor: 'cmd',
            content: 'description',
            details: 'D'.repeat(10000) // Very long details should be allowed
          }]
        }]
      }
      expect(validate(valid)).toBe(true)
    })

    it('rejects empty sections array', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: []
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects empty entries array', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{ title: 'Section', entries: [] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects invalid date format', () => {
      const invalid = {
        title: 'Test',
        publicationDate: 'not-a-date',
        description: 'Test',
        sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects invalid URI format in homepage', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        homepage: 'not-a-url',
        sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
      }
      expect(validate(invalid)).toBe(false)
    })

    it('rejects invalid URI format in entry.url', () => {
      const invalid = {
        title: 'Test',
        publicationDate: '2024-01-01',
        description: 'Test',
        sections: [{
          title: 'Section',
          entries: [{ anchor: 'cmd', content: 'desc', url: 'not-a-url' }]
        }]
      }
      expect(validate(invalid)).toBe(false)
    })
  })

  describe('Intro', () => {
    const withIntro = (intro) => ({
      title: 'Test',
      publicationDate: '2024-01-01',
      description: 'Test',
      intro,
      sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
    })

    it('is an optional, non-empty string', () => {
      expect(schema.required).not.toContain('intro')
      expect(schema.properties.intro.type).toBe('string')
      expect(schema.properties.intro.minLength).toBe(1)
    })

    it('states the rule and that chson validate enforces it', () => {
      const description = schema.properties.intro.description
      expect(description).toMatch(/one single paragraph of inline Markdown/i)
      // The CLI tests check that the number matches INTRO_MAX_VISIBLE_CHARACTERS.
      expect(description).toMatch(/At most \d+ visible characters/)
      expect(description).toContain('http, https or mailto')
      expect(description).toMatch(/JSON Schema alone cannot .*count visible characters/)
      expect(description).toContain('`chson validate` enforces')
    })

    it('leaves the Markdown and length checks to chson validate', () => {
      expect(schema.properties.intro.maxLength).toBeUndefined()
      expect(validate(withIntro('Use **bold** and [links](https://example.com).'))).toBe(true)
    })

    it('rejects an empty or non-string intro', () => {
      expect(validate(withIntro(''))).toBe(false)
      expect(validate(withIntro(42))).toBe(false)
    })

    it('keeps description required, plain and at most 150 characters', () => {
      expect(schema.required).toContain('description')
      expect(schema.properties.description.maxLength).toBe(150)
    })
  })

  describe('Dates', () => {
    const withDates = (dates) => ({
      title: 'Test',
      description: 'Test',
      ...dates,
      sections: [{ title: 'S', entries: [{ anchor: 'a', content: 'b' }] }]
    })

    it('keeps publicationDate required and means first publication', () => {
      expect(schema.required).toContain('publicationDate')
      expect(schema.properties.publicationDate.description).toMatch(/^When this document was first published\./)
      expect(schema.properties.publicationDate.description).not.toMatch(/last updated/i)
    })

    it('makes updated optional with the same formats as publicationDate', () => {
      expect(schema.required).not.toContain('updated')
      expect(schema.properties.updated.type).toBe(schema.properties.publicationDate.type)
      expect(schema.properties.updated.anyOf).toEqual(schema.properties.publicationDate.anyOf)
    })

    it('states the order rule and that chson validate checks it', () => {
      const description = schema.properties.updated.description
      expect(description).toContain('last changed in a meaningful way')
      expect(description).toContain('Leave it out if the content has not changed since publication')
      expect(description).toContain('Must not be earlier than `publicationDate`')
      expect(description).toContain('JSON Schema cannot compare two fields, so `chson validate` checks this')
    })

    it('accepts updated as a date or a date-time with an offset', () => {
      expect(validate(withDates({ publicationDate: '2024-01-01', updated: '2024-02-01' }))).toBe(true)
      expect(validate(withDates({ publicationDate: '2024-01-01', updated: '2024-02-01T10:00:00+02:00' }))).toBe(true)
    })

    it('rejects an updated that is not a date or a date-time with an offset', () => {
      for (const updated of ['', 'last week', '2024-02-30', '2024-02-01T10:00:00', 20240201]) {
        expect(validate(withDates({ publicationDate: '2024-01-01', updated }))).toBe(false)
      }
    })

    it('cannot see the order, which chson validate checks', () => {
      expect(validate(withDates({ publicationDate: '2024-02-01', updated: '2024-01-01' }))).toBe(true)
    })
  })

  describe('Section column names', () => {
    const withSection = (section) => ({
      title: 'Test',
      publicationDate: '2024-01-01',
      description: 'Test',
      anchorLabel: 'Command',
      contentLabel: 'Description',
      sections: [{ title: 'S', ...section, entries: [{ anchor: 'a', content: 'b' }] }]
    })

    it.each(['anchorLabel', 'contentLabel'])('gives section %s the same type and limit as the document field', (field) => {
      const sectionField = schema.$defs.section.properties[field]
      const documentField = schema.properties[field]
      expect(sectionField.type).toBe(documentField.type)
      expect(sectionField.maxLength).toBe(documentField.maxLength)
      expect(sectionField.maxLength).toBe(50)
      expect(sectionField.minLength).toBe(documentField.minLength)
      expect(schema.$defs.section.required).not.toContain(field)
    })

    it.each(['anchorLabel', 'contentLabel'])('describes section %s as a per-section override to leave out when equal', (field) => {
      const description = schema.$defs.section.properties[field].description
      expect(description).toContain('in this section only')
      expect(description).toContain(`overriding the document's \`${field}\``)
      expect(description).toContain("Leave it out when it is the same as the document's")
    })

    it('accepts sections without overrides, with both and with only one', () => {
      expect(validate(withSection({}))).toBe(true)
      expect(validate(withSection({ anchorLabel: 'Key', contentLabel: 'Action' }))).toBe(true)
      expect(validate(withSection({ anchorLabel: 'Key' }))).toBe(true)
      expect(validate(withSection({ contentLabel: 'Action' }))).toBe(true)
    })

    it('accepts a section override when the document has no names', () => {
      const doc = withSection({ anchorLabel: 'Key' })
      delete doc.anchorLabel
      delete doc.contentLabel
      expect(validate(doc)).toBe(true)
    })

    it.each(['anchorLabel', 'contentLabel'])('accepts section %s at 50 characters and rejects 51', (field) => {
      expect(validate(withSection({ [field]: 'a'.repeat(50) }))).toBe(true)
      expect(validate(withSection({ [field]: 'a'.repeat(51) }))).toBe(false)
      expect(validate.errors.some((err) => err.instancePath === `/sections/0/${field}` && err.keyword === 'maxLength')).toBe(true)
    })

    it.each(['anchorLabel', 'contentLabel'])('rejects a section %s that is not a string', (field) => {
      expect(validate(withSection({ [field]: 7 }))).toBe(false)
    })
  })

  describe('Real cheatsheets validation (integration)', () => {
    const cheatsheetFiles = fs.existsSync(registryDir)
      ? collectChsonFiles(registryDir)
      : []

    it('registry directory exists and contains cheatsheets', () => {
      expect(cheatsheetFiles.length).toBeGreaterThan(0)
    })

    it.each(cheatsheetFiles.map(f => [path.relative(registryDir, f), f]))(
      '%s validates against schema',
      (_, filePath) => {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
        const isValid = validate(data)
        if (!isValid) {
          console.error(`Validation errors for ${filePath}:`, validate.errors)
        }
        expect(isValid).toBe(true)
      }
    )

    it('all cheatsheets have required fields', () => {
      for (const filePath of cheatsheetFiles) {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
        expect(data.title).toBeTruthy()
        expect(data.publicationDate).toBeTruthy()
        expect(data.description).toBeTruthy()
        expect(data.sections).toBeInstanceOf(Array)
        expect(data.sections.length).toBeGreaterThan(0)
      }
    })

    it('all cheatsheets respect character limits', () => {
      for (const filePath of cheatsheetFiles) {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
        
        // Check top-level limits
        expect(data.title.length).toBeLessThanOrEqual(80)
        expect(data.description.length).toBeLessThanOrEqual(150)
        
        // Check section/entry limits
        for (const section of data.sections) {
          expect(section.title.length).toBeLessThanOrEqual(100)
          for (const entry of section.entries) {
            expect(entry.anchor.length).toBeLessThanOrEqual(100)
            expect(entry.content.length).toBeLessThanOrEqual(150)
          }
        }
      }
    })
  })
})
