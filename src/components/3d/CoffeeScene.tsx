"use client";

import React, { Component, useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { Application } from "@splinetool/runtime";
import { Hand, Lock } from "lucide-react";

const Spline = dynamic(() => import("@splinetool/react-spline"), {
  ssr: false,
});

export const PLACEHOLDER_SPLINE_URL =
  "https://prod.spline.design/your-coffee-scene-id/scene.splinecode";

interface SplineErrorBoundaryProps {
  children: React.ReactNode;
  onError: () => void;
}

interface SplineErrorBoundaryState {
  hasError: boolean;
}

class SplineErrorBoundary extends Component<
  SplineErrorBoundaryProps,
  SplineErrorBoundaryState
> {
  constructor(props: SplineErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): SplineErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export interface CoffeeSceneProps {
  sceneUrl?: string;
  fallbackImageUrl?: string;
  className?: string;
  allowInteractionToggle?: boolean;
  onSceneReady?: (splineApp: Application) => void;
}

function isPlaceholderUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    !trimmed ||
    trimmed === PLACEHOLDER_SPLINE_URL ||
    trimmed.includes("your-coffee-scene-id") ||
    !trimmed.startsWith("https://")
  );
}

export default function CoffeeScene({
  sceneUrl,
  fallbackImageUrl,
  className = "",
  allowInteractionToggle = true,
  onSceneReady,
}: CoffeeSceneProps) {
  const resolvedUrl = useMemo(() => {
    const custom = sceneUrl?.trim();
    if (custom) return custom;
    return process.env.NEXT_PUBLIC_SPLINE_SCENE_URL ?? PLACEHOLDER_SPLINE_URL;
  }, [sceneUrl]);

  const isPlaceholder = useMemo(
    () => isPlaceholderUrl(resolvedUrl),
    [resolvedUrl]
  );

  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isInteractive, setIsInteractive] = useState(false);

  const handleLoad = useCallback(
    (splineApp: Application) => {
      setIsLoaded(true);
      onSceneReady?.(splineApp);
    },
    [onSceneReady]
  );

  const handleError = useCallback(() => {
    setHasError(true);
    setIsLoaded(true);
  }, []);

  const showFallback = isPlaceholder || hasError;

  return (
    <div
      className={`relative w-full h-full min-h-[380px] sm:min-h-[480px] lg:min-h-[560px] overflow-hidden select-none bg-[#111214] text-fg ${className}`}
      aria-label="Tampilan Visual Kopi Warkop Kita"
    >
      {/* Spline 3D Canvas Layer */}
      {!showFallback ? (
        <SplineErrorBoundary onError={handleError}>
          <div
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ease-out ${
              isLoaded ? "opacity-100" : "opacity-0"
            } ${
              isInteractive
                ? "pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
                : "pointer-events-none"
            }`}
          >
            <Spline
              scene={resolvedUrl}
              onLoad={handleLoad}
              onError={handleError}
              className="h-full w-full"
            />
          </div>
        </SplineErrorBoundary>
      ) : (
        /* Clean editorial coffee photography when no 3D scene URL is configured */
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              fallbackImageUrl ||
              "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1400&q=85"
            }
            alt="Seduhan Kopi Warkop Kita"
            className="absolute inset-0 h-full w-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111214] via-[#111214]/25 to-transparent" />

          <div className="relative z-10 p-7 sm:p-8">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/70">
              Seduhan Segar Setiap Hari
            </p>
            <p className="mt-1.5 font-serif text-3xl text-white">
              Disajikan hangat, tepat di meja Anda.
            </p>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/70">
              Dari kopi tubruk klasik hingga racikan espresso modern dan camilan
              hangat pendamping obrolan.
            </p>
          </div>
        </div>
      )}

      {/* Minimal monochrome loading indicator */}
      {!showFallback && !isLoaded && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#111214]/90"
        >
          <span className="h-7 w-7 rounded-full border border-white/20 border-t-white animate-spin" />
          <span className="mt-3 text-xs text-white/70">Memuat tampilan...</span>
        </div>
      )}

      {/* Scroll-safe interaction toggle when 3D scene is active */}
      {!showFallback && isLoaded && allowInteractionToggle && (
        <div className="pointer-events-auto absolute bottom-5 right-5 z-30">
          <button
            type="button"
            onClick={() => setIsInteractive((prev) => !prev)}
            aria-pressed={isInteractive}
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition-colors ${
              isInteractive
                ? "border-white bg-white text-[#111214]"
                : "border-white/25 bg-[#111214]/80 text-white/90 hover:border-white/60"
            }`}
          >
            {isInteractive ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Kunci Tampilan</span>
              </>
            ) : (
              <>
                <Hand className="h-3.5 w-3.5" />
                <span>Putar 3D</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
