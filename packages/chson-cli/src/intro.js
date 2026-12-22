import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { toString } from "mdast-util-to-string";
import { gfm } from "micromark-extension-gfm";

/** Most visible characters (graphemes) an intro may have. A first guess (ADR 003). */
export const INTRO_MAX_VISIBLE_CHARACTERS = 300;

const INLINE_TYPES = new Set(["text", "inlineCode", "strong", "emphasis", "link"]);
const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const NODE_NAMES = {
  blockquote: "a blockquote",
  break: "a hard line break",
  code: "a code block",
  definition: "a reference link definition ([name]: url)",
  delete: "strikethrough",
  footnoteDefinition: "a footnote",
  footnoteReference: "a footnote",
  heading: "a heading",
  html: "HTML",
  image: "an image",
  imageReference: "an image",
  linkReference: "a reference link ([text][name])",
  list: "a list",
  table: "a table",
  thematicBreak: "a horizontal rule (---)",
};

/**
 * Parses an intro the way the website parses its Markdown cheatsheets.
 * @param {string} intro
 */
export function parseIntro(intro) {
  return fromMarkdown(intro, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  });
}

/**
 * Counts the graphemes of the rendered text, with whitespace collapsed and trimmed.
 * @param {import("mdast").Root} tree
 */
export function countVisibleCharacters(tree) {
  const text = toString(tree).replace(/\s+/g, " ").trim();
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return [...segmenter.segment(text)].length;
}

function isAllowedLink(url) {
  try {
    return LINK_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

/**
 * Checks an intro against the rule in ADR 003.
 * @param {unknown} intro
 * @returns {string[]} problems, empty when the intro is valid
 */
export function checkIntro(intro) {
  if (typeof intro !== "string") return ["must be string"];

  const tree = parseIntro(intro);
  const problems = [];
  const report = (problem) => {
    if (!problems.includes(problem)) problems.push(problem);
  };
  const reportNode = (node) => report(`must not contain ${NODE_NAMES[node.type] ?? node.type}`);

  const walkInline = (node) => {
    if (!INLINE_TYPES.has(node.type)) {
      reportNode(node);
      return;
    }
    if (node.type === "link" && !isAllowedLink(node.url)) {
      report(`link must use http, https or mailto, found "${node.url}"`);
    }
    for (const child of node.children ?? []) walkInline(child);
  };

  const paragraphs = tree.children.filter((node) => node.type === "paragraph");
  for (const node of tree.children) {
    if (node.type === "paragraph") {
      for (const child of node.children) walkInline(child);
    } else {
      reportNode(node);
    }
  }

  if (tree.children.length === 0) {
    report("must not be blank");
  } else if (paragraphs.length > 1) {
    report(`must be a single paragraph, found ${paragraphs.length}`);
  }

  const count = countVisibleCharacters(tree);
  if (count > INTRO_MAX_VISIBLE_CHARACTERS) {
    report(
      `must have at most ${INTRO_MAX_VISIBLE_CHARACTERS} visible characters, found ${count}`,
    );
  }

  return problems;
}
