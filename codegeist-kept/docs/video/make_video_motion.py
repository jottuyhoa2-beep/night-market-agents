"""Kept demo video with motion: camera zooms/pans over real Jira screenshots, a typed comment,
an animated cursor with click ripples, highlight boxes and crossfades, plus the narration.
Usage: python3 make_video_motion.py OUT.mp4 VOICE_DIR
VOICE_DIR holds doan-1.mp3 .. doan-9.mp3 (one clip per scene, see make_video.SCENES).
"""
import os, sys, subprocess, tempfile, math
from PIL import Image, ImageDraw, ImageFont
from make_video import SCENES, HERE, F, FB, W, H, GREEN, LEAD, wrap, title_slide, clip_len, build_audio

FPS = 25
SRC_W, SRC_H = 1366, 551
UP = 2                                # screenshots are upscaled once for sharper zooms
CAM_X, CAM_Y, CAM_W, CAM_H = 60, 28, 1800, 790
ASP = CAM_W / CAM_H
BG = (235, 238, 242)
XFADE = 0.4

# Per screenshot: camera keyframes (fraction of shot, cx, cy, width) in source pixels,
# optional cursor keyframes (fraction, x, y), clicks (fraction, x, y),
# highlight boxes (from, to, x0, y0, x1, y1) and typing (from, to, box, text, size).
FULL = (SRC_W / 2, SRC_H / 2, SRC_W)
SHOTS = {
    '01-comment-typing.png': dict(
        cam=[(0, *FULL), (0.18, 660, 430, 760), (1, 660, 440, 700)],
        type=(0.2, 0.72, (384, 424, 660, 449), "I'll ship the export fix by Thursday.", 14.2),
        cur=[(0, 900, 300), (0.7, 760, 500), (0.86, 930, 473), (1, 932, 476)],
        click=[(0.88, 930, 473)]),
    '02-panel-detected.png': dict(
        cam=[(0, 660, 440, 900), (0.35, 655, 440, 640), (1, 655, 440, 600)],
        hl=[(0.4, 1, 762, 368, 944, 394), (0.55, 1, 366, 420, 630, 448)],
        cur=[(0, 700, 520), (0.4, 850, 400), (1, 860, 405)]),
    '03-skipped-hedged.png': dict(
        cam=[(0, 655, 420, 820), (0.4, 600, 450, 600), (1, 600, 455, 560)],
        hl=[(0.35, 1, 366, 460, 742, 484)]),
    '04-done-kept.png': dict(
        cam=[(0, 1160, 160, 560), (0.35, 1160, 160, 520), (0.6, 655, 400, 640), (1, 655, 400, 600)],
        hl=[(0.05, 0.35, 1006, 116, 1200, 156), (0.62, 1, 830, 368, 876, 392)],
        cur=[(0, 1100, 260), (0.12, 1062, 136), (0.4, 1062, 140), (0.7, 850, 420), (1, 852, 418)],
        click=[(0.15, 1062, 136)]),
    '05-late.png': dict(
        cam=[(0, 655, 380, 820), (0.5, 760, 400, 600), (1, 760, 405, 560)],
        hl=[(0.3, 1, 744, 370, 940, 394)]),
    '11-heads-up.png': dict(
        cam=[(0, 655, 380, 820), (0.45, 660, 445, 640), (1, 660, 450, 600)],
        hl=[(0.4, 1, 410, 404, 936, 456)]),
    '06-move-date-modal.png': dict(
        cam=[(0, *FULL), (0.25, 683, 250, 700), (1, 683, 255, 660)],
        type=(0.28, 0.62, (410, 322, 700, 344), 'Waiting on design review', 14),
        cur=[(0, 600, 500), (0.25, 700, 330), (0.66, 700, 335), (0.86, 911, 384), (1, 913, 386)],
        click=[(0.88, 911, 384)]),
    '07-move-date-note.png': dict(
        cam=[(0, 655, 320, 820), (0.4, 670, 340, 640), (1, 670, 342, 600)],
        hl=[(0.35, 1, 444, 362, 886, 386)]),
    '08-board-top.png': dict(
        cam=[(0, *FULL), (0.3, 730, 300, 900), (1, 700, 330, 780)],
        hl=[(0.35, 1, 358, 298, 472, 377), (0.6, 1, 724, 298, 838, 377)],
        cur=[(0, 900, 200), (0.3, 410, 340), (0.6, 780, 345), (1, 785, 350)]),
    '09-board-tabs.png': dict(
        cam=[(0, 600, 220, 860), (0.4, 640, 380, 860), (1, 640, 400, 820)],
        cur=[(0, 600, 300), (0.15, 385, 200), (0.3, 385, 202), (0.75, 1030, 296), (1, 1032, 380)],
        click=[(0.17, 385, 200)],
        hl=[(0.5, 1, 1012, 284, 1056, 540)]),
    '10-rovo.png': dict(
        cam=[(0, *FULL), (0.3, 1140, 260, 560), (1, 1140, 300, 520)],
        hl=[(0.35, 1, 1016, 92, 1186, 122)]),
    '10b-rovo-more.png': dict(
        cam=[(0, 1140, 180, 540), (1, 1140, 230, 500)],
        hl=[(0.3, 1, 958, 240, 1318, 306)]),
}


