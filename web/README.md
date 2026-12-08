# On a website

`glass-intro.ts` draws the reveal live in the browser with WebGL2. It is a single module with no dependencies, about 10 KB minified.

## Markup and styles

Put the logo inline, with a canvas on top of it:

```html
<div id="intro" aria-hidden="true">
  <svg viewBox="0 0 69 44">…your logo's paths…</svg>
  <canvas></canvas>
</div>
```

```css
#intro {
  /* One unit is a pixel of the 966 px frame the animation was made at,
     scaled to the screen. Change 0.72 to make the whole intro bigger or smaller. */
  --u: calc(min(100dvh / 966, 100vw / 640) * 0.72);
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  background: #dcdcdc;
}
#intro > * { grid-area: 1 / 1; }
#intro svg { width: calc(300 * var(--u)); }
#intro canvas { width: calc(566 * var(--u)); aspect-ratio: 1; }
```

The canvas has to be 566 units across when the logo is 300. That ratio is what puts the glass's flat logo exactly on top of the SVG.

## Script

```ts
import { createGlass, LAST_FRAME } from './glass-intro';

const intro = document.getElementById('intro')!;
const svg = intro.querySelector('svg')!;
const canvas = intro.querySelector('canvas')!;

const glass = await createGlass(canvas, svg, getComputedStyle(intro).backgroundColor);

if (glass) {
  svg.style.opacity = '0'; // the glass draws the logo itself
  const start = performance.now();
  const tick = (now: number) => {
    const frame = ((now - start) * 30) / 1000;
    glass.draw(frame);
    if (frame < LAST_FRAME) requestAnimationFrame(tick);
    else close();
  };
  requestAnimationFrame(tick);
} else {
  canvas.remove(); // no WebGL2 or a software renderer: show the plain logo
  setTimeout(close, 1200);
}

function close() {
  intro.animate({ opacity: [1, 0] }, { duration: 600, easing: 'ease-in-out', fill: 'forwards' })
    .finished.then(() => {
      glass?.dispose(); // after the fade: a released canvas goes blank
      intro.remove();
    });
}
```

`createGlass` returns `null` when the device has no WebGL2 or only a software renderer, which would drop frames. The plain logo stays on screen in that case.

## Before you ship it

- Play it once per visit. Set a `sessionStorage` flag and skip the intro when it is already there.
- Leave the intro out when `prefers-reduced-motion: reduce` matches.
- Close the intro on the first click, key press, wheel or touch, so people can skip it.
- Import the module with `import()` on the first page only, so later pages don't pay for the shader.
- Draw the intro as an overlay over the page and fade the overlay out. Hiding the page instead would delay its layout and loading metrics.
- Give it a deadline. The fourth argument, `inTime`, is checked while the shader compiles. Return `false` from it to give up and show the plain logo, for example when compiling takes longer than a second on a slow phone.

## Limits

- The logo has to be built from `<path>` elements with a `viewBox`. Convert text and other shapes to paths first; most design tools can export it that way.
- The ink colour is the first path's computed `fill`. The logo renders in that one colour.
