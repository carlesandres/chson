import { describe, expect, it } from 'vitest'

import type { ChSONDocument, Section } from '@chson/schema'

import { getLabels, getRetrievalDirection } from './document'

function baseDoc(overrides: Partial<ChSONDocument> = {}): ChSONDocument {
  return {
    title: 'T',
    publicationDate: '2026-01-01' as ChSONDocument['publicationDate'],
    description: 'D',
    sections: [{ title: 'S', entries: [{ anchor: 'A', content: 'C' }] }],
    ...overrides,
  }
}

describe('core/document', () => {
  it('defaults labels', () => {
    expect(getLabels(baseDoc())).toEqual({ anchorLabel: 'Anchor', contentLabel: 'Content' })
  })

  it('uses the document labels when no section is given or the section has none', () => {
    const doc = baseDoc({ anchorLabel: 'Command', contentLabel: 'Description' })
    expect(getLabels(doc)).toEqual({ anchorLabel: 'Command', contentLabel: 'Description' })
    expect(getLabels(doc, doc.sections[0])).toEqual({ anchorLabel: 'Command', contentLabel: 'Description' })
  })

  it('lets a section override both labels, or each on its own', () => {
    const doc = baseDoc({ anchorLabel: 'Command', contentLabel: 'Description' })
    const section = (labels: Partial<Section>): Section => ({ ...doc.sections[0], ...labels })
    expect(getLabels(doc, section({ anchorLabel: 'Key', contentLabel: 'Action' }))).toEqual({
      anchorLabel: 'Key',
      contentLabel: 'Action',
    })
    expect(getLabels(doc, section({ anchorLabel: 'Key' }))).toEqual({
      anchorLabel: 'Key',
      contentLabel: 'Description',
    })
    expect(getLabels(doc, section({ contentLabel: 'Action' }))).toEqual({
      anchorLabel: 'Command',
      contentLabel: 'Action',
    })
  })

  it('falls back on the defaults when the document has no labels', () => {
    const doc = baseDoc()
    expect(getLabels(doc, { ...doc.sections[0], contentLabel: 'Action' })).toEqual({
      anchorLabel: 'Anchor',
      contentLabel: 'Action',
    })
  })

  it('defaults retrievalDirection', () => {
    expect(getRetrievalDirection(baseDoc())).toBe('mechanism-to-meaning')
  })
})
