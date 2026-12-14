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
        <strong key={idx} className="font-bold">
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