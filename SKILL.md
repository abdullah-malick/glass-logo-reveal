---
name: glass-logo-reveal
description: Turn an SVG logo into a glass-lens reveal animation, where a thick glass tile grows over the logo, bends it with a rainbow fringe at the rim and dissolves to leave the flat logo. Renders MP4, WebM, GIF or a still, and can add the effect to a website as an opening intro. Use it when someone asks for a glass, lens, refraction or liquid-glass logo reveal, a logo intro or sting, an animated logo for social posts, or a WebGL logo intro for a site.
---

# Glass logo reveal

This skill renders one fixed animation, about 2.4 seconds long, for any SVG logo. The look is tuned already. Your job is to get the logo in, pick the size and colours, render, and check the result.

Paths below are relative to this skill's folder.

## 1. Get the logo

The input has to be an SVG with a transparent background and a `viewBox` (or a width and height).

- If the user gives a PNG or JPG, ask for the SVG. A traced raster logo looks soft once the glass magnifies it 2x.
- If the SVG has a background rectangle, remove it, or the whole square becomes the "logo".
- The reveal draws the logo in one colour. With `--ink auto` (the default) it uses the logo's average colour. For a multi-colour logo, pass `--ink` with the brand colour and tell the user the logo renders in one colour.

## 2. Check the tools

```bash
python3 -c "import playwright" && ffmpeg -version | head -1
```

If either is missing:

```bash
pip install playwright && python3 -m playwright install chromium
```

Install ffmpeg with the system package manager (`brew install ffmpeg` on macOS).

## 3. Render

```bash
python3 scripts/render.py --logo path/to/logo.svg --out reveal.mp4
```

| Option | Default | Use |
|---|---|---|
| `--out` | `glass-reveal.mp4` | `.mp4`, `.webm`, `.gif`, or `.png` for one still |
| `--w`, `--h` | 1920, 1080 | Frame size. 1080×1080 for feeds, 1080×1920 for stories and reels |
| `--bg` | `#dcdcdc` | Background colour |
| `--ink` | `auto` | Logo colour, or `auto` to take it from the SVG |
| `--size` | 300 | Logo width at rest, out of a 966 px tall frame. The glass is 542 |
| `--hold` | 0 | Extra seconds on the final logo |
| `--fps` | 60 | Frame rate. GIFs always use 30 |
| `--at` | 0.6 | For a `.png`, the moment to capture, in seconds |
| `--gpu` | off | Render on the GPU. Much faster; use it on a desktop machine |

Choose by where the video is going:

- For LinkedIn, Instagram or X, the platforms want 3 seconds or more, so add `--hold 2.5`. Use 1080×1080 for the feed.
- For a README or docs page, use `--w 800 --h 450 --out demo.gif`. That comes to about 400 KB.
- For a dark brand, use a dark `--bg` and a light `--ink`. The rim highlights read well on dark backgrounds.

The software renderer (no `--gpu`) works everywhere, including servers and CI, and takes about 5 seconds for a 1080p video on a laptop.

## 4. Check the result before handing it over

Render two stills and look at them:

```bash
python3 scripts/render.py --logo logo.svg --out mid.png --at 0.6
python3 scripts/render.py --logo logo.svg --out end.png --at 2.4
```

- `mid.png` should show the squircle glass with the logo inside and coloured smears at the rim.
- `end.png` should show the flat logo, centred, with no glass left.
- If the logo touches the glass edge in `mid.png`, lower `--size`. If it looks lost, raise it, up to about 380 for wide wordmarks.
- If the logo is hard to see against the background, change `--bg` or `--ink`.

## 5. On a website

To use the reveal as a site's opening intro, follow `web/README.md`. It covers the TypeScript module, the markup, a plain fallback for devices without WebGL2, and skipping on input or reduced motion.

## Changing the look

The timing, size, refraction and colour fringe are all set in `glass.html`. `docs/tuning.md` says which numbers do what. Open `glass.html` in a browser for a live loop, and drop an SVG on the page to preview a logo before rendering.
