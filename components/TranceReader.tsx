import React from "react";
import katex from "katex";
import { parseStoryBlocks } from "@/lib/reader-engine";

export interface InlineToken {
  kind: "text" | "bold" | "italic" | "code" | "math" | "display_math";
  value: string;
}

const LATEX_SYMBOL_ENTRIES: Array<[string, string]> = [
  ["\\Leftrightarrow", "⇔"],
  ["\\leftrightarrow", "↔"],
  ["\\Rightarrow", "⇒"],
  ["\\rightarrow", "→"],
  ["\\leftarrow", "←"],
  ["\\subseteq", "⊆"],
  ["\\subset", "⊂"],
  ["\\varepsilon", "ε"],
  ["\\epsilon", "ε"],
  ["\\approx", "≈"],
  ["\\notin", "∉"],
  ["\\alpha", "α"],
  ["\\beta", "β"],
  ["\\gamma", "γ"],
  ["\\Gamma", "Γ"],
  ["\\delta", "δ"],
  ["\\Delta", "Δ"],
  ["\\theta", "θ"],
  ["\\Theta", "Θ"],
  ["\\lambda", "λ"],
  ["\\Lambda", "Λ"],
  ["\\sigma", "σ"],
  ["\\Sigma", "Σ"],
  ["\\omega", "ω"],
  ["\\Omega", "Ω"],
  ["\\nabla", "∇"],
  ["\\partial", "∂"],
  ["\\infty", "∞"],
  ["\\times", "×"],
  ["\\cdot", "·"],
  ["\\ldots", "..."],
  ["\\cdots", "⋯"],
  ["\\dots", "..."],
  ["\\lceil", "⌈"],
  ["\\rceil", "⌉"],
  ["\\lfloor", "⌊"],
  ["\\rfloor", "⌋"],
  ["\\quad", "  "],
  ["\\qquad", "    "],
  ["\\softmax", "softmax"],
  ["\\leq", "≤"],
  ["\\geq", "≥"],
  ["\\neq", "≠"],
  ["\\eta", "η"],
  ["\\mu", "μ"],
  ["\\pi", "π"],
  ["\\Pi", "Π"],
  ["\\rho", "ρ"],
  ["\\tau", "τ"],
  ["\\phi", "φ"],
  ["\\Phi", "Φ"],
  ["\\sum", "∑"],
  ["\\prod", "∏"],
  ["\\int", "∫"],
  ["\\log", "log"],
  ["\\exp", "exp"],
  ["\\max", "max"],
  ["\\min", "min"],
  ["\\sin", "sin"],
  ["\\cos", "cos"],
  ["\\le", "≤"],
  ["\\ge", "≥"],
  ["\\ne", "≠"],
  ["\\ll", "≪"],
  ["\\gg", "≫"],
  ["\\pm", "±"],
  ["\\mp", "∓"],
  ["\\to", "→"],
  ["\\in", "∈"],
  ["\\ln", "ln"],
];

function readBalancedGroup(
  str: string,
  openBraceIdx: number
): { content: string; endIdx: number } | null {
  if (str.at(openBraceIdx) !== "{") return null;
  let depth = 0;
  for (let i = openBraceIdx; i < str.length; i++) {
    const ch = str.at(i);
    if (ch === "\\" && i + 1 < str.length) {
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return { content: str.slice(openBraceIdx + 1, i), endIdx: i + 1 };
      }
    }
  }
  return null;
}

