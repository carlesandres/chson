import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { inferColumnFormats } from '../../core/format';
import { getLabels } from '../../core/document';
import { getEntries, getSections } from '../../core/normalize';
import { hasEntryMore } from '../../core/entry-more';
import { EntryMorePopover } from '../primitives/entry-more-popover';
import { Markdown } from '../primitives/markdown';
import { cn } from '../utils/cn';
import { Card, CardContent, CardHeader, CardTitle } from '../../shadcn/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../shadcn/table';
import { Cell } from './_cell';
/** The HTML an intro may produce: one paragraph of text, inline code, strong, emphasis and links. */
const INTRO_ELEMENTS = ['p', 'code', 'strong', 'em', 'a'];
/**
 * Cheatsheet renderer: optional intro, then section cards with anchor | content | optional More (popover).
 * Each section shows its own column names when it sets them, else the document's.
 * The More column is omitted per section when no entry has details or a safe url.
 */
export function Cheatsheet({ data, className }) {
    const { anchorFormat, contentFormat } = inferColumnFormats(data);
    const sections = getSections(data);
    if (sections.length === 0)
        return _jsx("p", { className: className, children: "No sections found." });
    return (_jsxs("div", { className: cn('mt-6 grid grid-cols-1 gap-5', className), children: [data.intro?.trim() ? (_jsx(Markdown, { content: data.intro, allowedElements: INTRO_ELEMENTS, className: "max-w-prose text-base [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2" })) : null, sections.map((section, sectionIdx) => {
                const entries = getEntries(section);
                const { anchorLabel, contentLabel } = getLabels(data, section);
                const showMoreColumn = entries.some((entry) => hasEntryMore(entry.details, entry.url));
                return (_jsxs(Card, { className: "border-border/50 bg-card/70 shadow-sm", children: [_jsxs(CardHeader, { className: "pb-2", children: [_jsx(CardTitle, { className: "text-base font-semibold", children: section.title }), section.description && (_jsx("p", { className: "text-sm text-muted-foreground", children: section.description }))] }), _jsx(CardContent, { children: _jsx("div", { className: "w-full overflow-x-auto", children: _jsx("div", { className: "min-w-[640px]", children: _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { className: "w-[40%]", children: anchorLabel }), _jsx(TableHead, { children: contentLabel }), showMoreColumn ? (_jsx(TableHead, { className: "w-14", children: _jsx("span", { className: "sr-only", children: "More" }) })) : null] }) }), _jsx(TableBody, { children: entries.map((entry, entryIdx) => (_jsxs(TableRow, { children: [_jsx(TableCell, { className: cn('align-middle', anchorFormat === 'code' && 'p-0'), children: _jsx(Cell, { text: entry.anchor, format: anchorFormat }) }), _jsx(TableCell, { className: cn('align-middle', contentFormat === 'code' && 'p-0'), children: _jsx(Cell, { text: entry.content, format: contentFormat }) }), showMoreColumn ? (_jsx(TableCell, { className: "align-middle text-right", children: _jsx(EntryMorePopover, { details: entry.details, url: entry.url, label: entry.anchor }) })) : null] }, entryIdx))) })] }) }) }) })] }, sectionIdx));
            })] }));
}
