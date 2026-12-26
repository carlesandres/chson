/**
 * The one rule for column names, shared by every renderer.
 *
 * Each name falls back on its own: the section's, then the document's, then the default.
 * A name counts as set only when it is a non-empty string.
 */

export declare const DEFAULT_ANCHOR_LABEL: "Anchor";
export declare const DEFAULT_CONTENT_LABEL: "Content";

export interface ColumnLabelSource {
  anchorLabel?: unknown;
  contentLabel?: unknown;
}

export declare function resolveColumnLabels(
  document: ColumnLabelSource,
  section?: ColumnLabelSource,
): { anchorLabel: string; contentLabel: string };
