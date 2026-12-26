import { describe, it, expect } from 'vitest'

import {
  DEFAULT_ANCHOR_LABEL,
  DEFAULT_CONTENT_LABEL,
  resolveColumnLabels,
} from '../lib/column-labels.js'

const named = { anchorLabel: 'Command', contentLabel: 'Description' }

describe('resolveColumnLabels', () => {
  it('uses the defaults when neither the document nor the section names a column', () => {
    expect(DEFAULT_ANCHOR_LABEL).toBe('Anchor')
    expect(DEFAULT_CONTENT_LABEL).toBe('Content')
    expect(resolveColumnLabels({}, {})).toEqual({ anchorLabel: 'Anchor', contentLabel: 'Content' })
    expect(resolveColumnLabels({})).toEqual({ anchorLabel: 'Anchor', contentLabel: 'Content' })
  })

  it('uses the document names when the section has no override', () => {
    expect(resolveColumnLabels(named, { title: 'S' })).toEqual(named)
    expect(resolveColumnLabels(named)).toEqual(named)
  })

  it('uses both section names when the section overrides both', () => {
    expect(resolveColumnLabels(named, { anchorLabel: 'Key', contentLabel: 'Action' })).toEqual({
      anchorLabel: 'Key',
      contentLabel: 'Action',
    })
  })

  it('falls back on each name on its own when the section overrides only one', () => {
    expect(resolveColumnLabels(named, { anchorLabel: 'Key' })).toEqual({
      anchorLabel: 'Key',
      contentLabel: 'Description',
    })
    expect(resolveColumnLabels(named, { contentLabel: 'Action' })).toEqual({
      anchorLabel: 'Command',
      contentLabel: 'Action',
    })
  })

  it('falls back on the defaults when the document has no names', () => {
    expect(resolveColumnLabels({}, { anchorLabel: 'Key' })).toEqual({
      anchorLabel: 'Key',
      contentLabel: 'Content',
    })
    expect(resolveColumnLabels({}, { contentLabel: 'Action' })).toEqual({
      anchorLabel: 'Anchor',
      contentLabel: 'Action',
    })
  })

  it('treats an empty or non-string name as not set', () => {
    expect(resolveColumnLabels(named, { anchorLabel: '', contentLabel: 7 })).toEqual(named)
    expect(resolveColumnLabels({ anchorLabel: '', contentLabel: null }, {})).toEqual({
      anchorLabel: 'Anchor',
      contentLabel: 'Content',
    })
  })
})
