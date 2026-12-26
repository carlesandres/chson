/**
 * The one rule for column names, shared by every renderer.
 *
 * Each name falls back on its own: the section's, then the document's, then the default.
 * A name counts as set only when it is a non-empty string.
 */

export const DEFAULT_ANCHOR_LABEL = "Anchor";
export const DEFAULT_CONTENT_LABEL = "Content";

function firstSet(...names) {
  return names.find((name) => typeof name === "string" && name !== "");
}

/**
 * @param {{ anchorLabel?: unknown, contentLabel?: unknown }} document
 * @param {{ anchorLabel?: unknown, contentLabel?: unknown }} [section]
 * @returns {{ anchorLabel: string, contentLabel: string }}
 */
export function resolveColumnLabels(document, section) {
  return {
    anchorLabel:
      firstSet(section?.anchorLabel, document?.anchorLabel) ?? DEFAULT_ANCHOR_LABEL,
    contentLabel:
      firstSet(section?.contentLabel, document?.contentLabel) ?? DEFAULT_CONTENT_LABEL,
  };
}
