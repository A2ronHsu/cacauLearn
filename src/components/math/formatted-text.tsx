"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface FormattedTextProps {
  content: string;
  className?: string;
}

/**
 * Renders Markdown content with GitHub Flavored Markdown (tables, bold, lists)
 * and LaTeX math equations ($...$ inline, $$...$$ block) via KaTeX.
 */
export function FormattedText({ content, className = "" }: FormattedTextProps) {
  if (!content) return null;

  return (
    <div className={`formatted-markdown text-slate-800 leading-relaxed text-sm md:text-base ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]}
        rehypePlugins={[rehypeKatex]}
        components={{
          // Styled Markdown Tables
          table: ({ ...props }) => (
            <div className="my-4 overflow-x-auto rounded-lg border border-slate-200 shadow-xs">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm" {...props} />
            </div>
          ),
          thead: ({ ...props }) => (
            <thead className="bg-slate-100/80 font-semibold text-slate-900" {...props} />
          ),
          th: ({ ...props }) => (
            <th className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700" {...props} />
          ),
          td: ({ ...props }) => (
            <td className="px-4 py-2.5 border-t border-slate-100 text-slate-700 whitespace-nowrap" {...props} />
          ),
          tr: ({ ...props }) => (
            <tr className="hover:bg-slate-50/60 transition-colors" {...props} />
          ),
          // Blockquotes (e.g. excerpts, poem stanzas)
          blockquote: ({ ...props }) => (
            <blockquote className="my-3 border-l-4 border-amber-600 bg-amber-50/40 py-2 px-4 rounded-r-md italic text-slate-700" {...props} />
          ),
          // Paragraphs
          p: ({ ...props }) => (
            <p className="mb-3 last:mb-0 leading-relaxed" {...props} />
          ),
          // Lists
          ul: ({ ...props }) => (
            <ul className="list-disc list-inside my-2 space-y-1 text-slate-700" {...props} />
          ),
          ol: ({ ...props }) => (
            <ol className="list-decimal list-inside my-2 space-y-1 text-slate-700" {...props} />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
