import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import {
  GBBPlanProps,
  fontFaceCss,
  planDurationFrames,
  resolveBrand,
} from "./gbb/brand";
import { BeatScene, EndCard, HookScene } from "./gbb/scenes";

/**
 * GBBReel — the channel-agnostic 9:16 reel. Instagram Reels, Facebook video and
 * YouTube Shorts all render this composition; only the duration budget differs,
 * and that budget is decided upstream in gbb-os (`reel_plans.REEL_SPECS`, whose
 * ceilings mirror each connector's own `RenditionSpec`) rather than here. A
 * composition that trimmed its own length would be a second opinion about what
 * the platform accepts, and the publish guard only listens to the first.
 *
 * Driven ENTIRELY by the plan: scenes, their durations, their photos, and the
 * brand tokens all arrive as props. There is no brand value in this file.
 *
 * Photos on `scene.photo` came from gbb-os's consent-enforced pool selection
 * (`store.pick_gym_photo_asset`) or from the art already attached to the
 * approved draft. This composition renders what it is given and never discovers
 * media on its own — a directory glob here would put an unvetted face on screen.
 */

export const GBB_REEL_FALLBACK_SECONDS = 12;

export const GBB_REEL_DEFAULTS: GBBPlanProps = {
  schemaVersion: 1,
  channel: "instagram",
  format: "reel",
  fps: 30,
  handle: "",
  fontPublicDir: "fonts",
  scenes: [
    { kind: "hook", text: "Hook line", durationSeconds: 2 },
    { kind: "beat", text: "Beat one", durationSeconds: 2.5 },
    { kind: "beat", text: "Beat two", durationSeconds: 2.5 },
    { kind: "endcard", text: "Call to action", durationSeconds: 2.5 },
  ],
  audioSrc: "",
};

export function gbbReelDurationFrames(props: GBBPlanProps): number {
  return planDurationFrames(props, GBB_REEL_FALLBACK_SECONDS);
}

export const GBBReel: React.FC<GBBPlanProps> = (props) => {
  const plan = { ...GBB_REEL_DEFAULTS, ...props };
  const brand = resolveBrand(plan.brand);
  const fps = plan.fps && plan.fps > 0 ? plan.fps : 30;
  const scenes = plan.scenes?.length ? plan.scenes : GBB_REEL_DEFAULTS.scenes!;
  const css = fontFaceCss(brand.fonts, plan.fontPublicDir);

  let logo: string | undefined;
  if (plan.logoSrc) {
    try {
      logo = staticFile(plan.logoSrc);
    } catch {
      logo = undefined;
    }
  }

  let audio: string | undefined;
  if (plan.audioSrc) {
    try {
      audio = staticFile(plan.audioSrc);
    } catch {
      audio = undefined;
    }
  }

  let cursor = 0;
  let beatIndex = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: brand.ink }}>
      {css ? <style>{css}</style> : null}
      {audio ? <Audio src={audio} volume={0.55} /> : null}
      {scenes.map((scene, i) => {
        const frames = Math.max(1, Math.round((scene.durationSeconds || 0) * fps));
        const from = cursor;
        cursor += frames;
        const key = `${scene.kind}-${i}`;

        if (scene.kind === "hook") {
          return (
            <Sequence key={key} from={from} durationInFrames={frames}>
              <HookScene
                text={scene.text}
                brand={brand}
                photo={scene.photo}
                durationInFrames={frames}
              />
            </Sequence>
          );
        }
        if (scene.kind === "endcard") {
          return (
            <Sequence key={key} from={from} durationInFrames={frames}>
              <EndCard
                text={scene.text}
                handle={plan.handle ?? ""}
                brand={brand}
                photo={scene.photo}
                durationInFrames={frames}
                logoSrc={logo}
              />
            </Sequence>
          );
        }
        const index = beatIndex++;
        return (
          <Sequence key={key} from={from} durationInFrames={frames}>
            <BeatScene
              text={scene.text}
              brand={brand}
              index={index}
              photo={scene.photo}
              durationInFrames={frames}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
