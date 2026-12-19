import React from "react";
import { parseStoryBlocks } from "@/lib/reader-engine";

export interface InlineToken {
  kind: "text" | "bold" | "code" | "math";
  value: string;
}

const LATEX_SYMBOL_MAP: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\Gamma": "Γ",
  "\\delta": "δ",
  "\\Delta": "Δ",
  "\\epsilon": "ε",
  "\\varepsilon": "ε",
  "\\eta": "η",
  "\\theta": "θ",
  "\\Theta": "Θ",
  "\\lambda": "λ",
  "\\Lambda": "Λ",
  "\\mu": "μ",
  "\\pi": "π",
  "\\Pi": "Π",
  "\\rho": "ρ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\tau": "τ",
  "\\phi": "φ",
  "\\Phi": "Φ",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\nabla": "∇",
  "\\partial": "∂",
  "\\infty": "∞",
  "\\approx": "≈",
  "\\neq": "≠",
  "\\ne": "≠",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\ll": "≪",
  "\\gg": "≫",
  "\\times": "×",
  "\\cdot": "·",
  "\\pm": "±",
  "\\mp": "∓",
  "\\rightarrow": "→",
  "\\to": "→",
  "\\leftarrow": "←",
  "\\leftrightarrow": "↔",
  "\\Rightarrow": "⇒",
  "\\Leftrightarrow": "⇔",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\int": "∫",
  "\\in": "∈",
  "\\notin": "∉",
  "\\subset": "⊂",
  "\\subseteq": "⊆",
  "\\lceil": "⌈",
  "\\rceil": "⌉",
  "\\lfloor": "⌊",
  "\\rfloor": "⌋",
  "\\log": "log",
  "\\ln": "ln",
  "\\exp": "exp",
  "\\max": "max",
  "\\min": "min",
  "\\sin": "sin",
  "\\cos": "cos",
  "\\softmax": "softmax",
  "\\quad": "  ",
  "\\qquad": "    ",
  "\\,": " ",
  "\\;": " ",
};

/**
 * Converts clean LaTeX math/chemical expressions (e.g. `\text{CO}_2`, `O(N \log N)`, `Q K^T / \sqrt{d_k}`)
 * into crisp readable Unicode + React `<sub>`/`<sup>` elements with zero external dependencies.
 */
export function humanizeLatexString(rawLatex: string): string {
  let out = rawLatex.trim();
  for (let pass = 0; pass < 3; pass++) {
    out = out.replace(
      /\\(?:text|mathrm|mathbf|mathcal|textbf|textit|operatorname)\{([^{}]*)\}/g,
      "$1"
    );
    out = out.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)");
    out = out.replace(/\\sqrt\{([^{}]*)\}/g, "√($1)");
  }
  for (const [cmd, sym] of Object.entries(LATEX_SYMBOL_MAP)) {
    out = out.split(cmd).join(sym);
  }
  out = out.replace(/\\([{}%_&#])/g, "$1");
  return out.replace(/\\([a-zA-Z]+)/g, "$1");
}

function renderSubSupSegments(cleaned: string): React.ReactNode {
  const spaced = cleaned.replace(/\s*(=|≈|≠|≤|≥|→|⇒)\s*/g, " $1 ");
  const parts = spaced.split(
    /(_{[^}]+}|_[a-zA-Z0-9]|\^{[^}]+}|\^[a-zA-Z0-9+-])/g
  );
  return parts.map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith("_")) {
      const sub = seg.startsWith("_{") ? seg.slice(2, -1) : seg.slice(1);
      return (
        <sub key={i} className="text-[0.75em]">
          {humanizeLatexString(sub)}
        </sub>
      );
    }
    if (seg.startsWith("^")) {
      const sup = seg.startsWith("^{") ? seg.slice(2, -1) : seg.slice(1);
      return (
        <sup key={i} className="text-[0.75em]">
          {humanizeLatexString(sup)}
        </sup>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

function renderMathNodes(
  rawLatex: string,
  displayMode = false
): React.ReactNode {
  if (displayMode) {
    const fracRegex = /\\frac\{([^{}]+)\}\{([^{}]+)\}/g;
    if (fracRegex.test(rawLatex)) {
      const nodes: React.ReactNode[] = [];
      let cursor = 0;
      fracRegex.lastIndex = 0;
      let match: RegExpExecArray | null;
      let keyIdx = 0;
      while ((match = fracRegex.exec(rawLatex)) !== null) {
        const before = rawLatex.slice(cursor, match.index);
        if (before) {
          nodes.push(
            <React.Fragment key={`m-${keyIdx++}`}>
              {renderSubSupSegments(humanizeLatexString(before))}
            </React.Fragment>
          );
        }
        const num = match.at(1) ?? "";
        const den = match.at(2) ?? "";
        nodes.push(
          <span
            key={`f-${keyIdx++}`}
            className="inline-flex flex-col items-center align-middle mx-1.5 leading-tight"
          >
            <span
              className="px-1.5 pb-0.5 border-b text-[0.92em]"
              style={{ borderColor: "var(--text-muted)" }}
            >
              {renderSubSupSegments(humanizeLatexString(num))}
            </span>
            <span className="px-1.5 pt-0.5 text-[0.92em]">
              {renderSubSupSegments(humanizeLatexString(den))}
            </span>
          </span>
        );
        cursor = match.index + match[0].length;
      }
      const tail = rawLatex.slice(cursor);
      if (tail) {
        nodes.push(
          <React.Fragment key={`m-${keyIdx++}`}>
            {renderSubSupSegments(humanizeLatexString(tail))}
          </React.Fragment>
        );
      }
      return nodes;
    }
  }

  return renderSubSupSegments(humanizeLatexString(rawLatex));
}

export function tokenizeInlineFormatting(text: string): InlineToken[] {
  const parts = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\$\$[^$]+\$\$|\$[^$\n]+\$)/g
  );
  const tokens: InlineToken[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      tokens.push({ kind: "bold", value: part.slice(2, -2) });
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      tokens.push({ kind: "code", value: part.slice(1, -1) });
    } else if (
      part.startsWith("$$") &&
      part.endsWith("$$") &&
      part.length > 4
    ) {
      tokens.push({ kind: "math", value: part.slice(2, -2) });
    } else if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      tokens.push({ kind: "math", value: part.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", value: part });
    }
  }

  return tokens;
}

