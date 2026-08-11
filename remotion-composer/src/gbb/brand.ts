import { staticFile } from "remotion";

/**
 * GBB brand plumbing for the GBBReel / GBBStory compositions.
 *
 * The single rule here: **this file declares no brand values.** Every colour and
 * every font family name arrives on the plan, which gbb-os builds by reading
 * `room_config/brand.toml` through its `brand_kit` module. That TOML is the
 * licensed Gracie Barra Brand Manual, and it is the only place a brand value is
 * allowed to live — a hex literal in this repo is a second copy that a manual
 * revision cannot reach, which is exactly the drift the gbb-os side was just
 * fixed to stop. The `FALLBACK_BRAND` below is neutral greyscale on purpose: it
 * exists so the composition still renders in the Remotion Studio preview with no
 * props, and it must never look like a plausible brand palette.
 *
 * Fonts are AdihausDIN, licensed for the private gbb-os repo. They are NOT
 * vendored here — this repository is public. The render host copies the faces it
 * needs into `remotion-composer/public/fonts/` (already gitignored, so a copy
 * cannot be committed) immediately before rendering; see the runbook in gbb-os
 * at `docs/runbooks/reel-render-worker.md`. When the directory is absent the `@font-face`
 * rules simply fail to resolve and the CSS stack falls through to a system sans,
 * so a missing font costs typography, never the render.
 */

export interface BrandFonts {
  heading: string;
  subheading: string;
  body: string;
  caption: string;
}

export interface BrandTokens {
  /** Gracie Barra Official Red — headlines, bands, primary marks. */
  primary: string;
  /** Cobalt. ACCENT ONLY: hairline rules and CTA underlines, never a fill. */
  accent: string;
  /** Almost Black. The manual forbids pure black on digital displays. */
  ink: string;
  /** Almost White. Likewise never pure white. */
  paper: string;
  /** Dark backdrop base for scene gradients (the ink value). */
  surface: string;
  fonts: BrandFonts;
}

export interface ScenePhoto {
  /** Where this photo came from — `gym_pool` photos passed the consent filter. */
  source?: string;
  assetId?: string | null;
  /** An absolute URL, or a path under `public/` when `staticFile` is true. */
  src: string;
  staticFile?: boolean;
}

export interface PlanScene {
  kind: "hook" | "beat" | "endcard" | string;
  text: string;
  durationSeconds: number;
  photo?: ScenePhoto | null;
}

export interface GBBPlanProps {
  schemaVersion?: number;
  channel?: string;
  format?: string;
  fps?: number;
  durationSeconds?: number;
  brand?: Partial<BrandTokens>;
  scenes?: PlanScene[];
  handle?: string;
  title?: string;
  socialCaption?: string;
  /** Informational: where the render host copied the fonts FROM. */
  fontDir?: string;
  /** Directory under `public/` holding the .ttf faces. */
  fontPublicDir?: string;
  /** Path under `public/` to the wordmark/badge PNG, if the host staged one. */
  logoSrc?: string;
  audioSrc?: string;
  [key: string]: unknown;
}

/**
 * Neutral greyscale stand-in for a props-less Studio preview. Deliberately NOT
 * the brand: if a render ever ships in these colours it should be obvious at a
 * glance that the plan failed to supply tokens.
 */
export const FALLBACK_BRAND: BrandTokens = {
  primary: "#6B7280",
  accent: "#374151",
  ink: "#111111",
  paper: "#F5F5F5",
  surface: "#111111",
  fonts: {
    heading: "",
    subheading: "",
    body: "",
    caption: "",
  },
};

export function resolveBrand(brand?: Partial<BrandTokens>): BrandTokens {
  return {
    ...FALLBACK_BRAND,
    ...(brand ?? {}),
    fonts: { ...FALLBACK_BRAND.fonts, ...(brand?.fonts ?? {}) },
  };
}

const SYSTEM_STACK = `'Helvetica Neue', Arial, system-ui, sans-serif`;

/** A CSS font stack for one role, always ending in a system fallback. */
export function fontStack(family: string): string {
  const name = (family || "").trim();
  return name ? `'${name}', ${SYSTEM_STACK}` : SYSTEM_STACK;
}

/**
 * `@font-face` rules for the distinct families a plan names.
 *
 * Emitted as a plain <style> string rather than through `@remotion/fonts`
 * because the faces are local `.ttf` files staged under `public/` by the render
 * host, not a package or a Google font. `staticFile()` resolves them against the
 * same origin Remotion serves the bundle from, which is what keeps the headless
 * Chromium load from tripping over a cross-origin or `file://` fetch.
 */
export function fontFaceCss(fonts: BrandFonts, publicDir = "fonts"): string {
  const dir = (publicDir || "fonts").replace(/^\/+|\/+$/g, "");
  const families = Array.from(
    new Set([fonts.heading, fonts.subheading, fonts.body, fonts.caption].filter(Boolean)),
  );
  return families
    .map((family) => {
      let url: string;
      try {
        url = staticFile(`${dir}/${family}.ttf`);
      } catch {
        return "";
      }
      return `@font-face{font-family:'${family}';src:url('${url}') format('truetype');font-display:block;}`;
    })
    .filter(Boolean)
    .join("\n");
}

/** Resolve a scene photo to something an <Img src> can load. */
export function photoSrc(photo?: ScenePhoto | null): string | undefined {
  if (!photo || !photo.src) return undefined;
  return photo.staticFile ? staticFile(photo.src) : photo.src;
}

/** Total frames for a plan's scenes, with a floor so a render is never empty. */
export function planDurationFrames(props: GBBPlanProps, fallbackSeconds: number): number {
  const fps = props.fps && props.fps > 0 ? props.fps : 30;
  const scenes = props.scenes ?? [];
  const seconds = scenes.length
    ? scenes.reduce((total, scene) => total + (scene.durationSeconds || 0), 0)
    : fallbackSeconds;
  return Math.max(1, Math.round(seconds * fps));
}