function unwrapBalancedCommands(input: string): string {
  let out = input;
  const cmdRe =
    /\\(text|mathrm|mathbf|mathcal|textbf|textit|boldsymbol|operatorname|sqrt|frac)(?![a-zA-Z])\s*\{/;

  for (let guard = 0; guard < 40; guard++) {
    const match = cmdRe.exec(out);
    if (!match) break;
    const cmd = match.at(1) ?? "";
    const firstBrace = match.index + match[0].length - 1;
    const arg1 = readBalancedGroup(out, firstBrace);
    if (!arg1) break;

    if (cmd === "frac") {
      let nextIdx = arg1.endIdx;
      while (nextIdx < out.length && /\s/.test(out.at(nextIdx) ?? "")) {
        nextIdx++;
      }
      const arg2 = readBalancedGroup(out, nextIdx);
      if (!arg2) break;
      out =
        out.slice(0, match.index) +
        `(${arg1.content})/(${arg2.content})` +
        out.slice(arg2.endIdx);
    } else if (cmd === "sqrt") {
      out =
        out.slice(0, match.index) +
        `√(${arg1.content})` +
        out.slice(arg1.endIdx);
    } else {
      out =
        out.slice(0, match.index) + arg1.content + out.slice(arg1.endIdx);
    }
  }

  return out;
}

/**
 * Clean human-readable fallback serializer for LaTeX expressions (and unit tests).
 * Uses balanced-brace unwrapping and whole-command boundaries so `\left(` never collides with `\le`.
 */
export function humanizeLatexString(rawLatex: string): string {
  let out = rawLatex.trim();

  out = out.replace(
    /\\(?:left|right|[bB]igg?)\s*([()[\]|.]|\\[{}])/g,
    (_, d: string) => (d.startsWith("\\") ? d.slice(1) : d === "." ? "" : d)
  );
  out = out.replace(/\\(?:left|right|[bB]igg?)(?![a-zA-Z])/g, "");

  out = unwrapBalancedCommands(out);

  for (const [cmd, sym] of LATEX_SYMBOL_ENTRIES) {
    const escapedCmd = cmd.replace(/\\/g, "\\\\");
    const cmdRe = new RegExp(`${escapedCmd}(?![a-zA-Z])`, "g");
    out = out.replace(cmdRe, sym);
  }

  out = out.replace(/\\[,;!: ]/g, " ");
  out = out.replace(/\\([{}%_&#])/g, "$1");
  out = out.replace(/\\([a-zA-Z]+)/g, "$1");
  return out.replace(/ {2,}/g, " ").trim();
}

function renderKatexMath(
  rawLatex: string,
  displayMode: boolean
): React.ReactNode {
  const cleanedLatex = rawLatex.trim();
  if (!cleanedLatex) return null;

  try {
    const html = katex.renderToString(cleanedLatex, {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });

    if (displayMode) {
      return (
        <span
          data-no-card-swipe="true"
          className="my-3.5 px-4 py-3.5 rounded-2xl border block text-center overflow-x-auto"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    return (
      <span
        className="inline-block align-baseline mx-0.5"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return <span>{humanizeLatexString(cleanedLatex)}</span>;
  }
}

export function tokenizeInlineFormatting(text: string): InlineToken[] {
  const normalized = text.replace(/\\\*([^\s*][^*\n]*?)\\\*/g, "*$1*");
  const parts = normalized.split(
    /(\$\$[\s\S]+?\$\$|`[^`]+`|\*\*(?:[^*]|\*(?!\*))+\*\*|\$[^$\n]+\$|\*(?!\s)[^*\n]+?(?<!\s)\*)/g
  );
  const tokens: InlineToken[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
      tokens.push({ kind: "display_math", value: part.slice(2, -2) });
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      tokens.push({ kind: "code", value: part.slice(1, -1) });
    } else if (
      part.startsWith("**") &&
      part.endsWith("**") &&
      part.length > 4
    ) {
      tokens.push({ kind: "bold", value: part.slice(2, -2) });
    } else if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      tokens.push({ kind: "math", value: part.slice(1, -1) });
    } else if (
      part.startsWith("*") &&
      part.endsWith("*") &&
      !part.startsWith("**") &&
      part.length >= 3
    ) {
      tokens.push({ kind: "italic", value: part.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", value: part });
    }
  }

  return tokens;
}

export function renderInlineBold(
  text: string,
  options?: { inTableCell?: boolean; insideBold?: boolean }
): React.ReactNode {
  const inTable = Boolean(options?.inTableCell);
  return tokenizeInlineFormatting(text).map((tok, idx) => {
    if (tok.kind === "display_math") {
      return (
        <React.Fragment key={idx}>
          {renderKatexMath(tok.value, !inTable)}
        </React.Fragment>
      );
    }
    if (tok.kind === "bold") {
      return (
        <strong
          key={idx}
          className="font-bold"
          style={
            inTable
              ? { color: "var(--text-body)" }
              : { color: "var(--heading-orange)" }
          }
        >
          {renderInlineBold(tok.value, { ...options, insideBold: true })}
        </strong>
      );
    }
    if (tok.kind === "italic") {
      return (
        <em
          key={idx}
          className="italic"
          style={
            options?.insideBold
              ? undefined
              : { color: inTable ? "var(--text-muted)" : "var(--text-body)" }
          }
        >
          {renderInlineBold(tok.value, options)}
        </em>
      );
    }
    if (tok.kind === "code") {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md border text-[0.86em] font-mono whitespace-nowrap"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-body)",
          }}
        >
          {tok.value}
        </code>
      );
    }
    if (tok.kind === "math") {
      return (
        <span
          key={idx}
          style={
            options?.insideBold ? { color: "var(--text-body)" } : undefined
          }
        >
          {renderKatexMath(tok.value, false)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });
}

function parseMarkdownTable(
  lines: string[]
): { headers: string[]; rows: string[][] } | null {
  if (lines.length < 2) return null;
  const splitRow = (row: string) =>
    row
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const firstLine = lines.at(0);
  const secondLine = lines.at(1);
  if (!firstLine || !secondLine) return null;

  const secondCells = splitRow(secondLine);
  const hasSeparatorRow =
    secondCells.length > 0 &&
    secondCells.every((c) => /^:?-{2,}:?$/.test(c));

  if (hasSeparatorRow) {
    const headers = splitRow(firstLine);
    const rows = lines
      .slice(2)
      .map(splitRow)
      .filter((r) => r.length > 0);
    if (headers.length === 0 || rows.length === 0) return null;
    return { headers, rows };
  }

  return null;
}

interface ParsedListItem {
  kind: "bullet" | "ordered";
  orderNumber?: number;
  paragraphs: string[];
  children: ParsedListItem[];
}

function appendLineToListParagraphs(paragraphs: string[], line: string) {
  if (!line) {
    if (paragraphs.length > 0 && paragraphs.at(paragraphs.length - 1) !== "") {
      paragraphs.push("");
    }
    return;
  }

  if (paragraphs.length === 0 || paragraphs.at(paragraphs.length - 1) === "") {
    if (paragraphs.at(paragraphs.length - 1) === "") {
      paragraphs[paragraphs.length - 1] = line;
    } else {
      paragraphs.push(line);
    }
    return;
  }

  const last = paragraphs.at(paragraphs.length - 1) ?? "";
  const openCount = (last.match(/\$\$/g) ?? []).length;
  if (openCount % 2 === 1) {
    paragraphs[paragraphs.length - 1] = `${last}\n${line}`;
    return;
  }
  if (line.startsWith("$$")) {
    paragraphs.push(line);
    return;
  }
  if (last.endsWith("$$")) {
    paragraphs.push(line);
    return;
  }
  paragraphs[paragraphs.length - 1] = `${last} ${line}`;
}

function parseNestedList(rawLines: string[]): ParsedListItem[] | null {
  const bulletRe = /^(?:[-*•◦▪])\s+(.*)$/;
  const orderedRe = /^(\d+)[.)]\s+(.*)$/;

  const hasContent = rawLines.some((l) => l.trim().length > 0);
  if (!hasContent) return null;

  const firstNonEmpty = rawLines.find((l) => l.trim().length > 0)?.trim() ?? "";
  if (!bulletRe.test(firstNonEmpty) && !orderedRe.test(firstNonEmpty)) {
    return null;
  }

  const rootItems: ParsedListItem[] = [];

  for (const rawLine of rawLines) {
    const indentMatch = rawLine.match(/^[ \t]*/);
    const indent = (indentMatch?.at(0) ?? "").replace(/\t/g, "  ").length;
    const trimmed = rawLine.trim();

    if (!trimmed) {
      if (rootItems.length > 0) {
        const lastRoot = rootItems.at(rootItems.length - 1)!;
        if (lastRoot.children.length === 0) {
          appendLineToListParagraphs(lastRoot.paragraphs, "");
        }
      }
      continue;
    }

    const bMatch = trimmed.match(bulletRe);
    const oMatch = trimmed.match(orderedRe);

    if (indent >= 2 && rootItems.length > 0) {
      const parent = rootItems.at(rootItems.length - 1)!;
      if (bMatch || oMatch) {
        const parsedOrder = oMatch
          ? Number.parseInt(oMatch.at(1) ?? "1", 10)
          : undefined;
        parent.children.push({
          kind: bMatch ? "bullet" : "ordered",
          orderNumber: Number.isFinite(parsedOrder) ? parsedOrder : undefined,
          paragraphs: [(bMatch?.at(1) ?? oMatch?.at(2) ?? "").trim()],
          children: [],
        });
      } else if (parent.children.length > 0) {
        appendLineToListParagraphs(
          parent.children.at(parent.children.length - 1)!.paragraphs,
          trimmed
        );
      } else {
        appendLineToListParagraphs(parent.paragraphs, trimmed);
      }
      continue;
    }

    if (bMatch || oMatch) {
      const parsedOrder = oMatch
        ? Number.parseInt(oMatch.at(1) ?? "1", 10)
        : undefined;
      rootItems.push({
        kind: bMatch ? "bullet" : "ordered",
        orderNumber: Number.isFinite(parsedOrder) ? parsedOrder : undefined,
        paragraphs: [(bMatch?.at(1) ?? oMatch?.at(2) ?? "").trim()],
        children: [],
      });
    } else if (rootItems.length > 0) {
      appendLineToListParagraphs(
        rootItems.at(rootItems.length - 1)!.paragraphs,
        trimmed
      );
    } else {
      return null;
    }
  }

  return rootItems.length > 0 ? rootItems : null;
}

function renderListTree(
  items: ParsedListItem[],
  depth = 0,
  dataAttr: Record<string, number> = {}
): React.ReactNode {
  if (items.length === 0) return null;
  const isOrdered = items.at(0)?.kind === "ordered";
  const ListTag = isOrdered ? "ol" : "ul";

  const listClass = isOrdered
    ? depth === 0
      ? "my-4 space-y-3.5 pl-6 list-decimal marker:font-extrabold marker:text-[var(--heading-orange)]"
      : "mt-2.5 space-y-2 pl-5 list-decimal marker:font-bold marker:text-[var(--text-muted)] text-[0.96em]"
    : depth === 0
      ? "my-4 space-y-3 pl-5 list-disc marker:text-[var(--heading-orange)]"
      : "mt-2.5 space-y-1.5 pl-5 list-[circle] marker:text-[var(--text-muted)] text-[0.96em]";

  return (
    <ListTag {...(depth === 0 ? dataAttr : {})} className={listClass}>
      {items.map((item, idx) => {
        const cleanParas = item.paragraphs.filter((p) => p.trim().length > 0);
        return (
          <li
            key={idx}
            value={isOrdered ? item.orderNumber : undefined}
            className="leading-[1.72] pl-1"
          >
            <div className="space-y-2">
              {cleanParas.map((para, pIdx) => (
                <div key={pIdx}>{renderInlineBold(para)}</div>
              ))}
            </div>
            {item.children.length > 0 &&
              renderListTree(item.children, depth + 1)}
          </li>
        );
      })}
    </ListTag>
  );
}

export function StoryParagraphBlock({
  text,
  paragraphIndex,
}: {
  text: string;
  paragraphIndex?: number;
}) {
  const rawLines = text.split(/\r?\n/);
  const trimmedWhole = text.trim();
  if (!trimmedWhole) return null;

  const dataAttr: Record<string, number> =
    typeof paragraphIndex === "number"
      ? { "data-paragraph-index": paragraphIndex }
      : {};

  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmedWhole)) {
    return (
      <hr
        {...dataAttr}
        className="my-6 border-0 border-t"
        style={{ borderColor: "var(--border-subtle)" }}
      />
    );
  }

  if (trimmedWhole.startsWith("```")) {
    const firstNewline = trimmedWhole.indexOf("\n");
    const lang =
      firstNewline > 3 ? trimmedWhole.slice(3, firstNewline).trim() : "";
    const body =
      firstNewline !== -1
        ? trimmedWhole
            .slice(firstNewline + 1)
            .replace(/\n?```\s*$/, "")
            .trimEnd()
        : trimmedWhole.replace(/^```|```$/g, "");

    return (
      <div
        {...dataAttr}
        data-no-card-swipe="true"
        className="my-5 rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {lang && (
          <div
            className="px-4 py-1.5 border-b text-[11px] font-bold uppercase tracking-wider font-mono"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            {lang}
          </div>
        )}
        <pre className="p-4 text-[0.84em] leading-relaxed font-mono overflow-x-auto m-0">
          <code>{body}</code>
        </pre>
      </div>
    );
  }

  if (
    trimmedWhole.startsWith("$$") &&
    trimmedWhole.endsWith("$$") &&
    trimmedWhole.length > 4
  ) {
    const mathBody = trimmedWhole.slice(2, -2).trim();
    return <div {...dataAttr}>{renderKatexMath(mathBody, true)}</div>;
  }

  const nonEmptyTrimmed = rawLines.map((l) => l.trim()).filter(Boolean);

  if (
    nonEmptyTrimmed.length >= 3 &&
    nonEmptyTrimmed.every((l) => /^\|.*\|$/.test(l))
  ) {
    const parsed = parseMarkdownTable(nonEmptyTrimmed);
    if (parsed) {
      return (
        <div
          {...dataAttr}
          data-no-card-swipe="true"
          className="my-6 overflow-x-auto rounded-2xl border"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <table className="w-full min-w-[540px] text-left text-[0.92em] border-collapse">
            <thead>
              <tr
                className="border-b"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {parsed.headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-4 py-3 font-extrabold text-xs uppercase tracking-wider align-bottom"
                    style={{
                      color: "var(--heading-orange)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {renderInlineBold(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parsed.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b last:border-b-0"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {parsed.headers.map((_, cIdx) => {
                    const isFirstCol = cIdx === 0;
                    const isLastCol = cIdx === parsed.headers.length - 1;
                    return (
                      <td
                        key={cIdx}
                        className={`px-4 py-3.5 align-top leading-[1.6] ${
                          isFirstCol
                            ? "font-semibold whitespace-nowrap"
                            : isLastCol && parsed.headers.length >= 4
                              ? "min-w-[220px]"
                              : ""
                        }`}
                      >
                        {renderInlineBold(row.at(cIdx) ?? "", {
                          inTableCell: true,
                        })}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }

  if (
    nonEmptyTrimmed.length > 0 &&
    nonEmptyTrimmed.every((l) => /^>\s?/.test(l))
  ) {
    const quoteText = nonEmptyTrimmed
      .map((l) => l.replace(/^>\s?/, ""))
      .join(" ");
    return (
      <blockquote
        {...dataAttr}
        className="my-5 pl-4 pr-3.5 py-3 rounded-r-2xl border-l-4 text-[0.96em] leading-[1.7]"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderLeftColor: "var(--heading-orange)",
        }}
      >
        {renderInlineBold(quoteText)}
      </blockquote>
    );
  }

  const parsedList = parseNestedList(rawLines);
  if (parsedList) {
    return <>{renderListTree(parsedList, 0, dataAttr)}</>;
  }

  return <p {...dataAttr}>{renderInlineBold(trimmedWhole)}</p>;
}

export function RichMarkdownBlocks({ text }: { text: string }) {
  const blocks = parseStoryBlocks(text);
  return (
    <div className="space-y-2.5">
      {blocks.map((b, idx) =>
        b.type === "heading" ? (
          <h4
            key={idx}
            className="text-sm font-extrabold mt-3 mb-1"
            style={{
              color: "var(--heading-orange)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {renderInlineBold(b.text)}
          </h4>
        ) : (
          <StoryParagraphBlock key={idx} text={b.text} />
        )
      )}
    </div>
  );
}