export function renderInlineBold(text: string): React.ReactNode {
  return tokenizeInlineFormatting(text).map((tok, idx) => {
    if (tok.kind === "bold") {
      return (
        <strong
          key={idx}
          className="font-bold"
          style={{ color: "var(--heading-orange)" }}
        >
          {tok.value}
        </strong>
      );
    }
    if (tok.kind === "code") {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md border text-[0.86em] font-mono"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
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
          className="px-1 py-0.5 rounded font-serif italic tracking-wide text-[1.03em]"
        >
          {renderMathNodes(tok.value, false)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });
}

function parseMarkdownTable(
  lines: string[]
): { headers: string[]; rows: string[][] } | null {
  if (lines.length < 3) return null;
  const splitRow = (row: string) =>
    row
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const [headerLine, separatorLine, ...bodyLines] = lines;
  if (!headerLine || !separatorLine) return null;
  const sepCells = splitRow(separatorLine);
  if (
    sepCells.length === 0 ||
    !sepCells.every((c) => /^:?-{2,}:?$/.test(c))
  ) {
    return null;
  }

  const headers = splitRow(headerLine);
  const rows = bodyLines.map(splitRow).filter((r) => r.length > 0);
  if (headers.length === 0 || rows.length === 0) return null;
  return { headers, rows };
}

interface ParsedListItem {
  kind: "bullet" | "ordered";
  textLines: string[];
  children: ParsedListItem[];
}

function parseNestedList(rawLines: string[]): ParsedListItem[] | null {
  const bulletRe = /^(?:[-*•◦▪])\s+(.*)$/;
  const orderedRe = /^\d+[.)]\s+(.*)$/;

  const nonEmpty = rawLines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length === 0) return null;

  const firstTrimmed = nonEmpty.at(0)?.trim() ?? "";
  if (!bulletRe.test(firstTrimmed) && !orderedRe.test(firstTrimmed)) {
    return null;
  }

  const rootItems: ParsedListItem[] = [];

  for (const rawLine of nonEmpty) {
    const indentMatch = rawLine.match(/^[ \t]*/);
    const indent = (indentMatch?.at(0) ?? "").replace(/\t/g, "  ").length;
    const trimmed = rawLine.trim();

    const bMatch = trimmed.match(bulletRe);
    const oMatch = trimmed.match(orderedRe);

    if (indent >= 2 && rootItems.length > 0) {
      const parent = rootItems.at(rootItems.length - 1)!;
      if (bMatch || oMatch) {
        parent.children.push({
          kind: bMatch ? "bullet" : "ordered",
          textLines: [(bMatch?.at(1) ?? oMatch?.at(1) ?? "").trim()],
          children: [],
        });
      } else if (parent.children.length > 0) {
        parent.children.at(parent.children.length - 1)!.textLines.push(trimmed);
      } else {
        parent.textLines.push(trimmed);
      }
      continue;
    }

    if (bMatch || oMatch) {
      rootItems.push({
        kind: bMatch ? "bullet" : "ordered",
        textLines: [(bMatch?.at(1) ?? oMatch?.at(1) ?? "").trim()],
        children: [],
      });
    } else if (rootItems.length > 0) {
      rootItems.at(rootItems.length - 1)!.textLines.push(trimmed);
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
      ? "my-4 space-y-3 pl-6 list-decimal marker:font-extrabold marker:text-[var(--heading-orange)]"
      : "mt-2 space-y-2 pl-5 list-decimal marker:font-bold marker:text-[var(--text-muted)] text-[0.96em]"
    : depth === 0
      ? "my-4 space-y-2.5 pl-5 list-disc marker:text-[var(--heading-orange)]"
      : "mt-2 space-y-1.5 pl-5 list-[circle] marker:text-[var(--text-muted)] text-[0.96em]";

  return (
    <ListTag {...(depth === 0 ? dataAttr : {})} className={listClass}>
      {items.map((item, idx) => (
        <li key={idx} className="leading-[1.7] pl-1">
          <div>{renderInlineBold(item.textLines.join(" "))}</div>
          {item.children.length > 0 && renderListTree(item.children, depth + 1)}
        </li>
      ))}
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
    return (
      <div
        {...dataAttr}
        data-no-card-swipe="true"
        className="my-5 px-5 py-4 rounded-2xl border text-center font-serif italic text-[1.08em] leading-relaxed overflow-x-auto"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {renderMathNodes(mathBody, true)}
      </div>
    );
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
          className="my-5 overflow-x-auto rounded-2xl border"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr
                className="border-b"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {parsed.headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-3.5 py-2.5 font-extrabold text-xs uppercase tracking-wider"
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
                  {parsed.headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2.5 align-top leading-relaxed"
                    >
                      {renderInlineBold(row.at(cIdx) ?? "")}
                    </td>
                  ))}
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