/**
 * Converts rich clipboard HTML (from Gemini Enterprise, ChatGPT, Claude, etc.)
 * into clean Markdown and repairs known LLM/UI copy artifacts (such as Gemini's
 * "NaN." ordered-list export bug and "Export to Sheets" table chrome).
 */

interface HtmlElementNode {
  kind: "element";
  tag: string;
  attrs: Record<string, string>;
  children: HtmlAstNode[];
}

interface HtmlTextNode {
  kind: "text";
  value: string;
}

type HtmlAstNode = HtmlElementNode | HtmlTextNode;

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const IGNORED_TAGS = new Set([
  "head",
  "script",
  "style",
  "noscript",
  "svg",
  "button",
  "mat-icon",
  "mat-ripple",
]);

function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'",
    "&mdash;": "—",
    "&ndash;": "–",
    "&rarr;": "→",
    "&larr;": "←",
    "&harr;": "↔",
    "&times;": "×",
    "&middot;": "·",
    "&le;": "≤",
    "&ge;": "≥",
    "&ne;": "≠",
    "&approx;": "≈",
    "&hellip;": "...",
  };

  return input
    .replace(
      /&(?:nbsp|amp|lt|gt|quot|#39|apos|mdash|ndash|rarr|larr|harr|times|middot|le|ge|ne|approx|hellip);/gi,
      (m) => named[m.toLowerCase()] ?? m
    )
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match.at(1)?.toLowerCase();
    if (!name) continue;
    const val = match.at(2) ?? match.at(3) ?? match.at(4) ?? "";
    attrs[name] = decodeHtmlEntities(val);
  }
  return attrs;
}

function parseHtmlToAst(html: string): HtmlElementNode {
  const root: HtmlElementNode = {
    kind: "element",
    tag: "root",
    attrs: {},
    children: [],
  };
  const stack: HtmlElementNode[] = [root];

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "");

  const tokenRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const fullToken = match.at(0) ?? "";
    const tagNameRaw = match.at(1);
    const rawAttrs = match.at(2) ?? "";
    const textChunk = match.at(3);

    const currentParent = stack.at(stack.length - 1) ?? root;

    if (textChunk !== undefined) {
      currentParent.children.push({
        kind: "text",
        value: decodeHtmlEntities(textChunk),
      });
      continue;
    }

    if (!tagNameRaw) continue;
    const tag = tagNameRaw.toLowerCase();

    if (fullToken.startsWith("</")) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack.at(i)?.tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const selfClosing = VOID_TAGS.has(tag) || /\/\s*>$/.test(fullToken);
    const node: HtmlElementNode = {
      kind: "element",
      tag,
      attrs: parseAttributes(rawAttrs),
      children: [],
    };
    currentParent.children.push(node);

    if (!selfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function getRawTextContent(node: HtmlAstNode): string {
  if (node.kind === "text") return node.value;
  if (IGNORED_TAGS.has(node.tag)) return "";
  if (node.tag === "br") return "\n";
  return node.children.map(getRawTextContent).join("");
}

function findLatexAnnotation(node: HtmlElementNode): {
  latex: string;
  display: boolean;
} | null {
  const directAttr =
    node.attrs["data-math"] ??
    node.attrs["data-latex"] ??
    node.attrs["data-tex"];
  const cls = (node.attrs["class"] ?? "").toLowerCase();
  const isDisplayHint =
    cls.includes("katex-display") ||
    cls.includes("math-display") ||
    cls.includes("display-math") ||
    node.attrs["display"] === "block";

  if (directAttr && directAttr.trim()) {
    return { latex: directAttr.trim(), display: isDisplayHint };
  }

  if (
    node.tag === "annotation" &&
    (node.attrs["encoding"] ?? "").includes("tex")
  ) {
    const tex = getRawTextContent(node).trim();
    if (tex) return { latex: tex, display: isDisplayHint };
  }

  if (
    cls.includes("katex") ||
    cls.includes("math") ||
    node.tag === "math" ||
    node.tag === "mjx-container"
  ) {
    const stack: HtmlAstNode[] = [...node.children];
    while (stack.length > 0) {
      const curr = stack.shift()!;
      if (curr.kind === "element") {
        const subAttr =
          curr.attrs["data-math"] ??
          curr.attrs["data-latex"] ??
          curr.attrs["data-tex"];
        if (subAttr && subAttr.trim()) {
          return { latex: subAttr.trim(), display: isDisplayHint };
        }
        if (
          curr.tag === "annotation" &&
          (curr.attrs["encoding"] ?? "").includes("tex")
        ) {
          const tex = getRawTextContent(curr).trim();
          if (tex) {
            return { latex: tex, display: isDisplayHint };
          }
        }
        stack.push(...curr.children);
      }
    }
  }

  return null;
}

function hasBoldInlineStyle(attrs: Record<string, string>): boolean {
  const style = attrs["style"] ?? "";
  return /font-weight\s*:\s*(?:bold|bolder|[6-9]00)\b/i.test(style);
}

function hasItalicInlineStyle(attrs: Record<string, string>): boolean {
  const style = attrs["style"] ?? "";
  return /font-style\s*:\s*italic\b/i.test(style);
}

function wrapInlineMarker(content: string, marker: string): string {
  if (!content.trim()) return content;
  const leadMatch = content.match(/^\s*/);
  const trailMatch = content.match(/\s*$/);
  const lead = leadMatch?.at(0) ?? "";
  const trail = trailMatch?.at(0) ?? "";
  const core = content.slice(lead.length, content.length - trail.length);
  if (!core) return content;
  if (core.startsWith(marker) && core.endsWith(marker)) {
    return content;
  }
  return `${lead}${marker}${core}${marker}${trail}`;
}

interface SerializeContext {
  listDepth: number;
  inPre: boolean;
  inHeading: boolean;
  inTable: boolean;
}

function serializeTable(tableEl: HtmlElementNode, ctx: SerializeContext): string {
  const rows: string[][] = [];

  function collectRows(el: HtmlElementNode) {
    if (el.tag === "tr") {
      const cells: string[] = [];
      for (const child of el.children) {
        if (
          child.kind === "element" &&
          (child.tag === "th" || child.tag === "td")
        ) {
          const cellText = serializeChildren(child.children, {
            ...ctx,
            inTable: true,
          })
            .replace(/\s*\n+\s*/g, " ")
            .replace(/\|/g, "/")
            .replace(/\s{2,}/g, " ")
            .trim();
          cells.push(cellText);
        }
      }
      if (cells.length > 0 && cells.some((c) => c.length > 0)) {
        rows.push(cells);
      }
      return;
    }
    for (const child of el.children) {
      if (child.kind === "element") {
        collectRows(child);
      }
    }
  }

  collectRows(tableEl);
  if (rows.length === 0) return "";

  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount === 0) return "";

  const padRow = (row: string[]) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };

  const header = padRow(rows.at(0) ?? []);
  const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = rows.slice(1).map(padRow);

  return `\n\n${[header, sep, ...body].join("\n")}\n\n`;
}

