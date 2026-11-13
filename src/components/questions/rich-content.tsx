"use client";

import React, { useState } from "react";
import { ZoomIn } from "lucide-react";
import { FormattedText } from "@/components/math/formatted-text";
import { ImageLightbox } from "@/components/ui/image-lightbox";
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
  const [lightboxImage, setLightboxImage] = useState<Image | null>(null);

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
            const handleAltZoom = (e: React.MouseEvent | React.KeyboardEvent) => {
              e.preventDefault();
              e.stopPropagation();
              setLightboxImage(image);
            };

            return (
              <span key={image.id || idx} className="my-1 relative inline-block group max-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={image.altText}
                  aria-describedby={image.description ? descId : undefined}
                  className="max-h-56 object-contain rounded-md bg-white p-1.5 border border-slate-100"
                  loading="lazy"
                />
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Ampliar imagem"
                  title="Ampliar imagem"
                  onClick={handleAltZoom}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleAltZoom(e);
                    }
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-900/70 text-white hover:bg-slate-900 shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-zoom-in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </span>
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
              <div className="relative group inline-flex justify-center max-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={image.altText}
                  aria-describedby={image.description ? descId : undefined}
                  onClick={() => setLightboxImage(image)}
                  className="max-h-96 object-contain rounded-md cursor-zoom-in"
                  loading="lazy"
                />
                <button
                  type="button"
                  onClick={() => setLightboxImage(image)}
                  aria-label="Ampliar imagem"
                  title="Ampliar imagem"
                  className="absolute top-2 right-2 p-2 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-zoom-in"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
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
      {lightboxImage && (
        <ImageLightbox
          isOpen={Boolean(lightboxImage)}
          onClose={() => setLightboxImage(null)}
          src={lightboxImage.url}
          alt={lightboxImage.altText}
          description={lightboxImage.description}
        />
      )}
    </div>
  );
}
