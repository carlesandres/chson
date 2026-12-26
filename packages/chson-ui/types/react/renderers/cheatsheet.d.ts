import type { ChSONDocument } from '@chson/schema';
export interface CheatsheetProps {
    data: ChSONDocument;
    className?: string;
}
/**
 * Cheatsheet renderer: optional intro, then section cards with anchor | content | optional More (popover).
 * Each section shows its own column names when it sets them, else the document's.
 * The More column is omitted per section when no entry has details or a safe url.
 */
export declare function Cheatsheet({ data, className }: CheatsheetProps): import("react/jsx-runtime").JSX.Element;
//# sourceMappingURL=cheatsheet.d.ts.map