function serializeListItem(
  li: HtmlElementNode,
  prefix: string,
  ctx: SerializeContext
): string {
  const indent = "  ".repeat(ctx.listDepth);
  const paragraphSegments: string[] = [];
  let inlineBuffer = "";
  const nestedBlocks: string[] = [];

  const flushInlineBuffer = () => {
    const cleaned = inlineBuffer.replace(/[ \t]+\n/g, "\n").trim();
    if (cleaned) {
      paragraphSegments.push(cleaned);
    }
    inlineBuffer = "";
  };

  for (const child of li.children) {
    if (
      child.kind === "element" &&
      (child.tag === "ul" || child.tag === "ol")
    ) {
      flushInlineBuffer();
      const nested = serializeNode(child, {
        ...ctx,
        listDepth: ctx.listDepth + 1,
      }).trimEnd();
      if (nested.trim()) {
        nestedBlocks.push(nested.replace(/^\n+/, ""));
      }
    } else if (child.kind === "element" && child.tag === "p") {
      flushInlineBuffer();
      const pText = serializeChildren(child.children, ctx).trim();
      if (pText) {
        paragraphSegments.push(pText);
      }
    } else {
      const part = serializeNode(child, ctx);
      if (part) {
        inlineBuffer += part;
      }
    }
  }
  flushInlineBuffer();

  if (paragraphSegments.length === 0 && nestedBlocks.length === 0) return "";

  const contIndent = `${indent}${" ".repeat(prefix.length)}`;
  const allItemLines: string[] = [];

  paragraphSegments.forEach((seg, segIdx) => {
    const segLines = seg
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    segLines.forEach((line, lineIdx) => {
      if (segIdx === 0 && lineIdx === 0) {
        allItemLines.push(`${indent}${prefix}${line}`);
      } else {
        allItemLines.push(`${contIndent}${line}`);
      }
    });
  });

  if (allItemLines.length === 0) {
    allItemLines.push(`${indent}${prefix}`);
  }

  const combined = [...allItemLines, ...nestedBlocks].join("\n");
  return `${combined}\n`;
}

function serializeChildren(
  children: HtmlAstNode[],
  ctx: SerializeContext
): string {
  return children.map((c) => serializeNode(c, ctx)).join("");
}

