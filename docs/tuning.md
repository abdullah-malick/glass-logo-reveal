# Tuning the look

Everything that shapes the animation lives in `glass.html`. If you also use the web version, copy any change into `web/glass-intro.ts`, which holds the same numbers.

## Units

- Time is in frames of a 30 fps clip. Frame 30 is one second in. The glass appears at frame 3.5 (`T_START`) and is gone by frame 37.
- Length is in pixels of a 966 px tall frame. The renderer scales them to the output, so a change looks the same at any size.

## The keyframes

`KEYS` holds one curve per property. Each curve is a list of `[frame, value]` pairs, joined by a smooth curve that never overshoots.

| Key | What it controls |
|---|---|
| `M` | How much the glass magnifies the logo: 2.15× when it appears, 1× at the end |
| `blur` | How blurred the logo looks through the young glass, in px |
| `fadeIn`, `fadeOut` | Opacity of the glass, and of its effects as it dissolves |
| `frost`, `ring` | The thick white rim at the start, and its width |
| `kedge` | Extra pull at the very edge while the glass is young. This makes the early smears longer |
| `shiftX`, `shiftY` | The view drifting into place in the first few frames |
| `shape` | The superellipse exponent: 2 is a circle, about 5 is a squircle |
| `lca` | A slight colour split across the whole lens while it is blurred |

## Common changes

- To make it slower or faster, multiply every frame number in `KEYS` by the same factor, along with `T_START`, the `38` in `stateAt()`, the `30` that brings in the flat logo, and the `0.23` growth rate (divide it). Update `LENGTH` in `scripts/render.py` to match.
- To change the glass size, edit `H_FINAL`, the half-size at rest (271). Raise `--size` with it so the logo keeps its place.
- For more or less rainbow, raise or lower `DISP` in the shader. It sets how far apart the colours spread. `rimW` sets the width of the coloured highlight on each channel.
- For stronger or weaker bending, change `kmax` in `stateAt()`. It sets how far the rim pulls the view in. `PROFILE` in the shader sets how fast that pull falls off away from the edge.
- For a rounder or squarer glass, change the last values of `shape`.

Open `glass.html` in a browser after each change. It loops the animation, and you can drop your own SVG on the page.
