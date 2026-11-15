"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="my-2.5 rounded-xl border border-[#a59cb0] bg-[#221f28] text-[#f3f0f7] overflow-hidden text-xs font-mono shadow-xs">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1b1820] border-b border-white/10 text-[11px] text-[#bbb4c4]">
        <span className="uppercase tracking-wider font-semibold">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title="Copy code"
          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer text-[#bbb4c4] hover:text-white"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#87a987]" />
              <span className="text-[#87a987] font-sans">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span className="font-sans">Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto leading-relaxed whitespace-pre font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface MarkdownProps {
  content: string;
  className?: string;
}

/**
 * Lightweight, safe, production-grade Markdown renderer for AI responses.
 * Renders paragraphs, headings, bullet lists, numbered lists, blockquotes,
 * bold/italic/links, inline code, and code blocks with 1-click copy.
 */
export function AxesAgentMarkdown({ content, className = "" }: MarkdownProps) {
  if (!content) return null;

  const parts: Array<{ type: "code" | "text"; content: string; lang?: string }> = [];
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: content.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "code",
      lang: match[1] || "text",
      content: match[2].trimEnd(),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: "text", content: content.slice(lastIndex) });
  }

  const renderInline = (text: string) => {
    const inlineTokens: React.ReactNode[] = [];
    const inlineRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
    let curr = 0;
    let m: RegExpExecArray | null;

    while ((m = inlineRegex.exec(text)) !== null) {
      if (m.index > curr) {
        inlineTokens.push(text.slice(curr, m.index));
      }
      const raw = m[0];
      if (raw.startsWith("`") && raw.endsWith("`")) {
        inlineTokens.push(
          <code
            key={m.index}
            className="px-1.5 py-0.5 rounded bg-black/10 text-[#000000] font-mono text-[12px] border border-black/10"
          >
            {raw.slice(1, -1)}
          </code>
        );
      } else if (raw.startsWith("**") && raw.endsWith("**")) {
        inlineTokens.push(
          <strong key={m.index} className="font-semibold text-[#000000]">
            {raw.slice(2, -2)}
          </strong>
        );
      } else if (raw.startsWith("*") && raw.endsWith("*")) {
        inlineTokens.push(
          <em key={m.index} className="italic text-[#000000]">
            {raw.slice(1, -1)}
          </em>
        );
      } else if (raw.startsWith("[")) {
        const linkMatch = raw.match(/\[([^\]]+)\]\(([^)]+)\)/);
        if (linkMatch) {
          inlineTokens.push(
            <a
              key={m.index}
              href={linkMatch[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1e3f20] font-medium underline underline-offset-2 hover:opacity-80"
            >
              {linkMatch[1]}
            </a>
          );
        } else {
          inlineTokens.push(raw);
        }
      }
      curr = m.index + raw.length;
    }

    if (curr < text.length) {
      inlineTokens.push(text.slice(curr));
    }

    return inlineTokens;
  };

  const renderTextBlock = (text: string, blockKey: number) => {
    const lines = text.split("\n");
    const elements: React.ReactNode[] = [];
    let listBuffer: { type: "ul" | "ol"; items: string[] } | null = null;
    let tableBuffer: string[] = [];

    const flushList = () => {
      if (!listBuffer) return;
      if (listBuffer.type === "ul") {
        elements.push(
          <ul key={`ul-${elements.length}`} className="my-2 ml-4 list-disc space-y-1 text-sm text-[#000000]">
            {listBuffer.items.map((it, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(it)}
              </li>
            ))}
          </ul>
        );
      } else {
        elements.push(
          <ol key={`ol-${elements.length}`} className="my-2 ml-4 list-decimal space-y-1 text-sm text-[#000000]">
            {listBuffer.items.map((it, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(it)}
              </li>
            ))}
          </ol>
        );
      }
      listBuffer = null;
    };

    const flushTable = () => {
      if (tableBuffer.length < 2) {
        tableBuffer.forEach((l) => elements.push(<p key={`tbl-${elements.length}`}>{renderInline(l)}</p>));
        tableBuffer = [];
        return;
      }

      const rows = tableBuffer.map((r) =>
        r.split("|").map((c) => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1)
      );
      tableBuffer = [];

      if (rows.length < 2) return;
      const headers = rows[0];
      const dataRows = rows.slice(2);

      elements.push(
        <div key={`table-${elements.length}`} className="my-3 overflow-x-auto rounded-xl border border-[#a59cb0]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#c8c2cf] border-b border-[#a59cb0]">
                {headers.map((h, i) => (
                  <th key={i} className="px-3 py-2 font-semibold text-[#000000]">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-[#a59cb0]/60 last:border-0 hover:bg-black/5">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[#1f1c24]">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        flushList();
        tableBuffer.push(trimmed);
        continue;
      } else if (tableBuffer.length > 0) {
        flushTable();
      }

      if (trimmed.startsWith("### ")) {
        flushList();
        elements.push(
          <h4 key={i} className="text-sm font-semibold text-[#000000] mt-3 mb-1">
            {renderInline(trimmed.slice(4))}
          </h4>
        );
        continue;
      }
      if (trimmed.startsWith("## ")) {
        flushList();
        elements.push(
          <h3 key={i} className="text-base font-semibold text-[#000000] mt-3.5 mb-1.5">
            {renderInline(trimmed.slice(3))}
          </h3>
        );
        continue;
      }
      if (trimmed.startsWith("# ")) {
        flushList();
        elements.push(
          <h2 key={i} className="text-lg font-bold text-[#000000] mt-4 mb-2">
            {renderInline(trimmed.slice(2))}
          </h2>
        );
        continue;
      }

      if (trimmed.startsWith("> ")) {
        flushList();
        elements.push(
          <blockquote
            key={i}
            className="my-2 border-l-3 border-[#1e3f20] pl-3 py-0.5 text-xs text-[#1f1c24] italic bg-black/5 rounded-r-md"
          >
            {renderInline(trimmed.slice(2))}
          </blockquote>
        );
        continue;
      }

      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        if (!listBuffer || listBuffer.type !== "ul") {
          flushList();
          listBuffer = { type: "ul", items: [] };
        }
        listBuffer.items.push(trimmed.slice(2));
        continue;
      }

      const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (olMatch) {
        if (!listBuffer || listBuffer.type !== "ol") {
          flushList();
          listBuffer = { type: "ol", items: [] };
        }
        listBuffer.items.push(olMatch[2]);
        continue;
      }

      flushList();

      if (trimmed.length > 0) {
        elements.push(
          <p key={i} className="my-1.5 leading-relaxed text-sm text-[#000000]">
            {renderInline(line)}
          </p>
        );
      }
    }

    flushList();
    if (tableBuffer.length > 0) flushTable();

    return <div key={blockKey}>{elements}</div>;
  };

  return (
    <div className={`space-y-1 text-sm leading-relaxed ${className}`}>
      {parts.map((p, idx) =>
        p.type === "code" ? (
          <CodeBlock key={idx} language={p.lang || "text"} code={p.content} />
        ) : (
          renderTextBlock(p.content, idx)
        )
      )}
    </div>
  );
}
