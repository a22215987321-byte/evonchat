"""EVONCHAT 的逐線白板素材。重用 SRT Whiteboard 骨架追蹤，預設不顯示筆。

執行：<srt-whiteboard-animation/.venv/Scripts/python.exe> -X utf8 render_background.py
不使用網格填色、區域擦除或結尾整張原圖替換。
"""
from pathlib import Path
import argparse
import json
import math
import sys
import time

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[2]
TOOL = PROJECT.parent / 'tools' / 'srt-whiteboard-animation'
sys.path.insert(0, str(TOOL / 'scripts'))
import cv2
import numpy as np
import av
from PIL import Image
import stream_render as sr
from render_stream_whiteboard import RegionStreamRenderer

FPS, WIDTH, HEIGHT = 30, 1920, 1080
BG = '#F5EBD7'


class LineRenderer(RegionStreamRenderer):
    def __init__(self, image, annotation, cfg, show_tip=False):
        super().__init__(image, annotation, cfg, hand_png=None, bare_tip=not show_tip)
        # Retain source antialiasing only within one pixel of the detected ink.
        self.paintable = cv2.dilate(self.ink_pixels.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        self.revealed = np.zeros((self.out_h, self.out_w), dtype=bool)

    def _reveal_ink_segment(self, a, b, allowed):
        # Small local brush follows one actual skeleton segment. Never reveal a region.
        radius = self.cfg.ink_reveal_radius
        pad = radius + 2
        x0, x1 = max(0, min(a[0], b[0])-pad), min(self.out_w, max(a[0], b[0])+pad+1)
        y0, y1 = max(0, min(a[1], b[1])-pad), min(self.out_h, max(a[1], b[1])+pad+1)
        if x0 >= x1 or y0 >= y1:
            return
        seg = np.zeros((y1-y0, x1-x0), np.uint8)
        cv2.line(seg, (a[0]-x0, a[1]-y0), (b[0]-x0, b[1]-y0), 255,
                 thickness=2*radius+1, lineType=cv2.LINE_AA)
        mask = (seg > 0) & self.paintable[y0:y1, x0:x1] & allowed[y0:y1, x0:x1]
        self.drawn[y0:y1, x0:x1][mask] = self.color_img[y0:y1, x0:x1][mask]
        self.revealed[y0:y1, x0:x1][mask] = True


def save_png(path, bgr):
    Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)).save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=HERE / 'source-line-art-no-pen.png')
    parser.add_argument('--output-dir', type=Path,
                        default=PROJECT / 'public' / 'backgrounds' / 'evonchat-whiteboard-no-pen')
    parser.add_argument('--show-tip', action='store_true', help='Optional legacy pen overlay; off by default.')
    args = parser.parse_args()
    OUT = args.output_dir.resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    source = sr._imread_any(str(args.source))
    h, w = source.shape[:2]
    annotation = {
        'sceneId': 'evonchat-background', 'canvas': {'width': w, 'height': h},
        'storyBasis': '背景素材的描繪順序：對話、傳遞想法、創作與成長、交流。沒有旁白字幕。',
        'sceneDurationMs': 48000,
        'elements': [{
            'id': 'line-art', 'label': 'EVONCHAT 周邊線稿', 'sequence': 1,
            'narrativeRole': '聊天背景的外圍插圖', 'subtitle': '', 'type': 'illustration',
            'region': {'x': 0, 'y': 0, 'width': w, 'height': h},
            'reveal': {'direction': 'top_to_bottom', 'startMs': 600,
                       'durationMs': 44000, 'maskPaddingPx': 0, 'protectedRegions': []},
            'handPath': {'start': [70, 50], 'end': [1600, 870], 'easing': 'linear'}
        }]
    }
    (OUT / 'source-line-art.annotation.json').write_text(json.dumps(annotation, ensure_ascii=False, indent=2), encoding='utf-8')
    cfg = sr.Config(fps=FPS, cap_long_edge=WIDTH, grid_edge=2, ink_path_mode='skeleton',
                    canvas_hex=BG, match_bg=False, ink_reveal_radius=3,
                    skeleton_min_points=2, skeleton_resample_spacing=1.5,
                    target_hand_height=95, color_weight=0)
    renderer = LineRenderer(source, annotation, cfg, show_tip=args.show_tip)
    if not args.show_tip:
        assert renderer.tip is None, 'No pen or hand overlay is allowed.'
    assert (renderer.out_w, renderer.out_h) == (WIDTH, HEIGHT)
    allowed = np.ones((HEIGHT, WIDTH), bool)
    print('SRT Whiteboard: extracting centerline strokes...', flush=True)
    strokes = renderer._region_skeleton_strokes(allowed)
    if not strokes:
        raise RuntimeError('骨架追蹤沒有取得筆画，停止而不改用區塊填色。')

    # Order individual strokes by subject. No subject is revealed as a whole region.
    def category(s):
        a = np.asarray(s)
        x, y = a.mean(axis=0)
        if x < 650 and y < 290 and a[:, 1].max() < 335:
            return 0
        if x > 1250 and y < 440:
            return 1
        if x < 700:
            return 2
        return 3
    strokes.sort(key=lambda s: (category(s), min(y for x, y in s)//18, min(x for x, y in s)))
    lengths = [sr._stroke_cumulative_length(s)[-1] for s in strokes]
    # Keep every tiny dot and junction: any untraced residual is another small stroke.
    coverage = np.zeros((HEIGHT, WIDTH), np.uint8)
    for stroke in strokes:
        cv2.polylines(coverage, [np.asarray(stroke, np.int32)], False, 255, 7, cv2.LINE_AA)
    residual = (renderer.ink_pixels & (coverage == 0)).astype(np.uint8)
    count, labels, stats, centers = cv2.connectedComponentsWithStats(residual, 8)
    for i in range(1, count):
        yy, xx = np.where(labels == i)
        points = sorted(zip(xx.tolist(), yy.tolist()), key=lambda p: (p[1], p[0]))
        if len(points) == 1:
            points.append(points[0])
        strokes.append(points)
        lengths.append(max(1., sr._stroke_cumulative_length(points)[-1]))
    total_length = sum(lengths)
    lift_frames = 1
    drawing_frames = 1320
    min_frames = 2
    available = max(300, drawing_frames - len(strokes) * (lift_frames + min_frames))
    frame_counts = [min_frames + round(available * n / total_length) for n in lengths]
    print(f'{len(strokes)} strokes / {total_length:.0f}px of traced linework', flush=True)

    video = av.open(str(OUT / 'evonchat-drawing.mp4'), 'w', options={'movflags': '+faststart'})
    stream = video.add_stream('libx264', rate=FPS)
    stream.width, stream.height, stream.pix_fmt = WIDTH, HEIGHT, 'yuv420p'
    stream.options = {'crf': '18', 'preset': 'fast'}
    frame_no = 0
    timeline = []
    checkpoints = [0, 8*FPS, 20*FPS, 34*FPS]

    def write(bgr):
        nonlocal frame_no
        if frame_no in checkpoints:
            save_png(OUT / f'check-{frame_no//FPS:02d}s.png', bgr)
        frame = av.VideoFrame.from_ndarray(bgr, format='bgr24')
        frame.pts = frame_no
        for packet in stream.encode(frame):
            video.mux(packet)
        frame_no += 1

    for _ in range(18):
        write(renderer.drawn.astype(np.uint8))
    for n, (stroke, nf) in enumerate(zip(strokes, frame_counts)):
        start = frame_no / FPS
        # Arc-length resampling produces constant-speed movement, even on a long contour.
        path = sr._resample_stroke_points(stroke, max(0.7, lengths[n] / max(nf*2, 1)))
        path = [(round(x), round(y)) for x, y in path]
        last = 0
        for fi in range(nf):
            stop = round(fi*(len(path)-1)/max(nf-1, 1))
            if fi == 0:
                renderer._reveal_ink_segment(path[0], path[0], allowed)
            else:
                for k in range(last+1, stop+1):
                    renderer._reveal_ink_segment(path[k-1], path[k], allowed)
            write(renderer._snapshot_with_tip(*path[stop]))
            last = stop
        for _ in range(lift_frames):
            write(renderer.drawn.astype(np.uint8))
        timeline.append({'stroke': n+1, 'start': round(start, 3), 'end': round(frame_no/FPS, 3),
                         'points': len(stroke), 'lengthPx': round(lengths[n], 1)})
        if n % 50 == 0:
            print(f'  drawn {n+1}/{len(strokes)} strokes', flush=True)

    final = renderer.drawn.astype(np.uint8)
    # The still image is exactly the accumulated strokes, with no full-image replacement.
    save_png(OUT / 'evonchat-background.png', final)
    for _ in range(90):
        write(final)
    for packet in stream.encode(None):
        video.mux(packet)
    video.close()
    covered = int((renderer.revealed & renderer.ink_pixels).sum())
    ink = int(renderer.ink_pixels.sum())
    report = {'tool': 'geeklee/srt-whiteboard-animation', 'upstreamCommit': '696a7243c0e6ffb6827676e539c2ca5ebae2bf6b',
              'sourceSize': [w, h], 'outputSize': [WIDTH, HEIGHT], 'fps': FPS,
              'strokeCount': len(strokes), 'durationSeconds': round(frame_no/FPS, 3),
              'inkCoverage': round(covered/max(1, ink), 6), 'colorWipe': False,
              'penOverlay': args.show_tip, 'handOverlay': False,
              'source': args.source.name,
              'gridReveal': False, 'endImageSwap': False, 'timeline': timeline,
              'renderSeconds': round(time.monotonic()-started, 2)}
    (OUT / 'render-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k != 'timeline'}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
