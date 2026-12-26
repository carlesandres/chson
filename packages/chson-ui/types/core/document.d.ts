import type { ChSONDocument, Section } from '@chson/schema';
/**
 * Column names for a section, or for the document when no section is given.
 * Each name falls back on its own: section, then document, then 'Anchor' / 'Content'.
 */
export declare function getLabels(data: ChSONDocument, section?: Section): {
    anchorLabel: string;
    contentLabel: string;
};
export declare function getRetrievalDirection(data: ChSONDocument): NonNullable<ChSONDocument['retrievalDirection']>;
//# sourceMappingURL=document.d.ts.map