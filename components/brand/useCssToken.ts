"use client";

import { useMemo, useSyncExternalStore } from "react";
import { rgbTripletToCss, rgbTripletToHex } from "@/util/color";

export type ResolvedColor = {
  triplet: string;
  alpha: number;
  hex: string;
  rgbCss: string;
  ready: boolean;
};

const EMPTY: ResolvedColor = {
  triplet: "",
  alpha: 1,
  hex: "",
  rgbCss: "",
  ready: false,
};

const subscribe = () => () => {};
const readToken = (cssVar: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();

/** Reads a plain (non-color) CSS custom property, e.g. a radius or spacing value. */
export function useCssRawToken(cssVar: string): string {
  return useSyncExternalStore(
    subscribe,
    () => readToken(cssVar),
    () => "",
  );
}

/**
 * Reads a color token straight off :root at render time — this is what
 * keeps the brand guide from ever holding a hardcoded copy of a color.
 */
export function useCssToken(cssVar: string, alphaVar?: string): ResolvedColor {
  const triplet = useCssRawToken(cssVar);
  const rawAlpha = useSyncExternalStore(
    subscribe,
    () => (alphaVar ? readToken(alphaVar) : ""),
    () => "",
  );

  return useMemo(() => {
    if (!triplet) return EMPTY;
    const alpha = alphaVar ? parseFloat(rawAlpha || "1") : 1;
    return {
      triplet,
      alpha,
      hex: rgbTripletToHex(triplet),
      rgbCss: rgbTripletToCss(triplet, alphaVar ? alpha : undefined),
      ready: true,
    };
  }, [triplet, rawAlpha, alphaVar]);
}
