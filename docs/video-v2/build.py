#!/usr/bin/env python3
"""Build Lantern Lane demo v2: real screen recordings + a sped-up live run, Zhen's original voice, English subtitles."""
import subprocess, os, glob, sys
from PIL import Image, ImageDraw, ImageFont

B = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1920, 1080, 30
SRC = '/mnt/project-files/lantern-lane/video/lantern-lane-demo.mp4'
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(B, 'out.mp4')
T = os.path.join(B, 'tmp'); os.makedirs(T, exist_ok=True)
F_B = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
F_M = '/usr/share/fonts/opentype/inter/Inter-Medium.otf'
F_R = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
SHOT = lambda key: glob.glob(os.path.join(B, 'shots', f'*{key}*'))[0]

def run(cmd):
    subprocess.run(cmd, check=True)

def pill_overlay(name, left=None, right=None, top_note=None):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    if left:
        f = ImageFont.truetype(F_M, 30); tw = d.textlength(left, font=f)
        d.rounded_rectangle([24, 22, 24 + tw + 76, 22 + 56], 28, fill=(20, 20, 24, 225))
        d.ellipse([46, 42, 62, 58], fill=(52, 199, 89)); d.text((76, 30), left, font=f, fill='white')
    if right:
        lines = right if isinstance(right, list) else [right]
        f1 = ImageFont.truetype(F_B, 32); f2 = ImageFont.truetype(F_M, 26)
        widths = [d.textlength(lines[0], font=f1)] + [d.textlength(x, font=f2) for x in lines[1:]]
        bw = max(widths) + 48; bh = 20 + 44 + 36 * (len(lines) - 1)
        y0 = 560
        d.rounded_rectangle([W - 40 - bw, y0, W - 40, y0 + bh], 18, fill=(180, 24, 30, 235))
        d.text((W - 40 - bw + 24, y0 + 8), lines[0], font=f1, fill='white')
        for i, x in enumerate(lines[1:]):
            d.text((W - 40 - bw + 24, y0 + 54 + 36 * i), x, font=f2, fill=(255, 235, 235))
    if top_note:
        f = ImageFont.truetype(F_M, 30); tw = d.textlength(top_note, font=f)
        x0 = (W - tw) / 2 - 28
        d.rounded_rectangle([x0, 100, x0 + tw + 56, 156], 28, fill=(245, 166, 35, 240))
        d.text((x0 + 28, 109), top_note, font=f, fill=(25, 20, 10))
    p = os.path.join(T, name + '.png'); img.save(p); return p

def clip_rec(name, src, ss, to, overlay):
    out = os.path.join(T, name + '.mp4')
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{ss}', '-to', f'{to}', '-i', src, '-i', overlay,
         '-filter_complex', f'[0:v]fps={FPS},scale={W}:{H}:flags=lanczos,setsar=1[v];[v][1:v]overlay=0:0,format=yuv420p',
         '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', str(FPS), out])
    return out, to - ss

def clip_still(name, png, dur, overlay, zoom=0.0):
    out = os.path.join(T, name + '.mp4'); n = int(round(dur * FPS))
    z = f"zoompan=z='1+{zoom}*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={W}x{H}:fps={FPS}" if zoom else f'scale={W}:{H}:flags=lanczos'
    run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', f'{dur}', '-i', png, '-i', overlay,
         '-filter_complex', f'[0:v]scale={W*2 if zoom else W}:{H*2 if zoom else H}:flags=lanczos,{z},setsar=1[v];[v][1:v]overlay=0:0,format=yuv420p',
         '-frames:v', str(n), '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', str(FPS), out])
    return out, n / FPS

def end_card(name, dur):
    img = Image.new('RGB', (W, H), (26, 18, 14)); d = ImageDraw.Draw(img)
    d.text((W / 2, 300), 'Lantern Lane', font=ImageFont.truetype(F_B, 110), fill='white', anchor='mm')
    d.text((W / 2, 400), 'Every stall publishes its own agent. Static files, no server, no key.', font=ImageFont.truetype(F_M, 40), fill=(245, 200, 120), anchor='mm')
    f = ImageFont.truetype(F_R, 38)
    for i, (k, v) in enumerate([('Guide', 'jottuyhoa2-beep.github.io/night-market-agents'), ('Stalls', 'lantern-lane-market.github.io'),
                                ('Code', 'github.com/jottuyhoa2-beep/night-market-agents')]):
        d.text((560, 520 + 70 * i), k, font=ImageFont.truetype(F_B, 38), fill=(255, 140, 120))
        d.text((720, 520 + 70 * i), v, font=f, fill='white')
    p = os.path.join(T, name + '.png'); img.save(p)
    blank = pill_overlay('blank')
    return clip_still(name, p, dur, blank)

# --- voice segments cut from the approved v1 narration (Zhen's own voice): (start, end) in SRC
V = {'v12': (1.0, 17.0), 'v3': (19.2, 26.9), 'v4': (29.0, 35.0), 'v5': (38.0, 42.25),
     'v6': (44.3, 52.45), 'v7': (57.45, 61.6), 'v8': (65.7, 74.1)}