function serializeNode(node: HtmlAstNode, ctx: SerializeContext): string {
  if (node.kind === "text") {
    if (ctx.inPre) return node.value;
    return node.value.replace(/[ \t\r\n]+/g, " ");
  }

  const { tag, attrs, children } = node;
  if (IGNORED_TAGS.has(tag)) return "";

  const cls = (attrs["class"] ?? "").toLowerCase();
  if (
    cls.includes("katex-html") ||
    cls.includes("copy-button") ||
    cls.includes("code-header") ||
    cls.includes("table-footer") ||
    cls.includes("export-sheets") ||
    cls.includes("action-bar") ||
    attrs["aria-hidden"] === "true"
  ) {
    const texCheck = findLatexAnnotation(node);
    if (!texCheck) return "";
  }

  const latexHit = findLatexAnnotation(node);
  if (latexHit) {
    if (latexHit.display && !ctx.inTable) {
      return `\n\n$$\n${latexHit.latex}\n$$\n\n`;
    }
    return `$${latexHit.latex}$`;
  }

  if (tag === "br") {
    return ctx.inTable ? " " : "\n";
  }

  if (tag === "hr") {
    return "\n\n---\n\n";
  }

  if (/^h[1-6]$/.test(tag)) {
    const level = Math.min(4, Math.max(2, Number.parseInt(tag.slice(1), 10)));
    const hashes = "#".repeat(level === 2 ? 3 : level);
    const inner = serializeChildren(children, { ...ctx, inHeading: true })
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
    if (!inner) return "";
    return `\n\n${hashes} ${inner}\n\n`;
  }

  if (tag === "strong" || tag === "b" || hasBoldInlineStyle(attrs)) {
    const inner = serializeChildren(children, ctx);
    if (ctx.inHeading) return inner;
    return wrapInlineMarker(inner, "**");
  }

  if (tag === "em" || tag === "i" || hasItalicInlineStyle(attrs)) {
    const inner = serializeChildren(children, ctx);
    return wrapInlineMarker(inner, "*");
  }

  if (tag === "pre") {
    const codeChild = children.find(
      (c): c is HtmlElementNode => c.kind === "element" && c.tag === "code"
    );
    const target = codeChild ?? node;
    const langMatch = (target.attrs["class"] ?? "").match(
      /language-([a-zA-Z0-9_-]+)/
    );
    const lang = langMatch?.at(1) ?? "";
    const rawCode = getRawTextContent(target).replace(/\r\n/g, "\n").trim();
    if (!rawCode) return "";

    if (
      /^===NODE:/i.test(rawCode) ||
      /^:::visual\b/i.test(rawCode) ||
      /^---(?:GK|BODY|TWIST|QUESTION)/i.test(rawCode)
    ) {
      return `\n\n${rawCode}\n\n`;
    }

    return `\n\n\`\`\`${lang}\n${rawCode}\n\`\`\`\n\n`;
  }

  if (tag === "code") {
    if (ctx.inPre) return getRawTextContent(node);
    const raw = getRawTextContent(node).replace(/\s+/g, " ").trim();
    if (!raw) return "";
    return `\`${raw}\``;
  }

  if (tag === "ul") {
    const items = children
      .filter((c): c is HtmlElementNode => c.kind === "element" && c.tag === "li")
      .map((li) => serializeListItem(li, "- ", ctx))
      .filter(Boolean)
      .join("");
    if (!items) return "";
    return ctx.listDepth === 0 ? `\n\n${items}\n` : `\n${items}`;
  }

  if (tag === "ol") {
    const rawStart = (attrs["start"] ?? "").trim();
    const parsedStart = rawStart ? Number.parseInt(rawStart, 10) : 1;
    const startNum =
      Number.isFinite(parsedStart) && parsedStart > 0 ? parsedStart : 1;
    const liNodes = children.filter(
      (c): c is HtmlElementNode => c.kind === "element" && c.tag === "li"
    );
    const items = liNodes
      .map((li, idx) => serializeListItem(li, `${startNum + idx}. `, ctx))
      .filter(Boolean)
      .join("");
    if (!items) return "";
    return ctx.listDepth === 0 ? `\n\n${items}\n` : `\n${items}`;
  }

  if (tag === "table") {
    return serializeTable(node, ctx);
  }

  if (tag === "blockquote") {
    const inner = serializeChildren(children, ctx).trim();
    if (!inner) return "";
    const quoted = inner
      .split(/\r?\n/)
      .map((l) => `> ${l.trim()}`)
      .join("\n");
    return `\n\n${quoted}\n\n`;
  }

  if (tag === "p" || tag === "div" || tag === "section" || tag === "article") {
    const inner = serializeChildren(children, ctx);
    if (!inner.trim()) return "";
    if (tag === "p") {
      return ctx.inTable ? `${inner.trim()} ` : `\n\n${inner.trim()}\n\n`;
    }
    const hasBlockKids = children.some(
      (c) =>
        c.kind === "element" &&
        /^(?:p|div|ul|ol|table|pre|blockquote|h[1-6]|hr|section|article)$/.test(
          c.tag
        )
    );
    if (ctx.inTable) {
      return `${inner.trim()} `;
    }
    return hasBlockKids ? inner : `\n${inner.trim()}\n`;
  }

  return serializeChildren(children, ctx);
}

