import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  staticFile,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * TikTokReel — a vertical (1080x1920) short-form composition driven by a
 * generated script: a first-1-2s HOOK, a sequence of quick captioned BEATS,
 * and a CTA end card. TikTok-native (hook-first, bold captions, fast cuts),
 * not a recycled landscape explainer. Brand-styled; GBB defaults to crimson.
 *
 * Real footage: when `backgroundImages` are supplied (staticFile-relative
 * paths under public/, e.g. "gym/gym03.jpg"), each scene shows a real photo
 * behind the text with a slow Ken-Burns drift and a dark scrim for legibility
 * — so the video shows the actual academy and its members, not flat cards.
 * When absent it falls back to the original brand gradients. When `audioSrc`
 * is supplied it plays a music bed under the whole reel (gentle in/out fade).
 *
 * BrandVideoTheme (optional, additive — see below): a sovereign-brand-models
 * `brand_video_theme.json` can drive the reel's colours, a subtle CSS-filter
 * grade on the footage, the typeface, and the per-shot cut lengths. Every one
 * of these props is OPTIONAL and defaults to the exact prior behaviour: a reel
 * rendered without them is byte-for-byte identical to before the theme props
 * existed. This is proven by a render diff, not asserted — see the repo's
 * test/tiktok-theme.test.mjs.
 *
 * Props are produced by gbb-os room/marketing/sums/tiktok_video.build_render_plan
 * from an approved SUMS TikTok video draft. Nothing here posts anything.
 */

/** Optional theme colours. Any field absent falls back to the flat props. */
export interface TikTokThemeColors {
  /** Signature brand colour — hook gradient + end card. Falls back to brandColor. */
  primary?: string;
  /** Structural dark base for beat backgrounds. Falls back to accentColor. */
  secondary?: string;
  /** Vivid pop for the beat divider bar. Falls back to the resolved brand colour. */
  accent?: string;
}

/**
 * A subtle CSS-filter grade applied to the FOOTAGE (never the text). Pass
 * either explicit channels or a ready `css` string. Absent ⇒ no filter is set
 * on the image element at all, so a photo scene renders exactly as before.
 */
export interface TikTokGrade {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  css?: string;
}

export interface TikTokReelProps {
  hook: string;
  beats: string[];
  caption: string;
  handle: string;
  brandColor: string;
  accentColor: string;
  /** staticFile-relative image paths (under public/), one rotated per scene. */
  backgroundImages: string[];
  /** staticFile-relative audio path (under public/) for the music bed. */
  audioSrc: string;

  // --- optional BrandVideoTheme inputs (all additive, all backward-compatible) ---
  /** Theme colours; any subset overrides brandColor/accentColor + divider. */
  theme?: TikTokThemeColors;
  /** CSS-filter grade for footage. Absent ⇒ footage ungraded (prior behaviour). */
  gradeFilter?: TikTokGrade;
  /** Typeface for hook/beat/CTA captions. Absent ⇒ the original FONT. */
  titleFont?: string;
  /** Typeface for the @handle. Absent ⇒ the original FONT. */
  bodyFont?: string;
  /**
   * Per-shot durations in frames: [hook, ...oneBeatEach, end]. Length must be
   * beats.length + 2 to take effect; otherwise the constants below are used.
   * Absent ⇒ HOOK/BEAT/END constants (prior behaviour, identical duration).
   */
  shotDurations?: number[];

  // Remotion's Composition/CalculateMetadataFunction constrain props to
  // Record<string, unknown>; this index signature satisfies that.
  [key: string]: unknown;
}

export const TIKTOK_DEFAULTS: TikTokReelProps = {
  hook: "Your first BJJ class is on us.",
  beats: [
    "Family-first Brazilian Jiu-Jitsu in Buda, TX.",
    "Kids, teens, and adults — all levels welcome.",
    "Real self-defense. Real community.",
  ],
  caption: "Try a free class this week 🥋",
  handle: "@gbbudatx",
  brandColor: "#E2211C",
  accentColor: "#111827",
  backgroundImages: [],
  audioSrc: "",
};

const FONT = "'Helvetica Neue', Arial, system-ui, sans-serif";
const HOOK_FRAMES = 60; // ~2s hook
const BEAT_FRAMES = 75; // ~2.5s per beat
const END_FRAMES = 75; // ~2.5s CTA card

/** Resolved theme — every field a concrete value, filled from props ± defaults. */
interface ResolvedTheme {
  brand: string;
  secondary: string;
  accent: string;
  titleFont: string;
  bodyFont: string;
  /** CSS filter string for footage, or undefined to leave the image ungraded. */
  filter?: string;
  hookFrames: number;
  beatDurations: number[];
  endFrames: number;
}

