/**
 * Converts rich clipboard HTML (from Gemini Enterprise, ChatGPT, Claude, etc.)
 * into clean Markdown so bolding, headings, nested/spaced lists, code blocks,
 * tables, and LaTeX equations survive pasting into a <textarea>.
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
            .replace(/\|/g, "\\|")
            .trim();
          cells.push(cellText);
        }
      }
      if (cells.length > 0) {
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
  const inlineParts: string[] = [];
  const nestedBlocks: string[] = [];

  for (const child of li.children) {
    if (
      child.kind === "element" &&
      (child.tag === "ul" || child.tag === "ol")
    ) {
      const nested = serializeNode(child, {
        ...ctx,
        listDepth: ctx.listDepth + 1,
      }).trimEnd();
      if (nested.trim()) {
        nestedBlocks.push(nested.replace(/^\n+/, ""));
      }
    } else if (child.kind === "element" && child.tag === "p") {
      const pText = serializeChildren(child.children, ctx).trim();
      if (pText) {
        inlineParts.push(pText);
      }
    } else {
      const part = serializeNode(child, ctx);
      if (part) {
        inlineParts.push(part);
      }
    }
  }

  const normalizedParagraphs = inlineParts
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

  if (!normalizedParagraphs && nestedBlocks.length === 0) return "";

  const lines = normalizedParagraphs ? normalizedParagraphs.split("\n") : [""];
  const firstLine = `${indent}${prefix}${lines.at(0)?.trim() ?? ""}`;
  const contIndent = `${indent}${" ".repeat(prefix.length)}`;
  const restLines = lines
    .slice(1)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `${contIndent}${l}`);

  const combined = [firstLine, ...restLines, ...nestedBlocks].join("\n");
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
    attrs["aria-hidden"] === "true"
  ) {
    const texCheck = findLatexAnnotation(node);
    if (!texCheck) return "";
  }

  const latexHit = findLatexAnnotation(node);
  if (latexHit) {
    if (latexHit.display) {
      return `\n\n$$\n${latexHit.latex}\n$$\n\n`;
    }
    return `$${latexHit.latex}$`;
  }

  if (tag === "br") {
    return "\n";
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

  if (tag === "em" || tag === "i") {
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
    const startAttr = Number.parseInt(attrs["start"] ?? "1", 10);
    const startNum = Number.isFinite(startAttr) && startAttr > 0 ? startAttr : 1;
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
      return `\n\n${inner.trim()}\n\n`;
    }
    const hasBlockKids = children.some(
      (c) =>
        c.kind === "element" &&
        /^(?:p|div|ul|ol|table|pre|blockquote|h[1-6]|hr|section|article)$/.test(
          c.tag
        )
    );
    return hasBlockKids ? inner : `\n${inner.trim()}\n`;
  }

  return serializeChildren(children, ctx);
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

  return rawMd
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/:::visual\s+\{/gi, ":::visual\n{")
    .replace(/\}\s+:::/g, "}\n:::")
    .trim();
}

export function resolvePastedStage2Input(params: {
  html: string;
  plainText: string;
}): { text: string; usedRichHtml: boolean } {
  const { html, plainText } = params;
  const trimmedHtml = html?.trim() ?? "";
  const trimmedPlain = plainText ?? "";

  if (!trimmedHtml) {
    return { text: trimmedPlain, usedRichHtml: false };
  }

  const plainHasBold = /\*\*[^*\n]+\*\*/.test(trimmedPlain);
  const plainHasHeadings = /^#{1,6}\s+\S/m.test(trimmedPlain);
  const plainHasLists = /^\s*(?:[-*]\s+|\d+\.\s+)/m.test(trimmedPlain);
  if (plainHasBold && (plainHasHeadings || plainHasLists)) {
    return { text: trimmedPlain, usedRichHtml: false };
  }

  const htmlHasRichTags =
    /<(?:strong|b|h[1-6]|ul|ol|li|table|pre|code|blockquote|math|annotation)\b/i.test(
      trimmedHtml
    ) || /font-weight\s*:\s*(?:bold|bolder|[6-9]00)/i.test(trimmedHtml);

  if (!htmlHasRichTags) {
    return { text: trimmedPlain, usedRichHtml: false };
  }

  const converted = htmlToMarkdown(trimmedHtml);
  if (!converted) {
    return { text: trimmedPlain, usedRichHtml: false };
  }

  return { text: converted, usedRichHtml: true };
}