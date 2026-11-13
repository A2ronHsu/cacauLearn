"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, ZoomIn, ZoomOut, RotateCcw, FileText } from "lucide-react";

interface ImageLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  src: string;
  alt: string;
  description?: string | null;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.5;

/**
 * Full-screen, mobile-first image lightbox supporting zoom (+/-, wheel, double-click, pinch),
 * drag-to-pan when zoomed, Escape/backdrop dismissal, and optional WCAG audiodescription.
 */
export function ImageLightbox({
  isOpen,
  onClose,
  src,
  alt,
  description,
}: ImageLightboxProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [showDescription, setShowDescription] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(
    null
  );
  const pinchStartRef = useRef<{ dist: number; startScale: number } | null>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const clampScale = (next: number) =>
    Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(next * 100) / 100));

  const zoomIn = useCallback(() => {
    setScale((prev) => clampScale(prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((prev) => {
      const next = clampScale(prev - ZOOM_STEP);
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  // Reset state whenever opened with a new image
  useEffect(() => {
    if (isOpen) {
      resetView();
      setShowDescription(false);
    }
  }, [isOpen, src, resetView]);

  // Lock body scroll & bind keyboard shortcuts while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomIn();
      } else if (e.key === "-") {
        e.preventDefault();
        zoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        resetView();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, zoomIn, zoomOut, resetView]);

  if (!isOpen || typeof document === "undefined") return null;

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setScale((prev) => {
      const next = clampScale(prev + delta);
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scale > 1) {
      resetView();
    } else {
      setScale(2);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (scale <= 1 || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    setOffset({
      x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartRef.current = {
        dist: getTouchDistance(e.touches),
        startScale: scale,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const ratio = getTouchDistance(e.touches) / pinchStartRef.current.dist;
      const next = clampScale(pinchStartRef.current.startScale * ratio);
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualização ampliada da imagem"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs select-none"
    >
      {/* Top Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between px-4 py-3 bg-slate-900/80 border-b border-slate-800 text-slate-100 z-10"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={zoomOut}
            disabled={scale <= MIN_SCALE}
            aria-label="Diminuir zoom"
            title="Diminuir zoom (-)"
            className="p-2 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="min-w-[3.5rem] text-center text-xs font-mono font-semibold text-slate-200">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={zoomIn}
            disabled={scale >= MAX_SCALE}
            aria-label="Aumentar zoom"
            title="Aumentar zoom (+)"
            className="p-2 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetView}
            disabled={scale === 1 && offset.x === 0 && offset.y === 0}
            aria-label="Ajustar à tela"
            title="Ajustar à tela (0)"
            className="ml-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ajustar</span>
          </button>
        </div>

        <span className="hidden md:inline text-xs text-slate-400">
          Duplo clique ou scroll para ampliar · Arraste para mover · Esc para fechar
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar visualização ampliada"
          title="Fechar (Esc)"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Fechar</span>
        </button>
      </div>

      {/* Image Canvas */}
      <div
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-1 flex items-center justify-center overflow-hidden p-4 touch-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={handleDoubleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: isDragging ? "none" : "transform 120ms ease-out",
          }}
          className={`max-h-[82vh] max-w-[92vw] object-contain rounded-lg bg-white p-2 shadow-2xl ${
            scale > 1
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-zoom-in"
          }`}
        />
      </div>

      {/* Optional Audiodescription Footer */}
      {description && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-4 py-2.5 bg-slate-900/90 border-t border-slate-800 text-slate-200 z-10"
        >
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => setShowDescription((prev) => !prev)}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {showDescription ? "Ocultar audiodescrição" : "Ver audiodescrição da imagem"}
            </button>
            {showDescription && (
              <p className="mt-2 p-2.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-300 leading-relaxed max-h-32 overflow-y-auto">
                {description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

