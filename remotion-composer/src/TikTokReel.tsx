import {
  AbsoluteFill,
  interpolate,
  spring,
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
 * Props are produced by gbb-os room/marketing/sums/tiktok_video.build_render_plan
 * from an approved SUMS TikTok video draft. Nothing here posts anything.
 */
export interface TikTokReelProps {
  hook: string;
  beats: string[];
  caption: string;
  handle: string;
  brandColor: string;
  accentColor: string;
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
};

const FONT = "'Helvetica Neue', Arial, system-ui, sans-serif";
const HOOK_FRAMES = 60; // ~2s hook
const BEAT_FRAMES = 75; // ~2.5s per beat
const END_FRAMES = 75; // ~2.5s CTA card

export function tiktokDurationFrames(props: Partial<TikTokReelProps>): number {
  const beats = props.beats?.length ? props.beats.length : TIKTOK_DEFAULTS.beats.length;
  return HOOK_FRAMES + beats * BEAT_FRAMES + END_FRAMES;
}

const Caption: React.FC<{ text: string; size: number; color?: string }> = ({
  text,
  size,
  color = "#FFFFFF",
}) => (
  <div
    style={{
      fontFamily: FONT,
      fontWeight: 800,
      fontSize: size,
      lineHeight: 1.12,
      color,
      textAlign: "center",
      textShadow: "0 4px 24px rgba(0,0,0,0.55)",
      padding: "0 70px",
      letterSpacing: -1,
    }}
  >
    {text}
  </div>
);

const HookScene: React.FC<{ hook: string; brandColor: string }> = ({ hook, brandColor }) => {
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
      <div style={{ transform: `scale(${scale})`, opacity: pop }}>
        <Caption text={hook} size={92} />
      </div>
    </AbsoluteFill>
  );
};

const BeatScene: React.FC<{ text: string; index: number; brandColor: string; accentColor: string }> = ({
  text,
  index,
  brandColor,
  accentColor,
}) => {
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
        <Caption text={text} size={72} />
      </div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{ caption: string; handle: string; brandColor: string }> = ({
  caption,
  handle,
  brandColor,
}) => {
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
      <div style={{ opacity: pop, transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})` }}>
        <Caption text={caption} size={80} />
      </div>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 46,
          color: "#FFFFFF",
          opacity: interpolate(frame, [12, 28], [0, 1], { extrapolateRight: "clamp" }),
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
  let cursor = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Sequence from={cursor} durationInFrames={HOOK_FRAMES}>
        <HookScene hook={p.hook} brandColor={p.brandColor} />
      </Sequence>
      {(() => {
        cursor += HOOK_FRAMES;
        return beats.map((text, i) => {
          const seq = (
            <Sequence key={i} from={cursor} durationInFrames={BEAT_FRAMES}>
              <BeatScene text={text} index={i} brandColor={p.brandColor} accentColor={p.accentColor} />
            </Sequence>
          );
          cursor += BEAT_FRAMES;
          return seq;
        });
      })()}
      <Sequence from={cursor} durationInFrames={END_FRAMES}>
        <EndCard caption={p.caption} handle={p.handle} brandColor={p.brandColor} />
      </Sequence>
    </AbsoluteFill>
  );
};