# Coordinates above were read off a contact sheet that sat 20 px lower than the screenshots.
DY = -20


def _fix(spec):
    out = dict(spec)
    out['cam'] = [(f, x, y if w == SRC_W else y + DY, w) for f, x, y, w in spec['cam']]
    for k in ('cur', 'click'):
        if k in spec:
            out[k] = [(f, x, y + DY) for f, x, y in spec[k]]
    if 'hl' in spec:
        out['hl'] = [(a, b, x0, y0 + DY, x1, y1 + DY) for a, b, x0, y0, x1, y1 in spec['hl']]
    if 'type' in spec:
        a, b, (x0, y0, x1, y1), t, sz = spec['type']
        out['type'] = (a, b, (x0, y0 + DY, x1, y1 + DY), t, sz)
    return out


SHOTS = {k: _fix(v) for k, v in SHOTS.items()}


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def interp(keys, f):
    """keys: [(frac, *vals)] -> eased interpolation at fraction f."""
    if f <= keys[0][0]:
        return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if f <= b[0]:
            u = ease((f - a[0]) / max(1e-6, b[0] - a[0]))
            return tuple(x + (y - x) * u for x, y in zip(a[1:], b[1:]))
    return keys[-1][1:]


def subtitle_layer(text):
    base = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(base)
    font = ImageFont.truetype(F, 34)
    lines = wrap(d, text, font, W - 240)
    lh = 46
    top = H - 28 - lh * len(lines) - 24
    d.rectangle([80, top, W - 80, H - 28], fill=(20, 20, 20))
    for i, ln in enumerate(lines):
        tw = d.textlength(ln, font=font)
        d.text(((W - tw) / 2, top + 12 + i * lh), ln, font=font, fill='white')
    return base