SUB = {'v12': [(0.0, 8.6, "Hi, I'm Zhen and I live in Taiwan. Night market food is great, but menus are often only in Chinese."),
               (8.6, 16.0, "Lantern Lane is a demo night market. Every stall has its own website and its own AI agent, on the Open Agentic Web standard.")],
       'v3': [(0, 7.7, "This is the pepper bun stall's page, on a different domain. The menu has prices, ingredients, vegetarian labels and allergens.")],
       'v4': [(0, 6.0, "On the guide site, I ask in Vietnamese: I'm vegetarian and have about 150 Taiwan dollars.")],
       'v5': [(0, 4.25, "Before it contacts a stall, the page shows a consent card. I click Allow.")],
       'v6': [(0, 8.15, "The stall's agent answers. The food is added to my crawl, with a Chinese order line written by the stall's code, not by the AI.")],
       'v7': [(0, 4.15, "At the stall, I just show this screen to the vendor.")],
       'v8': [(0, 8.4, "It's all static files. No server, no API key. Any stall can join. Thanks for watching!")]}

R1, R2 = os.path.join(B, 'rec1.webm'), os.path.join(B, 'rec2.webm')
GUIDE = 'jottuyhoa2-beep.github.io/night-market-agents'
STALL = 'lantern-lane-market.github.io/pepper-bun'
o_guide = pill_overlay('o_guide', left=GUIDE)
o_stall = pill_overlay('o_stall', left=STALL)
o_order = pill_overlay('o_order', left=STALL, top_note='Same two items on the stall page, then "Show my order to the vendor"')

def live(label, clock):
    return pill_overlay('o_live_' + label, left=GUIDE, right=[f'LIVE run  +{clock}', 'free public model, sped up', 'real wait about 5 minutes'])

clips = []; voice_at = {}; t = 0.0
def add(c, voice=None, offset=0.0):
    global t
    if voice: voice_at[voice] = t + offset
    clips.append(c[0]); t += c[1]

add(clip_rec('c1a', R1, 0.15, 12.75, o_guide), 'v12', 0.6)
add(clip_rec('c1b', R1, 12.75, 17.2, o_stall))
add(clip_rec('c2', R1, 17.2, 26.2, o_stall), 'v3', 0.2)
add(clip_rec('c3', R1, 27.15, 36.45, o_guide), 'v4', 1.2)
# live run, real screenshots taken during one run on the deployed sites (timestamps from capture)
t0 = 1796952765183
seq = [('765183', 1.3), ('801818', 1.0), ('812180', 3.0), ('815619', 2.0), ('848657', 1.0), ('856709', 1.0), ('986405', 1.0)]
for i, (k, d) in enumerate(seq):
    s = (int('1796952' + k) - t0) // 1000; clock = f'{s // 60}:{s % 60:02d}'
    add(clip_still(f'c4_{i}', SHOT(k), d, live(k, clock)), 'v5' if k == '812180' else None, 0.15)
s = (1796953086119 - t0) // 1000
add(clip_still('c5a', SHOT('1796953086119'), 5.4, live('1086119', f'{s // 60}:{s % 60:02d}'), zoom=0.12), 'v6', 0.3)
add(clip_still('c5b', SHOT('1796953098861'), 4.6, pill_overlay('o_crawl', left=GUIDE + '  ·  My food crawl'), zoom=0.10))
add(clip_rec('c6', R2, 3.2, 15.1, o_order), 'v7', 8.149 - 3.2 + 0.1)
add(clip_rec('c7', R1, 36.6, 43.6, o_guide), 'v8', 0.4)
add(end_card('c8', 3.2))
total = t
print('total', round(total, 2), voice_at)

# concat video
lst = os.path.join(T, 'list.txt')
open(lst, 'w').write(''.join(f"file '{c}'\n" for c in clips))
vid = os.path.join(T, 'video.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vid])

# audio: place each voice segment
fc = []; ins = []
for i, (k, (a, b)) in enumerate(V.items()):
    ms = int(voice_at[k] * 1000)
    fc.append(f'[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st={b - a - 0.08}:d=0.08,adelay={ms}|{ms}[a{i}]'); ins.append(f'[a{i}]')
fc.append(''.join(ins) + f'amix=inputs={len(ins)}:normalize=0,apad,atrim=0:{total}[aout]')
aud = os.path.join(T, 'audio.m4a')
run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-filter_complex', ';'.join(fc), '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k', aud])

# subtitles (ASS), large and boxed
def ts(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f'{h}:{m:02d}:{s:05.2f}'
ass = ['[Script Info]', 'ScriptType: v4.00+', f'PlayResX: {W}', f'PlayResY: {H}', 'WrapStyle: 0', '',
       '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
       'Style: Default,Inter,46,&H00FFFFFF,&H00FFFFFF,&H00141414,&H28141414,1,0,0,0,100,100,0,0,3,14,0,2,160,160,48,1', '',
       '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
srt = []
for k, items in SUB.items():
    for (a, b, text) in items:
        st, en = voice_at[k] + a, voice_at[k] + b
        ass.append(f'Dialogue: 0,{ts(st)},{ts(en)},Default,,0,0,0,,{text}')
        srt.append((st, en, text))
assp = os.path.join(T, 'subs.ass'); open(assp, 'w').write('\n'.join(ass) + '\n')
def st_(x):
    return f'{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(round((x % 1) * 1000)) % 1000:03d}'
srtp = os.path.splitext(OUT)[0] + '.srt'
open(srtp, 'w').write(''.join(f'{i + 1}\n{st_(a)} --> {st_(b)}\n{x}\n\n' for i, (a, b, x) in enumerate(sorted(srt))))

run(['ffmpeg', '-v', 'error', '-y', '-i', vid, '-i', aud, '-vf', f'ass={assp}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
     '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-shortest', OUT])
print('wrote', OUT, srtp)
