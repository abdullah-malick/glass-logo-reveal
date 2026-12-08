#!/usr/bin/env python3
"""Render the glass logo reveal for an SVG logo.

Draws glass.html frame by frame in headless Chromium, then encodes the frames
with ffmpeg. The output format follows the --out extension: .mp4, .webm, .gif
or .png (a single still, taken --at seconds in).

    python3 scripts/render.py --logo logo.svg --out reveal.mp4
    python3 scripts/render.py --logo logo.svg --w 1080 --h 1080 --out square.mp4
    python3 scripts/render.py --logo logo.svg --bg '#0e0e10' --ink '#f4f4f5' --out dark.mp4

Needs Python 3.9+, Playwright (pip install playwright, then
playwright install chromium) and ffmpeg on the PATH.
"""
import argparse
import base64
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / 'glass.html'
LENGTH = 73  # timeline length in 30 fps frames (2.43 s): reveal, then a short hold


def parse_args():
    ap = argparse.ArgumentParser(description='Render the glass logo reveal for an SVG logo.')
    ap.add_argument('--logo', default=str(ROOT / 'examples' / 'logo.svg'), help='SVG logo with a transparent background')
    ap.add_argument('--out', default='glass-reveal.mp4', help='.mp4, .webm, .gif or .png')
    ap.add_argument('--w', type=int, default=1920, help='width in px (default 1920)')
    ap.add_argument('--h', type=int, default=1080, help='height in px (default 1080)')
    ap.add_argument('--fps', type=float, default=60, help='frame rate (default 60; GIFs use 30)')
    ap.add_argument('--bg', default='#dcdcdc', help='background colour (default #dcdcdc)')
    ap.add_argument('--ink', default='auto', help="logo colour, or 'auto' to take it from the SVG")
    ap.add_argument('--size', type=float, default=300,
                    help='logo width at rest, out of a 966 px tall frame (default 300; the glass is 542)')
    ap.add_argument('--at', type=float, default=0.6, help='for a .png: the moment to capture, in seconds (default 0.6)')
    ap.add_argument('--hold', type=float, default=0, help='extra seconds on the final logo')
    ap.add_argument('--gpu', action='store_true', help='use the GPU instead of the software renderer (faster)')
    ap.add_argument('--frames-dir', help='keep the PNG frames in this folder')
    ap.add_argument('--crf', type=int, default=14, help='x264/VP9 quality, lower is better (default 14)')
    return ap.parse_args()


def render_frames(a, frames_dir, frame_times):
    from playwright.sync_api import sync_playwright

    if a.gpu:
        flags = ['--enable-gpu', '--ignore-gpu-blocklist'] + (['--use-angle=metal'] if sys.platform == 'darwin' else [])
    else:
        flags = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=flags)
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(PAGE.as_uri())
            page.wait_for_function('window.GLASS !== undefined')
            if errors:
                sys.exit('glass.html failed: ' + '; '.join(errors))
            opts = dict(svg=pathlib.Path(a.logo).read_text(), width=a.w, height=a.h, bg=a.bg, ink=a.ink, logoSize=a.size)
            try:
                page.evaluate('o => GLASS.setup(o)', opts)
            except Exception as e:  # bad SVG: show the page's message, not a stack trace
                sys.exit(f"Could not load {a.logo}: {str(e).splitlines()[0].split('Error: ')[-1]}")
            t0 = time.time()
            for i, f in enumerate(frame_times):
                url = page.evaluate("f => { GLASS.renderAt(f); return document.getElementById('c').toDataURL('image/png'); }", f)
                (frames_dir / f'{i:04d}.png').write_bytes(base64.b64decode(url.split(',', 1)[1]))
            print(f'{len(frame_times)} frames in {time.time() - t0:.1f}s')
        finally:
            browser.close()


def encode(a, frames_dir, fps, out):
    src = ['-framerate', str(fps), '-i', str(frames_dir / '%04d.png')]
    ext = out.suffix.lower()
    if ext == '.mp4':
        codec = ['-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.crf), '-pix_fmt', 'yuv420p',
                 '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart']
    elif ext == '.webm':
        codec = ['-c:v', 'libvpx-vp9', '-crf', str(a.crf + 16), '-b:v', '0', '-pix_fmt', 'yuv420p']
    elif ext == '.gif':
        codec = ['-vf', 'split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a', '-loop', '0']
    else:
        sys.exit(f'Unsupported output type: {ext}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, *codec, str(out)], check=True)


def main():
    a = parse_args()
    out = pathlib.Path(a.out)
    if not pathlib.Path(a.logo).is_file():
        sys.exit(f'No such logo: {a.logo}')
    if out.suffix.lower() != '.png' and not shutil.which('ffmpeg'):
        sys.exit('ffmpeg is not on the PATH.')

    fps = 30 if out.suffix.lower() == '.gif' else a.fps
    if out.suffix.lower() == '.png':
        frame_times = [min(a.at * 30, LENGTH - 1)]
    else:
        count = int(round((LENGTH / 30 + a.hold) * fps))
        frame_times = [min(i * 30 / fps, LENGTH - 1) for i in range(count)]

    keep = a.frames_dir is not None
    frames_dir = pathlib.Path(a.frames_dir) if keep else pathlib.Path(tempfile.mkdtemp(prefix='glass-frames-'))
    frames_dir.mkdir(parents=True, exist_ok=True)
    try:
        render_frames(a, frames_dir, frame_times)
        out.parent.mkdir(parents=True, exist_ok=True)
        if out.suffix.lower() == '.png':
            shutil.copy(frames_dir / '0000.png', out)
        else:
            encode(a, frames_dir, fps, out)
    finally:
        if not keep:
            shutil.rmtree(frames_dir, ignore_errors=True)
    print('wrote', out)


if __name__ == '__main__':
    main()
