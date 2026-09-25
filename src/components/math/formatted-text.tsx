"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface FormattedTextProps {
  content: string;
  className?: string;
}

/**
 * Parses and renders text containing inline ($...$) and block ($$...$$) LaTeX formulas
 * using KaTeX, while preserving newlines and standard text formatting.
 */
export function FormattedText({ content, className = "" }: FormattedTextProps) {
  const renderedContent = useMemo(() => {
    if (!content) return null;

    // Regex to detect math: $$...$$ (display) or $...$ (inline)
    const regex = /(\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$)/g;
    const parts = content.split(regex);

    return parts.map((part, index) => {
      if (!part) return null;

      // Display math ($$...$$)
      if (part.startsWith("$$") && part.endsWith("$$")) {
        const math = part.slice(2, -2).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: true,
            throwOnError: false,
          });
          return (
            <span
              key={index}
              className="my-3 block overflow-x-auto py-1 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <span key={index} className="my-2 block text-red-500 font-mono text-sm">
              {part}
            </span>
          );
        }
      }

      // Inline math ($...$)
      if (part.startsWith("$") && part.endsWith("$")) {
        const math = part.slice(1, -1).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: false,
            throwOnError: false,
          });
          return (
            <span
              key={index}
              className="inline-block px-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <span key={index} className="text-red-500 font-mono text-sm">
              {part}
            </span>
          );
        }
      }

      // Standard text with line break preservation
      return (
        <span key={index} className="whitespace-pre-line leading-relaxed">
          {part}
        </span>
      );
    });
  }, [content]);

  return <div className={`text-slate-800 ${className}`}>{renderedContent}</div>;
}