/**
 * Repairs Gemini Enterprise's native "Copy" button bug where `<ol>` items
 * without a `start` attribute export as `NaN. Step...`, restoring sequential
 * `1.`, `2.`, `3.` numbering per section.
 */
export function repairBrokenOrderedMarkers(markdown: string): string {
  if (!markdown || !/NaN[.)]\s/.test(markdown)) return markdown;

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let counter = 0;
  let inMathBlock = false;
  let inCodeFence = false;

  const repaired = lines.map((line) => {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      return line;
    }
    if (inCodeFence) return line;

    if (trimmed.startsWith("\$\$")) {
      if (!(trimmed.length > 4 && trimmed.endsWith("\$\$"))) {
        inMathBlock = !inMathBlock;
      }
      return line;
    }
    if (inMathBlock) return line;

    const nanMatch = line.match(/^([ \t]*)NaN([.)]\s+)(.*)$/);
    if (nanMatch) {
      counter += 1;
      const indent = nanMatch.at(1) ?? "";
      const punct = nanMatch.at(2) ?? ". ";
      const rest = nanMatch.at(3) ?? "";
      return `${indent}${counter}${punct}${rest}`;
    }

    if (
      /^#{1,6}\s+/.test(trimmed) ||
      /^===(?:NODE|END_NODE)/i.test(trimmed) ||
      /^---(?:GK|BODY|TWIST|QUESTION|CHECK)/i.test(trimmed) ||
      trimmed.startsWith(":::visual")
    ) {
      counter = 0;
    }

    return line;
  });

  return repaired.join("\n");
}

export function cleanGeminiUiArtifacts(markdown: string): string {
  return repairBrokenOrderedMarkers(markdown)
    .replace(/^[ \t]*Export to Sheets[ \t]*$/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function htmlToMarkdown(html: string): string {
  if (!html || !html.trim()) return "";

  const ast = parseHtmlToAst(html);
  const rawMd = serializeChildren(ast.children, {
    listDepth: 0,
    inPre: false,
    inHeading: false,
    inTable: false,
  });

  const normalized = rawMd
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/:::visual\s+\{/gi, ":::visual\n{")
    .replace(/\}\s+:::/g, "}\n:::")
    .trim();

  return cleanGeminiUiArtifacts(normalized);
}

export function resolvePastedStage2Input(params: {
  html: string;
  plainText: string;
}): { text: string; usedRichHtml: boolean } {
  const { html, plainText } = params;
  const trimmedHtml = html?.trim() ?? "";
  const cleanedPlain = cleanGeminiUiArtifacts(plainText ?? "");

  if (!trimmedHtml) {
    return {
      text: cleanedPlain,
      usedRichHtml: cleanedPlain !== (plainText ?? "").trim(),
    };
  }

  const plainHasBold = /\*\*[^*\n]+\*\*/.test(cleanedPlain);
  const plainHasHeadings = /^#{1,6}\s+\S/m.test(cleanedPlain);
  const plainHasLists = /^\s*(?:[-*]\s+|\d+\.\s+)/m.test(cleanedPlain);
  const plainHasTable = /^\|.+\|\s*\n\|[-:\s|]+\|/m.test(cleanedPlain);
  if (
    plainHasBold &&
    (plainHasHeadings || plainHasLists || plainHasTable)
  ) {
    return {
      text: cleanedPlain,
      usedRichHtml: cleanedPlain !== (plainText ?? "").trim(),
    };
  }

  const htmlHasRichTags =
    /<(?:strong|b|em|i|h[1-6]|ul|ol|li|table|pre|code|blockquote|math|annotation)\b/i.test(
      trimmedHtml
    ) || /font-weight\s*:\s*(?:bold|bolder|[6-9]00)/i.test(trimmedHtml);

  if (!htmlHasRichTags) {
    return { text: cleanedPlain, usedRichHtml: false };
  }

  const converted = htmlToMarkdown(trimmedHtml);
  if (!converted) {
    return { text: cleanedPlain, usedRichHtml: false };
  }

  return { text: converted, usedRichHtml: true };
}