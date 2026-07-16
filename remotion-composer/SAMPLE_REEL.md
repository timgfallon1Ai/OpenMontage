# Themed TikTokReel — end-to-end sample render

The TikTokReel composition accepts an optional **BrandVideoTheme** (see the
props block in `src/TikTokReel.tsx`). A theme + a shot list are produced by the
`sovereign-brand-models` repo and fed in as render props. Nothing here
publishes; render is local only.

## Pipeline (pilot tenant: `atx`)

### 1. Derive the theme (sovereign-brand-models)
```bash
brandmodel theme --tenant atx --out tenants/atx/brand_video_theme.json
```
Emits `brand_video_theme.json`: `colors` (primary/secondary/accent from the
corpus palette), a bounded CSS-filter `grade`, `fonts`, a `pacing` preset, and a
royalty-free `music.slot` (null for atx — no mp3 in the tenant repo).

### 2. Rank real stills against a brief (sovereign-brand-models)
```bash
brandmodel shotlist --tenant atx \
  --brief "a clean product photo of a premium anti-fatigue floor mat" \
  --n 6 --out shotlist.json
```
Ranks the tenant's **eligible** (consented, non-tombstoned) corpus via the
SigLIP index. Honours `--exclude <sha|path>` / `--exclude-file` for pool-level
exclusions.

### 3. Assemble render props
Copy the ranked stills into `remotion-composer/public/atx/` (Remotion resolves
`backgroundImages` as `staticFile`-relative paths under `public/`), then build a
props JSON that maps the theme + shot list onto the composition:

```json
{
  "hook": "Floors that work as hard as you do.",
  "beats": ["Premium anti-fatigue matting.",
            "Built for the shop, the gym, the garage.",
            "Made in Texas. Trusted every single day."],
  "caption": "ATX Mats — built to stand on. [placeholder]",
  "handle": "@atxmats",
  "theme":       { "primary": "#2155a9", "secondary": "#242325", "accent": "#aa3221" },
  "gradeFilter": { "brightness": 1.0706, "contrast": 1.0394, "saturate": 0.8959 },
  "titleFont": "'Helvetica Neue', Arial, system-ui, sans-serif",
  "bodyFont":  "'Helvetica Neue', Arial, system-ui, sans-serif",
  "shotDurations": [60, 75, 75, 75, 75],
  "backgroundImages": ["atx/shot1.png","atx/shot2.png","atx/shot3.png",
                       "atx/shot4.png","atx/shot5.png","atx/shot6.png"],
  "audioSrc": ""
}
```
(Captions are placeholders. `audioSrc` is empty because atx has no royalty-free
music slot — the reel is silent rather than borrowing another tenant's bed.)

### 4. Render (this repo)
```bash
cd remotion-composer
npx remotion render src/index.tsx TikTokReel ~/Desktop/atx_sample_reel.mp4 \
  --props=/absolute/path/to/atx_sample.props.json
```
Output: 1080×1920, 30fps, 360 frames (12.0s), H.264 MP4.

## Backward compatibility
A render with **no** theme props is byte-for-byte identical to the pre-theme
output. Proven by `test/tiktok-theme.test.mjs` (run `npm test`), which renders
the first frame with and without a theme fixture and asserts the un-themed frame
matches a committed golden sha at 1080×1920, and that themed props change the
output.
