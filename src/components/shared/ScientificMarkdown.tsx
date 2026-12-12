"use client";

import React from "react";

/**
 * Safe, zero-dependency Markdown & Scientific Notation renderer for NaturAide Research AI.
 *
 * Supports:
 * - Headings (# through ######)
 * - Bold, italic, bold-italic, strikethrough
 * - Ordered & unordered lists
 * - GitHub-Flavored Markdown tables (with column alignment)
 * - Fenced code blocks (```lang ... ```) and inline `code`
 * - Blockquotes and horizontal rules
 * - Safe hyperlinks ([text](url) and bare https:// URLs) with protocol allowlisting
 * - Inline & display mathematical expressions ($...$, $$...$$, \(...\), \[...\])
 *
 * Never uses dangerouslySetInnerHTML; prevents HTML/script injection by construction.
 */

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function sanitizeHref(rawUrl: string): string | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Converts common LaTeX scientific notation into clean Unicode + <sup>/<sub> React nodes.
 */
function renderScientificMath(expr: string, keyPrefix: string): React.ReactNode {
  const normalized = expr
    .trim()
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\operatorname\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\Delta\b/g, "Δ")
    .replace(/\\delta\b/g, "δ")
    .replace(/\\alpha\b/g, "α")
    .replace(/\\beta\b/g, "β")
    .replace(/\\gamma\b/g, "γ")
    .replace(/\\mu\b/g, "μ")
    .replace(/\\sigma\b/g, "σ")
    .replace(/\\lambda\b/g, "λ")
    .replace(/\\pi\b/g, "π")
    .replace(/\\pm\b/g, "±")
    .replace(/\\le\b|\\leq\b/g, "≤")
    .replace(/\\ge\b|\\geq\b/g, "≥")
    .replace(/\\neq\b/g, "≠")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\times\b/g, "×")
    .replace(/\\cdot\b/g, "·")
    .replace(/\\to\b|\\rightarrow\b/g, "→")
    .replace(/\\leftrightarrow\b/g, "↔")
    .replace(/\\infty\b/g, "∞")
    .replace(/\\degree\b|\\circ\b/g, "°")
    .replace(/\\AA\b/g, "Å")
    .replace(/\\,/g, " ")
    .replace(/\\;/g, " ")
    .replace(/\\!/g, "")
    .replace(/\\left|\\right/g, "");

  // Tokenize ^{...}, ^x, _{...}, _x into <sup> and <sub>
  const nodes: React.ReactNode[] = [];
  const tokenRe = /(\^\{[^}]+\}|\^[A-Za-z0-9+-]+|_\{[^}]+\}|_[A-Za-z0-9+-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    const isSup = token.startsWith("^");
    const inner = token.slice(1).replace(/^\{|\}$/g, "");
    nodes.push(
      isSup ? (
        <sup key={`${keyPrefix}-sup-${idx++}`} className="text-[0.75em]">
          {inner}
        </sup>
      ) : (
        <sub key={`${keyPrefix}-sub-${idx++}`} className="text-[0.75em]">
          {inner}
        </sub>
      )
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  // Strip stray outer braces if any remain
  return nodes.map((n, i) =>
    typeof n === "string" ? <React.Fragment key={`${keyPrefix}-t-${i}`}>{n.replace(/[{}]/g, "")}</React.Fragment> : n
  );
}

/**
 * Renders inline Markdown: inline code, inline math ($...$ / \(...\)), links,
 * bold-italic, bold, italic, strikethrough, and bare URLs.
 */
export function renderInlineMarkdown(text: string, keyPrefix = "in"): React.ReactNode[] {
  const tokenRe =
    /(`[^`\n]+`|\$(?!\s)([^$\n]+?)(?<!\s)\$|\\\(([^)\n]+?)\\\)|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|(?<!\*)\*([^*\n]+)\*(?!\*)|~~([^~\n]+)~~|(https?:\/\/[^\s<>"')\]]+))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-txt-${idx++}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }

    const full = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (full.startsWith("`") && full.endsWith("`")) {
      nodes.push(
        <code
          key={k}
          className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] text-emerald-950"
        >
          {full.slice(1, -1)}
        </code>
      );
    } else if (match[2] !== undefined || match[3] !== undefined) {
      const mathExpr = match[2] ?? match[3] ?? "";
      nodes.push(
        <span
          key={k}
          className="inline-block rounded bg-slate-100/90 px-1 py-0.5 font-mono text-[11.5px] text-slate-900"
        >
          {renderScientificMath(mathExpr, k)}
        </span>
      );
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const safeUrl = sanitizeHref(match[5]);
      if (safeUrl) {
        nodes.push(
          <a
            key={k}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-emerald-700 underline decoration-emerald-400/70 underline-offset-2 hover:text-emerald-900"
          >
            {match[4]}
          </a>
        );
      } else {
        nodes.push(<span key={k}>{match[4]}</span>);
      }
    } else if (match[6] !== undefined) {
      nodes.push(
        <strong key={k} className="font-bold italic text-slate-900">
          {renderInlineMarkdown(match[6], k)}
        </strong>
      );
    } else if (match[7] !== undefined) {
      nodes.push(
        <strong key={k} className="font-bold text-slate-900">
          {renderInlineMarkdown(match[7], k)}
        </strong>
      );
    } else if (match[8] !== undefined) {
      nodes.push(
        <em key={k} className="italic text-slate-700">
          {renderInlineMarkdown(match[8], k)}
        </em>
      );
    } else if (match[9] !== undefined) {
      nodes.push(
        <del key={k} className="text-slate-500 line-through">
          {renderInlineMarkdown(match[9], k)}
        </del>
      );
    } else if (match[10] !== undefined) {
      const cleanedUrl = match[10].replace(/[.,;:]+$/, "");
      const trailing = match[10].slice(cleanedUrl.length);
      const safeUrl = sanitizeHref(cleanedUrl);
      if (safeUrl) {
        nodes.push(
          <React.Fragment key={k}>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-medium text-emerald-700 underline decoration-emerald-400/70 underline-offset-2 hover:text-emerald-900"
            >
              {cleanedUrl}
            </a>
            {trailing}
          </React.Fragment>
        );
      } else {
        nodes.push(<span key={k}>{full}</span>);
      }
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <React.Fragment key={`${keyPrefix}-tail-${idx}`}>
        {text.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAlignments(line: string): Array<"left" | "center" | "right"> {
  return splitTableRow(line).map((cell) => {
    if (cell.startsWith(":") && cell.endsWith(":")) return "center";
    if (cell.endsWith(":")) return "right";
    return "left";
  });
}

export default function ScientificMarkdown({ content }: { content: string }) {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Fenced code block (```lang ... ```)
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      blocks.push(
        <div
          key={`code-${blocks.length}`}
          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100"
        >
          {lang ? (
            <div className="border-b border-slate-700/80 bg-slate-800 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-300">
              {lang}
            </div>
          ) : null}
          <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    // 2. Display math block ($$...$$ or \[...\])
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const isDollar = trimmed.startsWith("$$");
      const closeToken = isDollar ? "$$" : "\\]";
      let mathBody = "";

      if (trimmed.length > 2 && trimmed.endsWith(closeToken)) {
        mathBody = trimmed.slice(2, -2).trim();
        i++;
      } else {
        const mathLines: string[] = [];
        const firstRest = trimmed.slice(2).trim();
        if (firstRest) mathLines.push(firstRest);
        i++;
        while (i < lines.length && !lines[i].trim().includes(closeToken)) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const closingLine = lines[i].trim().replace(closeToken, "").trim();
          if (closingLine) mathLines.push(closingLine);
          i++;
        }
        mathBody = mathLines.join("\n").trim();
      }

      blocks.push(
        <div
          key={`math-${blocks.length}`}
          className="overflow-x-auto rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-center font-mono text-[12.5px] font-medium text-slate-900"
        >
          {renderScientificMath(mathBody, `dmath-${blocks.length}`)}
        </div>
      );
      continue;
    }

    // 3. Headings (# through ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const key = `h-${blocks.length}`;
      if (level <= 2) {
        blocks.push(
          <h3
            key={key}
            className="border-b border-slate-200/70 pb-1 pt-2 text-[14px] font-bold tracking-tight text-emerald-950"
          >
            {renderInlineMarkdown(headingText, key)}
          </h3>
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={key} className="pt-1.5 text-[13px] font-bold text-emerald-950">
            {renderInlineMarkdown(headingText, key)}
          </h4>
        );
      } else {
        blocks.push(
          <h5
            key={key}
            className="pt-1 text-[11.5px] font-bold uppercase tracking-wider text-emerald-900"
          >
            {renderInlineMarkdown(headingText, key)}
          </h5>
        );
      }
      i++;
      continue;
    }

    // 4. Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${blocks.length}`} className="my-2 border-slate-200" />);
      i++;
      continue;
    }

    // 5. Blockquote (> ...)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const key = `bq-${blocks.length}`;
      blocks.push(
        <blockquote
          key={key}
          className="rounded-r-lg border-l-2 border-emerald-500 bg-emerald-50/50 px-3 py-2 text-[12px] italic leading-relaxed text-slate-700"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={`${key}-${qIdx}`} className={qIdx > 0 ? "mt-1" : ""}>
              {renderInlineMarkdown(ql, `${key}-${qIdx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 6. GFM Table (header row + separator row + body rows)
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && !lines[i].trim().startsWith("#")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const key = `tbl-${blocks.length}`;
      blocks.push(
        <div
          key={key}
          className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-2xs"
        >
          <table className="w-full border-collapse text-left text-[11.5px]">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-[10.5px] font-bold uppercase tracking-wider text-slate-700">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={`${key}-h-${hIdx}`}
                    className={`px-3 py-2 ${
                      alignments[hIdx] === "right"
                        ? "text-right"
                        : alignments[hIdx] === "center"
                          ? "text-center"
                          : "text-left"
                    }`}
                  >
                    {renderInlineMarkdown(h, `${key}-h-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {rows.map((row, rIdx) => (
                <tr key={`${key}-r-${rIdx}`} className="hover:bg-slate-50/60">
                  {headers.map((_, cIdx) => (
                    <td
                      key={`${key}-r-${rIdx}-c-${cIdx}`}
                      className={`px-3 py-2 align-top ${
                        alignments[cIdx] === "right"
                          ? "text-right font-mono"
                          : alignments[cIdx] === "center"
                            ? "text-center"
                            : "text-left"
                      }`}
                    >
                      {renderInlineMarkdown(row[cIdx] || "", `${key}-r-${rIdx}-c-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 7. Unordered list (- or *)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i++;
      }
      const key = `ul-${blocks.length}`;
      blocks.push(
        <ul key={key} className="list-disc space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-slate-700">
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`}>{renderInlineMarkdown(item, `${key}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // 8. Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      const key = `ol-${blocks.length}`;
      blocks.push(
        <ol
          key={key}
          className="list-decimal space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-slate-700"
        >
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`}>{renderInlineMarkdown(item, `${key}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // 9. Standard paragraph (consume consecutive non-block lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith("$$") &&
      !lines[i].trim().startsWith("\\[") &&
      !/^#{1,6}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(lines[i].trim().includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    const key = `p-${blocks.length}`;
    blocks.push(
      <p key={key} className="text-[12.5px] leading-relaxed text-slate-800">
        {renderInlineMarkdown(paraLines.join(" "), key)}
      </p>
    );
  }

  return <div className="space-y-2.5 break-words">{blocks}</div>;
}
