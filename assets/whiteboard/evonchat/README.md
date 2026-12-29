# EVONCHAT 逐線手繪背景

## 無筆版本（2026-09-30）

本次成品與可播放預覽：`public/backgrounds/evonchat-whiteboard-no-pen/`。舊影片保留，不覆蓋。

- `source-line-art-no-pen.png`：使用內建 imagegen 編輯原線稿，移除左右下方兩支鉛筆，其他構圖不變。
- `render_background.py` 現在預設使用無筆線稿，關閉筆尖及手部覆蓋。若需重現舊版本，可明確指定 `--source source-line-art.png --show-tip --output-dir <other-output-folder>`。
- 逐條骨架路徑累積線稿，沒有網格擦除、區塊填色或結尾切换原圖；最後停留 3 秒。不含音訊。
- 成品：1920 × 1080、30 fps、46.9 秒、183 條筆畫，MP4 約 0.71 MB；檢測到的墨線覆蓋率 99.96%。
- 未接入網站或部署；預覽頁只提供影片及背景圖的播放／下載。

Imagegen 最終提示詞（內建工具，非 API CLI）：

> Use case: precise-object-edit. Edit target: the attached EVONCHAT background line-art illustration. Remove ONLY the two pencils: one pencil below the open book in the lower left, and the one pencil below the chat bubbles at lower right. Seamlessly replace those pencil shapes with the same warm beige paper background. Keep all other linework, paper plane, open book, plants, chat bubbles, star accents, dark charcoal/blue/orange palette, positions, scale and composition unchanged. Preserve the large clear central negative space and landscape 16:9 composition. Absolutely no pencils, pens, brushes, hands, people, text, letters, logos, extra objects or watermarks in the final image. This image will be skeleton-traced one stroke at a time into a subtle EVONCHAT chat background video; retain crisp thin clean separated linework.

## 原始草稿

成品及預覽：`public/backgrounds/evonchat-whiteboard/`。

- `evonchat-background.png`：1920 × 1080 背景，中央留白。
- `evonchat-drawing.mp4`：逐筆繪製過程，H.264，30 fps，結尾停留 3 秒。
- `index.html`：動畫、完成背景與聊天套用示意，含播放與進度控制。
- `render-report.json`：實際筆畫數、時間、墨跡覆蓋率與每筆時間。

工具來源：https://github.com/geeklee/srt-whiteboard-animation

下載於工作區 `tools/srt-whiteboard-animation`，版本 commit `696a7243c0e6ffb6827676e539c2ca5ebae2bf6b`，MIT 授權。

`source-line-art.png` 使用內建 imagegen 製作；`render_background.py` 重用原工具的 `RegionStreamRenderer._region_skeleton_strokes`、Zhang–Suen 骨架、連通筆畫追蹤、重採樣及筆尖覆蓋元件，逐條落墨。客製配接器取消區域上色與結尾整圖替換，並把每段筆刷計算限縮到小範圍。原工具程式未修改。

靜態 PNG 直接匯出最後一筆累積後的畫布；影片不靠最後切換原圖來补完整度。沒有字幕或旁白，因此未虛構 SRT；annotation 的 subtitle 留空，作畫順序只服務背景構圖。

執行：以 `tools/srt-whiteboard-animation/.venv/Scripts/python.exe -X utf8` 執行本目錄的 `render_background.py`。

這次只新增背景素材與預覽，尚未接入 EVONCHAT 頁面或部署。
