import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BrandTokens, ScenePhoto, fontStack, photoSrc } from "./brand";

/**
 * The stills+motion grammar shared by GBBReel and GBBStory.
 *
 * The academy's library is photographs, not footage, so motion has to come from
 * how the stills are treated: a slow Ken Burns push on every photo, brand-red
 * bands and scrims carrying the type, and a logo end card. That is the same
 * layout language the still compositor uses for feed graphics, which is the
 * point — a reel and a carousel from the same draft should look like one brand.
 *
 * Every colour and family here arrives via `brand`. Nothing is declared.
 */

/** Ken Burns: a slow zoom + drift, direction alternating by scene index. */
export const KenBurns: React.FC<{
  photo?: ScenePhoto | null;
  durationInFrames: number;
  index?: number;
  tint?: string;
}> = ({ photo, durationInFrames, index = 0, tint }) => {
  const frame = useCurrentFrame();
  const src = photoSrc(photo);
  if (!src) return null;

  // Alternating push/pull and opposite drift so consecutive photo scenes do not
  // read as the same move repeated — the tell that a reel is auto-generated.
  const pushIn = index % 2 === 0;
  const from = pushIn ? 1.06 : 1.18;
  const to = pushIn ? 1.18 : 1.06;
  const scale = interpolate(frame, [0, durationInFrames], [from, to], {
    extrapolateRight: "clamp",
  });
  const drift = interpolate(
    frame,
    [0, durationInFrames],
    pushIn ? [-18, 18] : [18, -18],
    { extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill>
      <Img
        src={src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale}) translateY(${drift}px)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: [
            "linear-gradient(180deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.34) 30%," +
              " rgba(0,0,0,0.44) 62%, rgba(0,0,0,0.84) 100%)",
            tint,
          ]
            .filter(Boolean)
            .join(", "),
        }}
      />
    </AbsoluteFill>
  );
};

/** The brand-red bar that sits above a headline — the sleeve's band motif. */
export const BrandBand: React.FC<{
  brand: BrandTokens;
  width?: number;
  top?: number;
  progress?: number;
}> = ({ brand, width = 132, top = 168, progress = 1 }) => (
  <div
    style={{
      position: "absolute",
      top,
      width: width * Math.max(0, Math.min(1, progress)),
      height: 12,
      borderRadius: 7,
      background: brand.primary,
    }}
  />
);

/**
 * A hairline rule in Cobalt. This is the ONLY place the accent appears: the
 * brand manual restricts it to rules and secondary callouts and warns against
 * excessive use, so it is a 4px underline and never a fill.
 */
export const AccentRule: React.FC<{ brand: BrandTokens; width?: number }> = ({
  brand,
  width = 180,
}) => (
  <div
    style={{
      width,
      height: 4,
      borderRadius: 2,
      background: brand.accent,
      opacity: 0.95,
    }}
  />
);

/** Headline/beat type on a legibility scrim. */
export const TextBlock: React.FC<{
  text: string;
  brand: BrandTokens;
  size: number;
  family?: string;
  weight?: number;
  color?: string;
  maxWidth?: number;
}> = ({ text, brand, size, family, weight = 700, color, maxWidth = 940 }) => (
  <div
    style={{
      fontFamily: fontStack(family ?? brand.fonts.heading),
      fontWeight: weight,
      fontSize: size,
      lineHeight: 1.1,
      color: color ?? brand.paper,
      textAlign: "center",
      textShadow: "0 4px 26px rgba(0,0,0,0.78)",
      padding: "0 64px",
      maxWidth,
      letterSpacing: -0.5,
    }}
  >
    {text}
  </div>
);

/**
 * A full-bleed ink band behind type that sits over a photo.
 *
 * The overall Ken Burns gradient darkens the top and bottom of the frame, but
 * the copy lands in the middle — the one place a gradient built to protect the
 * band and the handle is at its lightest. Over a bright mat or a white gi that
 * left the type marginal. This band is the fix: edge to edge so it reads as the
 * sleeve's band motif rather than a floating caption box, and feathered top and
 * bottom so the photo dissolves into it instead of stopping at a hard line.
 * `brand.ink` at 8-digit alpha, so the colour still comes from the manual.
 */
export const PhotoBand: React.FC<{
  brand: BrandTokens;
  children: React.ReactNode;
}> = ({ brand, children }) => (
  <div
    style={{
      // Positioned on purpose: `KenBurns` is an AbsoluteFill, so in-flow
      // content behind it can lose the paint order. Anything that has to sit
      // over the photo says so explicitly rather than relying on a transform
      // somewhere up the tree to have created a stacking context for it.
      position: "relative",
      width: "100%",
      padding: "44px 0",
      display: "flex",
      justifyContent: "center",
      background:
        `linear-gradient(180deg, ${brand.ink}00 0%, ${brand.ink}D9 16%,` +
        ` ${brand.ink}E6 50%, ${brand.ink}D9 84%, ${brand.ink}00 100%)`,
    }}
  >
    {children}
  </div>
);

