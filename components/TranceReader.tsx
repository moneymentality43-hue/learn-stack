import React from "react";

export interface InlineToken {
  kind: "text" | "bold" | "code" | "math";
  value: string;
}

const LATEX_SYMBOL_MAP: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\Delta": "Δ",
  "\\epsilon": "ε",
  "\\eta": "η",
  "\\theta": "θ",
  "\\Theta": "Θ",
  "\\lambda": "λ",
  "\\Lambda": "Λ",
  "\\mu": "μ",
  "\\pi": "π",
  "\\rho": "ρ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\tau": "τ",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\nabla": "∇",
  "\\partial": "∂",
  "\\infty": "∞",
  "\\approx": "≈",
  "\\neq": "≠",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\times": "×",
  "\\cdot": "·",
  "\\pm": "±",
  "\\rightarrow": "→",
  "\\to": "→",
  "\\leftarrow": "←",
  "\\Rightarrow": "⇒",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\in": "∈",
  "\\log": "log",
  "\\ln": "ln",
  "\\exp": "exp",
  "\\max": "max",
  "\\min": "min",
  "\\softmax": "softmax",
};

/**
 * Converts clean LaTeX math/chemical expressions (e.g. `\text{CO}_2`, `O(N \log N)`, `Q K^T / \sqrt{d_k}`)
 * into crisp readable Unicode + React `<sub>`/`<sup>` elements with zero external dependencies.
 */
export function humanizeLatexString(rawLatex: string): string {
  let out = rawLatex.trim();
  out = out.replace(/\\(?:text|mathrm|mathbf|mathcal)\{([^}]*)\}/g, "$1");
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)");
  out = out.replace(/\\sqrt\{([^}]*)\}/g, "√($1)");

  for (const [cmd, sym] of Object.entries(LATEX_SYMBOL_MAP)) {
    out = out.split(cmd).join(sym);
  }

  return out.replace(/\\([a-zA-Z]+)/g, "$1");
}

function renderMathNodes(rawLatex: string): React.ReactNode {
  const cleaned = humanizeLatexString(rawLatex);
  const parts = cleaned.split(/(_\{[^}]+\}|_[a-zA-Z0-9]|\^\{[^}]+\}|\^[a-zA-Z0-9+-])/g);

  return parts.map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith("_")) {
      const sub = seg.startsWith("_{") ? seg.slice(2, -1) : seg.slice(1);
      return <sub key={i}>{sub}</sub>;
    }
    if (seg.startsWith("^")) {
      const sup = seg.startsWith("^{") ? seg.slice(2, -1) : seg.slice(1);
      return <sup key={i}>{sup}</sup>;
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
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
          className="px-1.5 py-0.5 rounded-md border text-[0.88em] font-mono"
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
          className="px-1 rounded font-serif italic tracking-wide"
        >
          {renderMathNodes(tok.value)}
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

export function StoryParagraphBlock({
  text,
  paragraphIndex,
}: {
  text: string;
  paragraphIndex?: number;
}) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  const dataAttr =
    typeof paragraphIndex === "number"
      ? { "data-paragraph-index": paragraphIndex }
      : {};

  // Bullet list
  if (lines.every((l) => /^[-*•]\s+/.test(l))) {
    return (
      <ul
        {...dataAttr}
        className="my-4 space-y-2 pl-5 list-disc marker:text-[var(--accent-curiosity)]"
      >
        {lines.map((line, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineBold(line.replace(/^[-*•]\s+/, ""))}
          </li>
        ))}
      </ul>
    );
  }

  // Numbered steps
  if (lines.every((l) => /^\d+\.\s+/.test(l))) {
    return (
      <ol
        {...dataAttr}
        className="my-4 space-y-2.5 pl-5 list-decimal marker:font-bold marker:text-[var(--accent-curiosity)]"
      >
        {lines.map((line, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineBold(line.replace(/^\d+\.\s+/, ""))}
          </li>
        ))}
      </ol>
    );
  }

  // Compact Markdown micro-table
  if (lines.every((l) => /^\|.*\|$/.test(l))) {
    const parsed = parseMarkdownTable(lines);
    if (parsed) {
      return (
        <div
          {...dataAttr}
          data-no-card-swipe="true"
          className="my-5 overflow-x-auto rounded-xl border"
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
                    className="px-3 py-2 font-bold text-xs uppercase tracking-wider"
                    style={{
                      color: "var(--text-muted)",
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
                    <td key={cIdx} className="px-3 py-2 align-top">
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

  // Blockquote / compact callout
  if (lines.every((l) => /^>\s?/.test(l))) {
    const quoteText = lines.map((l) => l.replace(/^>\s?/, "")).join(" ");
    return (
      <blockquote
        {...dataAttr}
        className="my-4 pl-4 pr-3 py-2.5 rounded-r-xl border-l-4 text-[0.95em] leading-relaxed"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderLeftColor: "var(--accent-curiosity)",
        }}
      >
        {renderInlineBold(quoteText)}
      </blockquote>
    );
  }

  // Standalone display math block ($$...$$)
  const trimmed = text.trim();
  if (
    trimmed.startsWith("$$") &&
    trimmed.endsWith("$$") &&
    trimmed.length > 4 &&
    trimmed.indexOf("$$", 2) === trimmed.length - 2
  ) {
    return (
      <div
        {...dataAttr}
        className="my-4 px-4 py-3 rounded-xl border text-center font-serif italic text-base overflow-x-auto"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {renderMathNodes(trimmed.slice(2, -2))}
      </div>
    );
  }

  return <p {...dataAttr}>{renderInlineBold(text)}</p>;
}