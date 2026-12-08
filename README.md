# Glass logo reveal

A glass tile drops over your logo, bends it at the rim with a rainbow fringe, then dissolves and leaves the flat logo. Give it an SVG and it renders an MP4, WebM, GIF or still. A WebGL module plays the same animation live on a website.

![The reveal on an example logo](examples/demo.gif)

It works as a [Claude Code](https://claude.com/claude-code) skill, or on its own from the command line.

## Use it as a Claude Code skill

```bash
git clone https://github.com/abdullah-malick/glass-logo-reveal.git ~/.claude/skills/glass-logo-reveal
```

Then ask Claude something like "make a glass reveal of my logo for LinkedIn" and point it at your SVG. The skill tells Claude how to pick the size and colours, render the video and check the result.

## Use it from the command line

You need Python 3.9 or later, Playwright and ffmpeg.

```bash
pip install playwright
python3 -m playwright install chromium
```

Then render:

```bash
python3 scripts/render.py --logo your-logo.svg --out reveal.mp4
```

Some other examples:

```bash
# Square, with a longer hold at the end, for social feeds
python3 scripts/render.py --logo your-logo.svg --w 1080 --h 1080 --hold 2.5 --out square.mp4

# Dark background with a light logo
python3 scripts/render.py --logo your-logo.svg --bg '#0e0e10' --ink '#f4f4f5' --out dark.mp4

# A small GIF for a README
python3 scripts/render.py --logo your-logo.svg --w 800 --h 450 --out demo.gif
```

| Option | Default | What it does |
|---|---|---|
| `--logo` | `examples/logo.svg` | The SVG logo, with a transparent background |
| `--out` | `glass-reveal.mp4` | Output file. `.mp4`, `.webm`, `.gif` or `.png` |
| `--w`, `--h` | 1920, 1080 | Frame size in pixels |
| `--bg` | `#dcdcdc` | Background colour |
| `--ink` | `auto` | Logo colour. `auto` takes it from the SVG |
| `--size` | 300 | Logo width at rest, out of a 966 px tall frame. The glass is 542 |
| `--hold` | 0 | Extra seconds on the final logo |
| `--fps` | 60 | Frame rate. GIFs use 30 |
| `--at` | 0.6 | For a `.png`, the moment to capture, in seconds |
| `--gpu` | off | Render on the GPU instead of in software. Faster on a desktop |

Rendering happens in headless Chromium, so no browser window opens.

To preview a logo before rendering, open `glass.html` in a browser and drop the SVG on the page. It plays the animation on a loop.

## Use it on a website

`web/glass-intro.ts` draws the reveal in the browser with WebGL2, about 10 KB minified with no dependencies. [web/README.md](web/README.md) shows the markup, the script and the fallback for devices without a GPU.

## How it works

The whole animation is one WebGL2 fragment shader in `glass.html`. For every pixel it works out whether the pixel is inside the glass, which is a superellipse that grows from a circle into a squircle. Near the edge it bends the view of the logo towards the centre. It samples that bend at seven wavelengths, so dark shapes smear into orange, yellow and violet at the rim. The timings, magnification curve and refraction falloff were measured frame by frame from a reference clip, and they are stored as keyframes in `glass.html`.

[docs/tuning.md](docs/tuning.md) explains which numbers change the speed, size, bending and colour.

## Limits

- The logo renders in one colour.
- The input has to be an SVG with a `viewBox`, or a width and height.
- The animation itself is fixed at about 2.4 seconds. `--hold` adds time at the end.

## License

[MIT](LICENSE)
