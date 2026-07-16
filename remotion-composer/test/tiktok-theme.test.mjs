// Fixture-driven render test for the themed TikTokReel.
//
// Renders the composition's first frame twice — once with NO theme props and
// once with a full BrandVideoTheme fixture — and asserts three things:
//
//   1. both renders are 1080x1920 (resolution is preserved);
//   2. the un-themed render is byte-identical to a committed golden frame
//      (backward compatibility: absent props => the exact prior output);
//   3. the themed render differs from the un-themed one (the props take effect).
//
// This is the automated form of the backward-compat proof in the PR: additive
// props, existing renders unchanged. Run: `npm test` (node --test).
//
// The golden sha is pinned to THIS machine's Remotion + Chromium build. If you
// upgrade @remotion/* or move machines and (2) fails, re-baseline with:
//   npx remotion still src/index.tsx TikTokReel /tmp/f0.png --frame=0 --props=test/fixtures/default.props.json
//   shasum -a 256 /tmp/f0.png
// and only update GOLDEN_DEFAULT_F0_SHA if you have separately confirmed the
// default output is intentionally unchanged.

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const composer = join(here, "..");
const entry = join(composer, "src/index.tsx");
const fixtures = join(here, "fixtures");

const GOLDEN_DEFAULT_F0_SHA =
  "df18cd31c4004125ee967a4d77e2ea3313c7480c620eb169b46b14557402ccc0";

const work = mkdtempSync(join(tmpdir(), "tiktok-theme-"));

function renderStill(propsFixture, outName, frame = 0) {
  const out = join(work, outName);
  execFileSync(
    "npx",
    [
      "remotion",
      "still",
      entry,
      "TikTokReel",
      out,
      `--frame=${frame}`,
      `--props=${join(fixtures, propsFixture)}`,
    ],
    { cwd: composer, stdio: "pipe" },
  );
  return readFileSync(out);
}

function pngSize(buf) {
  // 8-byte PNG signature, then the IHDR chunk: length(4) + "IHDR"(4) + width(4) + height(4).
  assert.equal(buf.subarray(1, 4).toString("ascii"), "PNG", "not a PNG");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

let defaultPng;
let themedPng;

before(() => {
  defaultPng = renderStill("default.props.json", "default_f0.png");
  themedPng = renderStill("themed.props.json", "themed_f0.png");
});

test("un-themed first frame is 1080x1920", () => {
  assert.deepEqual(pngSize(defaultPng), { width: 1080, height: 1920 });
});

test("themed first frame is 1080x1920 (resolution preserved)", () => {
  assert.deepEqual(pngSize(themedPng), { width: 1080, height: 1920 });
});

test("un-themed first frame is byte-identical to the committed golden", () => {
  const got = sha256(defaultPng);
  assert.equal(
    got,
    GOLDEN_DEFAULT_F0_SHA,
    `default TikTokReel frame drifted (${got}). If you upgraded @remotion/* or ` +
      `changed machines, re-baseline per the header comment; otherwise a code ` +
      `change altered the default output — that is a backward-compat regression.`,
  );
});

test("themed props change the output", () => {
  assert.notEqual(
    sha256(themedPng),
    sha256(defaultPng),
    "themed render matched the un-themed render — theme props had no effect",
  );
});
