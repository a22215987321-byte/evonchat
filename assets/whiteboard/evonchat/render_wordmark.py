"""Write EVONCHAT stroke by stroke using the installed SRT Whiteboard renderer.

Typography is explicitly authored as centreline paths, not a raster font wipe.
No illustration, hand, pen, fill animation, or final-image replacement.
"""
from pathlib import Path
import json
import math
import sys

import av
import cv2
import numpy as np

from render_background import LineRenderer, save_png, sr, PROJECT

OUT = PROJECT / 'public' / 'backgrounds' / 'evonchat-lettering'
WIDTH, HEIGHT, FPS = 1920, 1080, 30
BG = '#F5EBD7'
INK = '#37343D'


def bezier(start, *segments):
    """Dense cubic paths, later arc-length resampled by SRT Whiteboard."""
    points = [start]
    for c1, c2, end in segments:
        p0 = np.array(points[-1], float)
        p1, p2, p3 = [np.array(p, float) for p in (c1, c2, end)]
        for t in np.linspace(0, 1, 65)[1:]:
            p = (1-t)**3*p0 + 3*(1-t)**2*t*p1 + 3*(1-t)*t*t*p2 + t**3*p3
            points.append(tuple(p))
    return points


def letter_paths():
    # Slightly organic, round-ended monoline capitals, in actual writing order.
    return [
        ('E', 94, [
            bezier((10, 2), ((8, 53), (11, 111), (9, 159))),
            bezier((10, 2), ((37, 0), (65, 3), (91, 1))),
            bezier((10, 79), ((30, 78), (56, 81), (79, 78))),
            bezier((9, 159), ((39, 161), (67, 157), (94, 158))),
        ]),
        ('V', 102, [bezier((1, 2), ((16, 50), (31, 115), (50, 160)),
                              ((66, 113), (87, 43), (102, 1)))]),
        ('O', 108, [bezier((54, 0), ((15, -1), (1, 30), (1, 78)),
                              ((0, 133), (18, 163), (54, 162)),
                              ((94, 163), (107, 132), (107, 81)),
                              ((108, 30), (93, -1), (54, 0)))]),
        ('N', 102, [
            bezier((2, 2), ((1, 56), (3, 111), (2, 159))),
            bezier((2, 2), ((29, 44), (70, 118), (100, 159))),
            bezier((100, 159), ((99, 110), (102, 55), (101, 1))),
        ]),
        ('C', 105, [bezier((104, 22), ((88, 4), (69, -2), (50, 1)),
                              ((15, 3), (0, 34), (1, 81)),
                              ((0, 135), (18, 163), (54, 162)),
                              ((76, 162), (95, 155), (105, 139)))]),
        ('H', 102, [
            bezier((2, 1), ((0, 53), (3, 108), (1, 159))),
            bezier((101, 1), ((99, 55), (103, 113), (101, 160))),
            bezier((2, 79), ((36, 78), (70, 81), (101, 79))),
        ]),
        ('A', 108, [
            bezier((0, 160), ((16, 109), (36, 39), (54, 1))),
            bezier((54, 1), ((70, 48), (93, 123), (108, 160))),
            bezier((19, 107), ((39, 108), (68, 105), (89, 107))),
        ]),
        ('T', 104, [
            bezier((0, 2), ((36, 0), (72, 3), (104, 1))),
            bezier((52, 2), ((51, 49), (54, 109), (52, 160))),
        ]),
    ]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    letters = letter_paths()
    scale, gap = 1.25, 38
    total_width = (sum(w for _, w, _ in letters) + gap*7)*scale
    x, y = (WIDTH-total_width)/2, (HEIGHT-162*scale)/2
    strokes = []
    for letter, width, paths in letters:
        for path in paths:
            points = [(float(x+px*scale), float(y+py*scale)) for px, py in path]
            strokes.append((letter, points))
        x += (width+gap)*scale

    source = np.empty((HEIGHT, WIDTH, 3), np.uint8)
    source[:] = sr._hex_to_bgr(BG)
    ink = tuple(int(v) for v in sr._hex_to_bgr(INK))
    for _, path in strokes:
        pts = np.rint(path).astype(np.int32)
        cv2.polylines(source, [pts], False, ink, 7, cv2.LINE_AA)
        for p in (pts[0], pts[-1]):
            cv2.circle(source, tuple(p), 3, ink, -1, cv2.LINE_AA)
    save_png(OUT / 'lettering-source.png', source)
    svg_paths = '\n'.join(
        f'<polyline points="{" ".join(f"{px:.2f},{py:.2f}" for px, py in path)}" />'
        for _, path in strokes)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}">'
           f'<title>EVONCHAT</title><g fill="none" stroke="{INK}" stroke-width="7" '
           f'stroke-linecap="round" stroke-linejoin="round">{svg_paths}</g></svg>')
    (OUT / 'evonchat-lettering.svg').write_text(svg, encoding='utf-8')

    ann = {'canvas': {'width': WIDTH, 'height': HEIGHT}, 'elements': []}
    cfg = sr.Config(fps=FPS, cap_long_edge=WIDTH, grid_edge=2, canvas_hex=BG,
                    match_bg=False, ink_reveal_radius=5, color_weight=0,
                    ink_path_mode='skeleton')
    renderer = LineRenderer(source, ann, cfg, show_tip=False)
    assert renderer.tip is None
    allowed = np.ones((HEIGHT, WIDTH), bool)
    lengths = [sr._stroke_cumulative_length(path)[-1] for _, path in strokes]
    counts = [max(9, round(11.8*FPS*length/sum(lengths))) for length in lengths]
    video = av.open(str(OUT / 'evonchat-writing.mp4'), 'w', options={'movflags': '+faststart'})
    stream = video.add_stream('libx264', rate=FPS)
    stream.width, stream.height, stream.pix_fmt = WIDTH, HEIGHT, 'yuv420p'
    stream.options = {'crf': '18', 'preset': 'fast'}
    frame_no, timeline = 0, []

    def write():
        nonlocal frame_no
        canvas = renderer.drawn.astype(np.uint8)
        if frame_no in (0, 60, 180, 300):
            save_png(OUT / f'check-{frame_no//FPS:02d}s.png', canvas)
        frame = av.VideoFrame.from_ndarray(canvas, format='bgr24')
        frame.pts = frame_no
        for packet in stream.encode(frame):
            video.mux(packet)
        frame_no += 1

    for _ in range(15):
        write()
    print('Tracing E → V → O → N → C → H → A → T: 18 strokes, no pen.', flush=True)
    for i, ((letter, path), count) in enumerate(zip(strokes, counts)):
        start = frame_no/FPS
        samples = sr._resample_stroke_points(path, 0.65)
        points = [(round(px), round(py)) for px, py in samples]
        last = 0
        for frame_index in range(count):
            stop = round(frame_index*(len(points)-1)/max(1, count-1))
            if frame_index == 0:
                renderer._reveal_ink_segment(points[0], points[0], allowed)
            for n in range(last+1, stop+1):
                renderer._reveal_ink_segment(points[n-1], points[n], allowed)
            write()
            last = stop
        timeline.append({'letter': letter, 'stroke': i+1, 'start': round(start, 3),
                         'end': round(frame_no/FPS, 3), 'lengthPx': round(lengths[i], 2)})
        # Small lift between strokes; a slightly longer pause between letters.
        pause = 6 if i == len(strokes)-1 or strokes[i+1][0] != letter else 3
        for _ in range(pause):
            write()
    save_png(OUT / 'evonchat-written.png', renderer.drawn.astype(np.uint8))
    for _ in range(75):
        write()
    for packet in stream.encode(None):
        video.mux(packet)
    video.close()
    coverage = float((renderer.revealed & renderer.ink_pixels).sum()/renderer.ink_pixels.sum())
    assert coverage > .999, f'Incomplete writing: {coverage}'
    report = {'text': 'EVONCHAT', 'tool': 'geeklee/srt-whiteboard-animation',
              'renderer': 'RegionStreamRenderer + LineRenderer no-tip adapter',
              'pathSource': 'authored letter centreline paths; SRT arc-length resampling',
              'size': [WIDTH, HEIGHT], 'fps': FPS, 'duration': round(frame_no/FPS, 3),
              'strokeCount': len(strokes), 'pen': False, 'hand': False,
              'blockReveal': False, 'endImageSwap': False, 'inkCoverage': coverage,
              'timeline': timeline}
    (OUT / 'render-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({k: v for k, v in report.items() if k != 'timeline'}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
