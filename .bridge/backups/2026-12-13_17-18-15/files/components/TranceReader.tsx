import React from "react";

export interface InlineToken {
  kind: "text" | "bold" | "code";
  value: string;
}

/**
 * Pure inline tokenizer supporting both `**semantic bold**` and `` `monospace code` ``
 * chips across technical modules, GK notes, and callouts.
 */
export function tokenizeInlineFormatting(text: string): InlineToken[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  const tokens: InlineToken[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      tokens.push({ kind: "bold", value: part.slice(2, -2) });
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      tokens.push({ kind: "code", value: part.slice(1, -1) });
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
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });
}