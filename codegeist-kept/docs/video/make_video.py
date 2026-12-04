"""Build the Kept demo video: 1920x1080 slides from screenshots + burned English subtitles.
Usage: python3 make_video.py OUT.mp4 [VOICE_DIR]
Without narration, each scene lasts its default duration (draft). With VOICE_DIR holding
doan-1.mp3 .. doan-9.mp3 (one clip per scene), each scene lasts max(default, clip + 1.2 s)
and the clips are laid under their scenes, each starting 0.4 s into the scene.
"""
import subprocess, sys, os, tempfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
W, H = 1920, 1080
GREEN = (31, 132, 90)

# (images, seconds, english subtitle)
SCENES = [
    (['TITLE:Your team makes promises in Jira every day.|"I\'ll fix this by Friday."  "ETA tomorrow EOD."'], 12,
     'In Jira, people make promises every day: "I\'ll fix this by Friday", "ETA tomorrow end of day". But nobody tracks them. Dates slip quietly, and the team\'s plan breaks.'),
    (['TITLE:Kept|Promises in Jira, tracked until they\'re kept'], 9,
     'This is Kept, a Forge app for Jira. It finds promises in comments and tracks them until they are kept, renegotiated, or late.'),
    (['01-comment-typing.png', '02-panel-detected.png'], 14,
     "Just comment as usual. Seconds later, Kept has found the promise, who made it, and the due date, in the writer's own time zone. No forms to fill in."),
    (['03-skipped-hedged.png'], 12,
     'Kept skips questions, past work and refusals. Soft promises like "probably" or "try to" get flagged so the team can confirm the date.'),
    (['04-done-kept.png', '05-late.png', '11-heads-up.png'], 15,
     'When the issue is done, the promise becomes "Kept". If the date passes first, it becomes "Late". A friendly heads-up is posted 24 hours before the due date.'),
    (['06-move-date-modal.png', '07-move-date-note.png'], 14,
     'Can\'t make it? Click "Move date" and give a reason. Renegotiating before the date still counts as reliable. Going silent is the real problem.'),
    (['08-board-top.png', '09-board-tabs.png'], 14,
     "The Promise board shows the team's reliability score, what's due soon, what's late, and warns when one person is holding too many promises this week."),
    (['10-rovo.png', '10b-rovo-more.png'], 15,
     'Meet the Promise Keeper Rovo agent. Ask "Which promises in this project are due soon?" or "Move my promise to next Tuesday". The same actions are available to outside AI tools through MCP.'),
    (['TITLE:Kept|Runs on Atlassian Forge · no outside servers'], 10,
     'Kept runs entirely on Atlassian Forge, with no outside servers, and data never leaves Atlassian. Kept: help your team keep its word. Thanks for watching!'),
]


def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def subtitle(img, text):
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(F, 34)
    lines = wrap(d, text, font, W - 240)
    lh = 46
    top = H - 40 - lh * len(lines) - 24
    d.rectangle([80, top, W - 80, H - 40], fill=(20, 20, 20))
    for i, ln in enumerate(lines):
        tw = d.textlength(ln, font=font)
        d.text(((W - tw) / 2, top + 12 + i * lh), ln, font=font, fill='white')
    return top


def title_slide(spec):
    a, b = spec[6:].split('|')
    img = Image.new('RGB', (W, H), (250, 251, 252))
    d = ImageDraw.Draw(img)
    # logo
    d.rounded_rectangle([W / 2 - 60, 200, W / 2 + 60, 320], 28, fill=GREEN)
    d.line([(W / 2 - 32, 262), (W / 2 - 8, 288), (W / 2 + 36, 236)], fill='white', width=14, joint='curve')
    f1 = ImageFont.truetype(FB, 72 if len(a) < 20 else 54)
    f2 = ImageFont.truetype(F, 40)
    for text, font, y, col in [(a, f1, 370, (23, 43, 77)), (b, f2, 480, (68, 84, 111))]:
        tw = d.textlength(text, font=font)
        d.text(((W - tw) / 2, y), text, font=font, fill=col)
    return img


def shot_slide(path):
    img = Image.new('RGB', (W, H), (235, 238, 242))
    s = Image.open(os.path.join(HERE, path)).convert('RGB')
    maxw, maxh = W - 120, H - 330
    r = min(maxw / s.width, maxh / s.height)
    s = s.resize((int(s.width * r), int(s.height * r)), Image.LANCZOS)
    img.paste(s, ((W - s.width) // 2, 40))
    return img


def clip_len(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


LEAD = 0.4


def build_audio(voice_dir, durations, tmp):
    """One track: each clip delayed by LEAD and padded/trimmed to its scene length."""
    cmd, parts = ['ffmpeg', '-y', '-loglevel', 'error'], []
    for i, d in enumerate(durations):
        cmd += ['-i', os.path.join(voice_dir, f'doan-{i + 1}.mp3')]
        ms = int(LEAD * 1000)
        parts.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms},apad,atrim=0:{d:.3f}[a{i}]')
    chain = ';'.join(parts) + ';' + ''.join(f'[a{i}]' for i in range(len(durations))) + f'concat=n={len(durations)}:v=0:a=1,loudnorm=I=-16:TP=-1.5[out]'
    out = os.path.join(tmp, 'voice.m4a')
    subprocess.run(cmd + ['-filter_complex', chain, '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', out], check=True)
    return out


def main():
    out = sys.argv[1]
    voice_dir = sys.argv[2] if len(sys.argv) > 2 else None
    tmp = tempfile.mkdtemp()
    durations = [secs for _, secs, _ in SCENES]
    audio = None
    if voice_dir:
        durations = [round(max(d, clip_len(os.path.join(voice_dir, f'doan-{i + 1}.mp3')) + LEAD + 0.8), 2)
                     for i, d in enumerate(durations)]
        audio = build_audio(voice_dir, durations, tmp)
    listing = []
    n = 0
    for (imgs, _, text), secs in zip(SCENES, durations):
        per = secs / len(imgs)
        for spec in imgs:
            img = title_slide(spec) if spec.startswith('TITLE:') else shot_slide(spec)
            subtitle(img, text)
            p = os.path.join(tmp, f'{n:03d}.png')
            img.save(p)
            listing.append(f"file '{p}'\nduration {per:.2f}")
            n += 1
    listing.append(f"file '{p}'")
    lst = os.path.join(tmp, 'list.txt')
    open(lst, 'w').write('\n'.join(listing) + '\n')
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst]
    if audio:
        cmd += ['-i', audio, '-c:a', 'copy', '-shortest']
    cmd += ['-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '20', out]
    subprocess.run(cmd, check=True)
    print('wrote', out, 'scenes', durations, 'total', round(sum(durations), 1), 's')


if __name__ == '__main__':
    main()
