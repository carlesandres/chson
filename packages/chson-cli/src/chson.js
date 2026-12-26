#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

// Import schema from workspace package
import schema from "@chson/schema" with { type: "json" };
import { resolveColumnLabels } from "@chson/schema/column-labels";

import { checkUpdated } from "./dates.js";
import { checkIntro } from "./intro.js";

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateDocument = ajv.compile(schema);
const isValidPublicationDate = ajv.compile(schema.properties.publicationDate);
const isValidUpdated = ajv.compile(schema.properties.updated);

function usage() {
  return [
    "ChSON CLI",
    "",
    "Usage:",
    "  chson validate <file-or-dir> [...more]",
    "  chson render markdown <file-or-dir> [...more] [--out <dir>]",
    "",
    "Notes:",
    "  - If a directory is provided, scans for *.chson.json recursively.",
    "  - render outputs 2-column Markdown tables.",
  ].join("\n");
}

function collectChsonFiles(inputPath) {
  const results = [];

  function walk(currentPath) {
    const stat = fs.statSync(currentPath);

    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(currentPath)) {
        walk(path.join(currentPath, entry));
      }
      return;
    }

    if (stat.isFile() && currentPath.endsWith(".chson.json")) {
      results.push(currentPath);
    }
  }

  walk(inputPath);
  return results;
}

function parseJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  try {
    return JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in ${filePath}: ${message}`);
  }
}

function escapeMarkdown(text) {
  return (
    String(text)
      .replaceAll("\\", "\\\\")
      .replaceAll("|", "\\|")
      // Docusaurus treats .md as MDX; escape braces/angles to avoid MDX expressions/JSX.
      .replaceAll("{", "&#123;")
      .replaceAll("}", "&#125;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll("\r\n", "\n")
      .replaceAll("\r", "\n")
      .replaceAll("\n", "<br/>")
  );
}

/**
 * Determines the format for a column based on formatHints and retrievalDirection.
 * @param {string|undefined} formatHint - Explicit format from formatHints
 * @param {boolean} isMechanism - Whether this column contains the mechanism (code)
 * @returns {"text" | "markdown" | "code"}
 */
function determineFormat(formatHint, isMechanism) {
  if (formatHint) {
    return formatHint;
  }
  return isMechanism ? "code" : "text";
}

/**
 * Escapes only markdown table special chars (preserves markdown syntax)
 * @param {string} text
 * @returns {string}
 */
function escapeMarkdownTableChars(text) {
  return String(text)
    .replaceAll("\\", "\\\\")
    .replaceAll("|", "\\|")
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replaceAll("\n", "<br/>");
}

/**
 * Renders text based on format type for CLI output
 * @param {string} text - The text to render
 * @param {"text" | "markdown" | "code"} format - The format type
 * @returns {string} - Escaped markdown table cell content
 */
function renderTextForCLI(text, format) {
  if (!text) return "";
  
  if (format === "code") {
    return `<pre>${escapeMarkdown(text)}</pre>`;
  }
  
  if (format === "markdown") {
    return escapeMarkdownTableChars(text);
  }
  
  return escapeMarkdown(text);
}

/**
 * Render ChSON format: entries with anchor, content, optional details/url
 * Applies <pre> formatting to mechanism column based on retrievalDirection
 */
function renderMarkdownTable(chson) {
  const lines = [];
  lines.push(`# ${escapeMarkdown(chson.title ?? "")}`);
  lines.push("");

  if (chson.version) {
    lines.push(`Version: ${escapeMarkdown(chson.version)}`);
  }
  if (chson.publicationDate) {
    lines.push(`Published: ${escapeMarkdown(chson.publicationDate)}`);
  }
  if (chson.updated) {
    lines.push(`Updated: ${escapeMarkdown(chson.updated)}`);
  }
  if (chson.description) {
    lines.push("");
    lines.push(escapeMarkdown(chson.description));
  }
  if (chson.retrievalDirection) {
    lines.push("");
    lines.push(
      `*Retrieval direction: ${escapeMarkdown(chson.retrievalDirection)}*`,
    );
  }
  if (chson.intro !== undefined) {
    // Checked by checkIntro before rendering: one paragraph of inline Markdown.
    lines.push("");
    lines.push(chson.intro.trim());
  }

  const retrievalDirection = chson.retrievalDirection ?? "mechanism-to-meaning";

  // Determine which column contains the mechanism (code) vs intent (text)
  // - mechanism-to-meaning: anchor is mechanism (code), content is meaning (text)
  // - intent-to-mechanism: anchor is intent (text), content is mechanism (code)
  const anchorIsMechanism = retrievalDirection === "mechanism-to-meaning";

  // Get format hints and determine formats
  const formatHints = chson.formatHints ?? {};
  const anchorFormat = determineFormat(
    formatHints.anchor,
    anchorIsMechanism
  );
  const contentFormat = determineFormat(
    formatHints.content,
    !anchorIsMechanism
  );

  const sections = Array.isArray(chson.sections) ? chson.sections : [];
  for (const section of sections) {
    lines.push("");
    lines.push(`## ${escapeMarkdown(section.title ?? "")}`);

    if (section.description) {
      lines.push("");
      lines.push(escapeMarkdown(section.description));
    }

    // Each column name falls back on its own: section, then document, then default.
    const { anchorLabel, contentLabel } = resolveColumnLabels(chson, section);
    lines.push("");
    lines.push(
      `| ${escapeMarkdown(anchorLabel)} | ${escapeMarkdown(contentLabel)} |`,
    );
    lines.push("| --- | --- |");

    const entries = Array.isArray(section.entries) ? section.entries : [];
    for (const entry of entries) {
      const anchor = entry.anchor ?? "";
      const content = entry.content ?? "";
      const details = entry.details ?? "";
      const url = entry.url ?? "";

      // Primary cells only (anchor | content).
      const anchorParts = [];
      if (anchor) anchorParts.push(renderTextForCLI(anchor, anchorFormat));

      const contentParts = [];
      if (content) contentParts.push(renderTextForCLI(content, contentFormat));

      // Attach details/url once: prefer content side; if content is code and
      // anchor is not, use anchor so code cells stay scannable. details is
      // markdown source — only neutralize table breakers (do not full-escape).
      const secondaryParts = [];
      if (details) {
        secondaryParts.push(escapeMarkdownTableChars(details));
      }
      if (url) {
        secondaryParts.push(`[Link](${escapeMarkdownTableChars(url)})`);
      }
      if (secondaryParts.length > 0) {
        const preferContent =
          contentFormat !== "code" || anchorFormat === "code";
        if (preferContent) {
          contentParts.push(...secondaryParts);
        } else {
          anchorParts.push(...secondaryParts);
        }
      }

      const lhs = anchorParts.join("<br>");
      const rhs = contentParts.join("<br>");

      lines.push(`| ${lhs} | ${rhs} |`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/**
 * Checks the intro, which JSON Schema alone cannot do.
 * @returns {{ instancePath: string, message: string }[]}
 */
function introErrors(data) {
  if (data === null || typeof data !== "object" || !("intro" in data)) {
    return [];
  }
  return checkIntro(data.intro).map((message) => ({
    instancePath: "/intro",
    message,
  }));
}

/**
 * Checks that `updated` is not earlier than `publicationDate`, which JSON Schema alone cannot do.
 * @returns {{ instancePath: string, message: string }[]}
 */
function updatedErrors(data) {
  if (data === null || typeof data !== "object" || !("updated" in data)) {
    return [];
  }
  // An invalid or missing date is a schema error; ordering it would only add noise.
  if (!isValidPublicationDate(data.publicationDate) || !isValidUpdated(data.updated)) {
    return [];
  }
  return checkUpdated(data.publicationDate, data.updated).map((message) => ({
    instancePath: "/updated",
    message,
  }));
}

/**
 * The checks JSON Schema alone cannot do, shared by validate and render.
 * @param {{ instancePath: string }[]} schemaErrors errors already found, if the schema was checked
 * @returns {{ instancePath: string, message: string }[]}
 */
function semanticErrors(data, schemaErrors = []) {
  const errors = [];
  // Schema errors on the intro (wrong type, empty) make the Markdown check moot.
  if (!schemaErrors.some((err) => err.instancePath === "/intro")) {
    errors.push(...introErrors(data));
  }
  errors.push(...updatedErrors(data));
  return errors;
}

function reportErrors(filePath, errors) {
  console.error(`✗ ${filePath}`);
  for (const err of errors) {
    console.error(`  - ${err.instancePath || "/"}: ${err.message}`);
  }
}

function validateFiles(filePaths) {
  let ok = true;
  for (const filePath of filePaths) {
    const data = parseJsonFile(filePath);
    const errors = validateDocument(data) ? [] : [...(validateDocument.errors ?? [])];
    errors.push(...semanticErrors(data, errors));

    if (errors.length > 0) {
      ok = false;
      reportErrors(filePath, errors);
    } else {
      console.log(`✓ ${filePath}`);
    }
  }

  return ok;
}

function writeRenderedMarkdown(outputDir, inputFilePath, markdown, baseDir) {
  if (!outputDir) {
    process.stdout.write(markdown);
    return;
  }

  const relativePath = path.relative(baseDir, inputFilePath);
  const relativeMarkdownPath = relativePath.replace(/\.chson\.json$/i, ".md");
  const outPath = path.join(outputDir, relativeMarkdownPath);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, markdown, "utf8");
  console.log(outPath);
}

function main(argv) {
  const [command, subcommand, ...rest] = argv;

  if (!command || command === "-h" || command === "--help") {
    console.log(usage());
    return 0;
  }

  if (command === "validate") {
    const inputs = [subcommand, ...rest].filter(Boolean);
    if (inputs.length === 0) {
      console.error(usage());
      return 2;
    }

    const files = [];
    for (const input of inputs) {
      if (!fs.existsSync(input)) {
        console.error(`Path not found: ${input}`);
        return 2;
      }
      const stat = fs.statSync(input);
      if (stat.isDirectory()) {
        files.push(...collectChsonFiles(input));
      } else {
        files.push(input);
      }
    }

    const ok = validateFiles(files);
    return ok ? 0 : 1;
  }

  if (command === "render") {
    if (subcommand !== "markdown") {
      console.error("Only supported: chson render markdown ...");
      return 2;
    }

    let outputDir;
    const inputs = [];

    for (let i = 0; i < rest.length; i++) {
      const arg = rest[i];
      if (arg === "--out") {
        outputDir = rest[i + 1];
        i++;
        continue;
      }
      inputs.push(arg);
    }

    if (inputs.length === 0) {
      console.error(usage());
      return 2;
    }

    const renderTargets = [];
    for (const input of inputs) {
      if (!fs.existsSync(input)) {
        console.error(`Path not found: ${input}`);
        return 2;
      }
      const stat = fs.statSync(input);
      if (stat.isDirectory()) {
        for (const filePath of collectChsonFiles(input)) {
          renderTargets.push({ filePath, baseDir: input });
        }
      } else {
        renderTargets.push({ filePath: input, baseDir: path.dirname(input) });
      }
    }

    // Run the checks the schema cannot do (intro, date order) before writing anything,
    // so a bad document never reaches the output.
    let ok = true;
    const documents = renderTargets.map((target) => {
      const chson = parseJsonFile(target.filePath);
      const errors = semanticErrors(chson);
      if (errors.length > 0) {
        ok = false;
        reportErrors(target.filePath, errors);
      }
      return { ...target, chson };
    });
    if (!ok) return 1;

    for (const { filePath, baseDir, chson } of documents) {
      const markdown = renderMarkdownTable(chson);
      writeRenderedMarkdown(outputDir, filePath, markdown, baseDir);
    }

    return 0;
  }

  console.error(usage());
  return 2;
}

process.exitCode = main(process.argv.slice(2));