/** A solid brand-red scrim band behind type — used when there is no photo. */
export const ScrimBand: React.FC<{
  brand: BrandTokens;
  children: React.ReactNode;
}> = ({ brand, children }) => (
  <div
    style={{
      background: brand.primary,
      padding: "28px 44px",
      borderRadius: 10,
      margin: "0 48px",
    }}
  >
    {children}
  </div>
);

export const HookScene: React.FC<{
  text: string;
  brand: BrandTokens;
  photo?: ScenePhoto | null;
  durationInFrames: number;
  size?: number;
}> = ({ text, brand, photo, durationInFrames, size = 88 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const scale = interpolate(pop, [0, 1], [0.84, 1]);
  const hasPhoto = Boolean(photoSrc(photo));
  const headline = <TextBlock text={text} brand={brand} size={size} />;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(158deg, ${brand.primary} 0%, ${brand.surface} 100%)`,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <KenBurns
        photo={photo}
        durationInFrames={durationInFrames}
        index={0}
        tint={`${brand.primary}22`}
      />
      <BrandBand brand={brand} progress={pop} />
      <div
        style={{
          position: "relative",
          transform: `scale(${scale})`,
          opacity: pop,
          width: "100%",
          display: "flex",
          justifyContent: "center",
        }}
      >
        {hasPhoto ? <PhotoBand brand={brand}>{headline}</PhotoBand> : headline}
      </div>
    </AbsoluteFill>
  );
};

export const BeatScene: React.FC<{
  text: string;
  brand: BrandTokens;
  index: number;
  photo?: ScenePhoto | null;
  durationInFrames: number;
  size?: number;
}> = ({ text, brand, index, photo, durationInFrames, size = 70 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const y = interpolate(rise, [0, 1], [56, 0]);
  const even = index % 2 === 0;
  const hasPhoto = Boolean(photoSrc(photo));
  return (
    <AbsoluteFill
      style={{
        background: even
          ? `linear-gradient(180deg, ${brand.surface} 0%, ${brand.ink} 100%)`
          : `linear-gradient(180deg, ${brand.ink} 0%, ${brand.surface} 100%)`,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <KenBurns photo={photo} durationInFrames={durationInFrames} index={index + 1} />
      <BrandBand brand={brand} progress={rise} />
      <div
        style={{
          position: "relative",
          transform: `translateY(${y}px)`,
          opacity: rise,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 22,
        }}
      >
        {hasPhoto ? (
          <PhotoBand brand={brand}>
            <TextBlock
              text={text}
              brand={brand}
              size={size}
              family={brand.fonts.subheading}
            />
          </PhotoBand>
        ) : (
          <ScrimBand brand={brand}>
            <TextBlock
              text={text}
              brand={brand}
              size={size}
              family={brand.fonts.subheading}
              maxWidth={820}
            />
          </ScrimBand>
        )}
      </div>
    </AbsoluteFill>
  );
};

/** End card: logo (when the host staged one), CTA, accent rule, handle. */
export const EndCard: React.FC<{
  text: string;
  handle: string;
  brand: BrandTokens;
  photo?: ScenePhoto | null;
  durationInFrames: number;
  logoSrc?: string;
  size?: number;
}> = ({ text, handle, brand, photo, durationInFrames, logoSrc, size = 76 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  const hasPhoto = Boolean(photoSrc(photo));

  // CTA, rule and handle travel together: they are one lockup, so when a photo
  // is behind them they get one band rather than three separate scrims.
  const lockup = (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 34,
      }}
    >
      <div
        style={{
          opacity: pop,
          transform: `scale(${interpolate(pop, [0, 1], [0.88, 1])})`,
        }}
      >
        <TextBlock text={text} brand={brand} size={size} />
      </div>
      <AccentRule brand={brand} />
      <div
        style={{
          fontFamily: fontStack(brand.fonts.caption),
          fontWeight: 700,
          fontSize: 44,
          color: brand.paper,
          opacity: interpolate(frame, [10, 26], [0, 1], { extrapolateRight: "clamp" }),
          textShadow: "0 4px 24px rgba(0,0,0,0.75)",
        }}
      >
        {handle}
      </div>
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 38%, ${brand.primary} 0%, ${brand.surface} 100%)`,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "column",
        gap: 34,
      }}
    >
      <KenBurns
        photo={photo}
        durationInFrames={durationInFrames}
        index={2}
        tint={`${brand.primary}44`}
      />
      {logoSrc ? (
        <Img
          src={logoSrc}
          style={{
            width: 300,
            objectFit: "contain",
            opacity: pop,
            transform: `scale(${interpolate(pop, [0, 1], [0.88, 1])})`,
          }}
        />
      ) : null}
      {hasPhoto ? <PhotoBand brand={brand}>{lockup}</PhotoBand> : lockup}
    </AbsoluteFill>
  );
};
