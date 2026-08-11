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
 * GBBStory — the 9:16 story card. Same grammar as GBBReel, sized for a surface
 * where the viewer's thumb is already moving: a 15s ceiling, one or two beats,
 * and type a step larger so it reads at a glance rather than rewarding a pause.
 *
 * It is a separate composition rather than a `variant` prop on GBBReel because
 * the two are rendered by separate `npx remotion render` invocations against
 * separate plans, and a composition id is the only thing that CLI selects on.
 * Everything they share lives in `gbb/scenes`.
 *
 * As with GBBReel: no brand value is declared here, and no media is discovered
 * here. Both arrive on the plan from gbb-os.
 */

export const GBB_STORY_FALLBACK_SECONDS = 9.5;

export const GBB_STORY_DEFAULTS: GBBPlanProps = {
  schemaVersion: 1,
  channel: "instagram",
  format: "story",
  fps: 30,
  handle: "",
  fontPublicDir: "fonts",
  scenes: [
    { kind: "hook", text: "Hook line", durationSeconds: 2 },
    { kind: "beat", text: "One beat", durationSeconds: 2.5 },
    { kind: "endcard", text: "Call to action", durationSeconds: 2.5 },
  ],
  audioSrc: "",
};

export function gbbStoryDurationFrames(props: GBBPlanProps): number {
  return planDurationFrames(props, GBB_STORY_FALLBACK_SECONDS);
}

export const GBBStory: React.FC<GBBPlanProps> = (props) => {
  const plan = { ...GBB_STORY_DEFAULTS, ...props };
  const brand = resolveBrand(plan.brand);
  const fps = plan.fps && plan.fps > 0 ? plan.fps : 30;
  const scenes = plan.scenes?.length ? plan.scenes : GBB_STORY_DEFAULTS.scenes!;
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
      {audio ? <Audio src={audio} volume={0.5} /> : null}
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
                size={96}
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
                size={82}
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
              size={78}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