function gradeToFilter(g?: TikTokGrade): string | undefined {
  if (!g) return undefined;
  if (g.css) return g.css;
  const parts: string[] = [];
  if (g.brightness != null) parts.push(`brightness(${g.brightness})`);
  if (g.contrast != null) parts.push(`contrast(${g.contrast})`);
  if (g.saturate != null) parts.push(`saturate(${g.saturate})`);
  return parts.length ? parts.join(" ") : undefined;
}

/**
 * Fold the optional theme props into concrete values. With no theme props this
 * returns exactly the prior constants/colours, which is what keeps an unthemed
 * render byte-identical.
 */
function resolveTheme(p: TikTokReelProps, nBeats: number): ResolvedTheme {
  const brand = p.theme?.primary ?? p.brandColor;
  const secondary = p.theme?.secondary ?? p.accentColor;
  // Divider accent defaults to the brand colour — the exact value the beat
  // divider used before this prop existed.
  const accent = p.theme?.accent ?? brand;

  const sd = p.shotDurations;
  let hookFrames = HOOK_FRAMES;
  let endFrames = END_FRAMES;
  let beatDurations = new Array(nBeats).fill(BEAT_FRAMES);
  if (sd && sd.length === nBeats + 2) {
    hookFrames = sd[0];
    beatDurations = sd.slice(1, 1 + nBeats);
    endFrames = sd[sd.length - 1];
  }

  return {
    brand,
    secondary,
    accent,
    titleFont: p.titleFont ?? FONT,
    bodyFont: p.bodyFont ?? FONT,
    filter: gradeToFilter(p.gradeFilter),
    hookFrames,
    beatDurations,
    endFrames,
  };
}

/**
 * Total reel length. Uses per-shot durations when a valid list is supplied,
 * else the constants — so the default duration is unchanged.
 */
export function tiktokDurationFrames(props: Partial<TikTokReelProps>): number {
  const nBeats = props.beats?.length ? props.beats.length : TIKTOK_DEFAULTS.beats.length;
  const sd = props.shotDurations;
  if (sd && sd.length === nBeats + 2) {
    return sd.reduce((a, b) => a + b, 0);
  }
  return HOOK_FRAMES + nBeats * BEAT_FRAMES + END_FRAMES;
}

/**
 * A real photo behind a scene: a slow Ken-Burns zoom/drift over the clip's
 * own duration plus a dark scrim so white captions stay readable. `tint`
 * biases the scrim toward the scene's palette so photo scenes still read as
 * on-brand rather than generic. `filter` optionally grades the footage.
 */
const PhotoBackdrop: React.FC<{
  src: string;
  durationInFrames: number;
  tint?: string;
  filter?: string;
}> = ({ src, durationInFrames, tint = "rgba(0,0,0,0.0)", filter }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [1.08, 1.18], {
    extrapolateRight: "clamp",
  });
  const drift = interpolate(frame, [0, durationInFrames], [-16, 16], {
    extrapolateRight: "clamp",
  });
  // Build the image style so `filter` is present ONLY when a grade is supplied;
  // an ungraded scene has no filter key and renders exactly as it always did.
  const imgStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: `scale(${scale}) translateY(${drift}px)`,
  };
  if (filter) imgStyle.filter = filter;
  return (
    <AbsoluteFill>
      <Img src={staticFile(src)} style={imgStyle} />
      {/* legibility scrim: darker top & bottom, plus a subtle brand tint */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 38%, rgba(0,0,0,0.35) 62%, rgba(0,0,0,0.78) 100%), ${tint}`,
        }}
      />
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ text: string; size: number; color?: string; font?: string }> = ({
  text,
  size,
  color = "#FFFFFF",
  font = FONT,
}) => (
  <div
    style={{
      fontFamily: font,
      fontWeight: 800,
      fontSize: size,
      lineHeight: 1.12,
      color,
      textAlign: "center",
      textShadow: "0 4px 24px rgba(0,0,0,0.75)",
      padding: "0 70px",
      letterSpacing: -1,
    }}
  >
    {text}
  </div>
);

const HookScene: React.FC<{
  hook: string;
  brandColor: string;
  photo?: string;
  durationInFrames: number;
  font: string;
  filter?: string;
}> = ({ hook, brandColor, photo, durationInFrames, font, filter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const scale = interpolate(pop, [0, 1], [0.8, 1]);
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, ${brandColor} 0%, #7a0f0a 100%)`,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {photo && (
        <PhotoBackdrop
          src={photo}
          durationInFrames={durationInFrames}
          tint={`${brandColor}22`}
          filter={filter}
        />
      )}
      <div style={{ transform: `scale(${scale})`, opacity: pop }}>
        <Caption text={hook} size={92} font={font} />
      </div>
    </AbsoluteFill>
  );
};