def cursor_img():
    s = 3
    im = Image.new('RGBA', (26 * s, 38 * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pts = [(1, 1), (1, 28), (8, 22), (13, 34), (18, 32), (13, 20), (22, 20)]
    d.polygon([(x * s, y * s) for x, y in pts], fill='black', outline='white', width=2 * s)
    return im.resize((26, 38), Image.LANCZOS)


CURSOR = cursor_img()


def render_shot(name, n_frames, emit, prev):
    spec = SHOTS[name]
    src = Image.open(os.path.join(HERE, name)).convert('RGB')
    src = src.resize((SRC_W * UP, SRC_H * UP), Image.LANCZOS)
    pad = 600
    canvas = Image.new('RGB', (src.width + 2 * pad, src.height + 2 * pad), BG)
    canvas.paste(src, (pad, pad))
    typing = spec.get('type')
    tfont = ImageFont.truetype(F, int(typing[4] * UP)) if typing else None
    last = None
    for i in range(n_frames):
        f = i / max(1, n_frames - 1)
        cx, cy, cw = interp(spec['cam'], f)
        ch = cw / ASP
        frame_src = canvas
        if typing:
            t0, t1, (x0, y0, x1, y1), text, _ = typing
            k = int(len(text) * max(0.0, min(1.0, (f - t0) / (t1 - t0))))
            frame_src = canvas.copy()
            d = ImageDraw.Draw(frame_src)
            ox, oy = pad + x0 * UP, pad + y0 * UP
            d.rectangle([ox, oy, pad + x1 * UP, pad + y1 * UP], fill='white')
            d.text((ox + 4, oy + 6), text[:k], font=tfont, fill=(23, 43, 77))
            if f < t1 + 0.1 and (i // 12) % 2 == 0 or f < t1:
                tx = ox + 4 + d.textlength(text[:k], font=tfont) + 2
                d.line([(tx, oy + 6), (tx, oy + 6 + typing[4] * UP * 1.2)], fill=(23, 43, 77), width=2)
        box = (pad + (cx - cw / 2) * UP, pad + (cy - ch / 2) * UP, pad + (cx + cw / 2) * UP, pad + (cy + ch / 2) * UP)
        cam = frame_src.resize((CAM_W, CAM_H), Image.BILINEAR, box=box)
        scale = CAM_W / cw

        def to_cam(x, y):
            return ((x - (cx - cw / 2)) * scale, (y - (cy - ch / 2)) * scale)

        d = ImageDraw.Draw(cam, 'RGBA')
        for a, b, x0, y0, x1, y1 in spec.get('hl', []):
            if a <= f <= b:
                al = ease((f - a) / 0.08)
                p0, p1 = to_cam(x0 - 4, y0 - 4), to_cam(x1 + 4, y1 + 4)
                d.rounded_rectangle([p0, p1], 10, outline=(255, 171, 0, int(255 * al)), width=5)
        for c, x, y in spec.get('click', []):
            if c <= f <= c + 0.12:
                u = (f - c) / 0.12
                px, py = to_cam(x, y)
                r = 12 + 40 * u
                d.ellipse([px - r, py - r, px + r, py + r], outline=(12, 102, 228, int(220 * (1 - u))), width=6)
        if 'cur' in spec:
            x, y = interp(spec['cur'], f)
            px, py = to_cam(x, y)
            cam.paste(CURSOR, (int(px), int(py)), CURSOR)
        if prev is not None and i < XFADE * FPS:
            cam = Image.blend(prev, cam, (i + 1) / (XFADE * FPS + 1))
        emit(cam)
        last = cam
    return last


def render_title(spec, n_frames, emit, prev):
    t = title_slide(spec).crop((0, 100, W, 100 + CAM_H * W // CAM_W)).resize((CAM_W, CAM_H), Image.LANCZOS)
    last = None
    for i in range(n_frames):
        f = i / max(1, n_frames - 1)
        z = 1 + 0.05 * ease(f)
        w, h = CAM_W / z, CAM_H / z
        cam = t.resize((CAM_W, CAM_H), Image.BILINEAR, box=((CAM_W - w) / 2, (CAM_H - h) / 2, (CAM_W + w) / 2, (CAM_H + h) / 2))
        if prev is not None and i < XFADE * FPS:
            cam = Image.blend(prev, cam, (i + 1) / (XFADE * FPS + 1))
        emit(cam)
        last = cam
    return last


# How much of each scene a screenshot gets (default: equal split).
WEIGHTS = {'01-comment-typing.png': 1.25, '02-panel-detected.png': 1, '04-done-kept.png': 1.2,
           '06-move-date-modal.png': 1.2}


def main():
    out, voice_dir = sys.argv[1], sys.argv[2]
    tmp = tempfile.mkdtemp()
    durations = [round(max(d, clip_len(os.path.join(voice_dir, f'doan-{i + 1}.mp3')) + LEAD + 0.8), 2)
                 for i, (_, d, _) in enumerate(SCENES)]
    audio = build_audio(voice_dir, durations, tmp)
    enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                            '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', audio,
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
                            '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    total_frames, prev = 0, None
    for (imgs, _, text), secs in zip(SCENES, durations):
        base = subtitle_layer(text)
        start = total_frames
        total_frames = round(sum(durations[:SCENES.index((imgs, _, text)) + 1]) * FPS)
        n_scene = total_frames - start
        ws = [WEIGHTS.get(s, 1) for s in imgs]
        counts = [int(n_scene * w / sum(ws)) for w in ws]
        counts[-1] = n_scene - sum(counts[:-1])

        def emit(cam):
            fr = base.copy()
            fr.paste(cam, (CAM_X, CAM_Y))
            enc.stdin.write(fr.tobytes())

        for spec, n in zip(imgs, counts):
            if spec.startswith('TITLE:'):
                prev = render_title(spec, n, emit, prev)
            else:
                prev = render_shot(spec, n, emit, prev)
        print('scene done', round(secs, 1), 's', flush=True)
    enc.stdin.close()
    enc.wait()
    print('wrote', out, 'total', round(sum(durations), 1), 's')


if __name__ == '__main__':
    main()
