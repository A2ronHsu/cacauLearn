"use client";

import React from "react";
import { FormattedText } from "@/components/math/formatted-text";
import type { Image } from "@/types/domain";

interface RichContentProps {
  content: string;
  images?: Image[];
  /**
   * Set to false when rendering inside an interactive `<button>` (such as alternatives A-E)
   * so interactive `<details>` elements are not nested inside `<button>`.
   */
  allowInteractiveDisclosure?: boolean;
  className?: string;
}

const IMAGE_TOKEN_REGEX = /(\[\[image:\d+\]\])/g;
const IMAGE_INDEX_REGEX = /^\[\[image:(\d+)\]\]$/;

/**
 * Renders Markdown + LaTeX text interleaved with inline `[[image:N]]` tokens,
 * pairing each image with a concise `alt` attribute and linked WCAG long description.
 */
export function RichContent({
  content,
  images = [],
  allowInteractiveDisclosure = true,
  className = "",
}: RichContentProps) {
  if (!content) return null;

  const segments = content.split(IMAGE_TOKEN_REGEX);

  return (
    <div className={className}>
      {segments.map((segment, idx) => {
        if (!segment) return null;

        const tokenMatch = segment.match(IMAGE_INDEX_REGEX);
        if (tokenMatch) {
          const orderIndex = parseInt(tokenMatch[1], 10);
          const image =
            images.find((img) => img.orderIndex === orderIndex) ?? images[orderIndex];

          if (!image) return null;

          const descId = `img-desc-${image.id}`;

          if (!allowInteractiveDisclosure) {
            return (
              <span key={image.id || idx} className="my-1 block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={image.altText}
                  aria-describedby={image.description ? descId : undefined}
                  className="max-h-56 object-contain rounded-md bg-white p-1.5 border border-slate-100"
                  loading="lazy"
                />
                {image.description && (
                  <span id={descId} className="sr-only">
                    {image.description}
                  </span>
                )}
              </span>
            );
          }

          return (
            <figure
              key={image.id || idx}
              className="my-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col items-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.altText}
                aria-describedby={image.description ? descId : undefined}
                className="max-h-96 object-contain rounded-md"
                loading="lazy"
              />
              {image.description && (
                <>
                  <span id={descId} className="sr-only">
                    {image.description}
                  </span>
                  <details className="w-full mt-2 text-xs text-slate-500 cursor-pointer">
                    <summary className="font-medium text-amber-800 hover:text-amber-900 select-none">
                      Ver audiodescrição da imagem
                    </summary>
                    <p
                      aria-hidden="true"
                      className="mt-1.5 p-2.5 bg-white rounded border border-slate-100 text-slate-600 leading-normal"
                    >
                      {image.description}
                    </p>
                  </details>
                </>
              )}
            </figure>
          );
        }

        if (!segment.trim()) return null;

        return <FormattedText key={idx} content={segment} />;
      })}
    </div>
  );
}