const BeatScene: React.FC<{
  text: string;
  index: number;
  brandColor: string;
  accentColor: string;
  photo?: string;
  durationInFrames: number;
  font: string;
  filter?: string;
}> = ({ text, index, brandColor, accentColor, photo, durationInFrames, font, filter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const y = interpolate(rise, [0, 1], [60, 0]);
  const even = index % 2 === 0;
  return (
    <AbsoluteFill
      style={{
        background: even
          ? `linear-gradient(180deg, ${accentColor} 0%, #000000 100%)`
          : `linear-gradient(180deg, #000000 0%, ${accentColor} 100%)`,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {photo && (
        <PhotoBackdrop src={photo} durationInFrames={durationInFrames} filter={filter} />
      )}
      <div
        style={{
          position: "absolute",
          top: 140,
          width: 90,
          height: 10,
          borderRadius: 6,
          background: brandColor,
        }}
      />
      <div style={{ transform: `translateY(${y}px)`, opacity: rise }}>
        <Caption text={text} size={72} font={font} />
      </div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{
  caption: string;
  handle: string;
  brandColor: string;
  photo?: string;
  durationInFrames: number;
  titleFont: string;
  bodyFont: string;
  filter?: string;
}> = ({ caption, handle, brandColor, photo, durationInFrames, titleFont, bodyFont, filter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 40%, ${brandColor} 0%, #4a0906 100%)`,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "column",
        gap: 40,
      }}
    >
      {photo && (
        <PhotoBackdrop
          src={photo}
          durationInFrames={durationInFrames}
          tint={`${brandColor}44`}
          filter={filter}
        />
      )}
      <div style={{ opacity: pop, transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})` }}>
        <Caption text={caption} size={80} font={titleFont} />
      </div>
      <div
        style={{
          fontFamily: bodyFont,
          fontWeight: 700,
          fontSize: 46,
          color: "#FFFFFF",
          opacity: interpolate(frame, [12, 28], [0, 1], { extrapolateRight: "clamp" }),
          textShadow: "0 4px 24px rgba(0,0,0,0.75)",
        }}
      >
        {handle}
      </div>
    </AbsoluteFill>
  );
};

export const TikTokReel: React.FC<TikTokReelProps> = (props) => {
  const p = { ...TIKTOK_DEFAULTS, ...props };
  const beats = p.beats.length ? p.beats : TIKTOK_DEFAULTS.beats;
  const t = resolveTheme(p, beats.length);
  const imgs = p.backgroundImages ?? [];
  // Rotate the photo pool across scenes so no clip repeats back-to-back.
  const photoAt = (i: number): string | undefined =>
    imgs.length ? imgs[i % imgs.length] : undefined;
  let cursor = 0;
  const hookPhoto = photoAt(0);
  const endPhoto = photoAt(beats.length + 1);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {p.audioSrc ? <Audio src={staticFile(p.audioSrc)} volume={0.55} /> : null}
      <Sequence from={cursor} durationInFrames={t.hookFrames}>
        <HookScene
          hook={p.hook}
          brandColor={t.brand}
          photo={hookPhoto}
          durationInFrames={t.hookFrames}
          font={t.titleFont}
          filter={t.filter}
        />
      </Sequence>
      {(() => {
        cursor += t.hookFrames;
        return beats.map((text, i) => {
          const dur = t.beatDurations[i];
          const seq = (
            <Sequence key={i} from={cursor} durationInFrames={dur}>
              <BeatScene
                text={text}
                index={i}
                brandColor={t.accent}
                accentColor={t.secondary}
                photo={photoAt(i + 1)}
                durationInFrames={dur}
                font={t.titleFont}
                filter={t.filter}
              />
            </Sequence>
          );
          cursor += dur;
          return seq;
        });
      })()}
      <Sequence from={cursor} durationInFrames={t.endFrames}>
        <EndCard
          caption={p.caption}
          handle={p.handle}
          brandColor={t.brand}
          photo={endPhoto}
          durationInFrames={t.endFrames}
          titleFont={t.titleFont}
          bodyFont={t.bodyFont}
          filter={t.filter}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
