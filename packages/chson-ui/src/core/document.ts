import type { ChSONDocument, Section } from '@chson/schema'
import { resolveColumnLabels } from '@chson/schema/column-labels'

/**
 * Column names for a section, or for the document when no section is given.
 * Each name falls back on its own: section, then document, then 'Anchor' / 'Content'.
 */
export function getLabels(
  data: ChSONDocument,
  section?: Section,
): {
  anchorLabel: string
  contentLabel: string
} {
  return resolveColumnLabels(data, section)
}

export function getRetrievalDirection(
  data: ChSONDocument,
): NonNullable<ChSONDocument['retrievalDirection']> {
  return data.retrievalDirection ?? 'mechanism-to-meaning'
}
