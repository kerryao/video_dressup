# -*- coding: utf-8 -*-
"""
生成面板缩略图。

路径全部从 js/config.js 里读（每条图层的 src → thumb），
所以你把素材分成 assets/outfit/、assets/hat/ 这种子文件夹也没关系，
只要配置里写对，这个脚本就跟着走。

用法（在 dressup 目录里）：
    python tools/make_thumbs.py

不跑也完全能用：页面里小图加载失败会自动退回用原图（只是图标偏小）。
"""

import io
import os
import re
import sys

try:
    from PIL import Image
except ImportError:
    print("缺少 Pillow（pip install pillow）—— 不装也行，页面会自动退回用原图。")
    sys.exit(1)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, "js", "config.js")

SIZE = 256      # 缩略图边长
PAD = 30        # 裁切时留的白边（1080 画布上的像素）


def read_pairs():
    """从 config.js 里抠出 (src, thumb) 对。"""
    with io.open(CONFIG, encoding="utf-8") as f:
        text = f.read()

    # 注释里也会出现 src 示例，先把块注释去掉再扫
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)

    pairs = []
    for m in re.finditer(r"\{[^{}]*\}", text, re.S):
        block = m.group(0)
        src = re.search(r"src:\s*'([^']+)'", block)
        if not src:
            continue
        thumb = re.search(r"thumb:\s*'([^']+)'", block)
        pairs.append((src.group(1), thumb.group(1) if thumb else None))
    return pairs


def make_one(src_path, out_path):
    im = Image.open(src_path).convert("RGBA")
    alpha = im.getchannel("A")
    bbox = alpha.getbbox()
    if not bbox:
        return "全透明"

    # 内容太少（极淡的阴影/光效）就不裁，直接整张缩，免得缩略图一片空白
    visible = sum(1 for v in alpha.getdata() if v > 60)
    if visible < 2000:
        im.resize((SIZE, SIZE), Image.LANCZOS).save(out_path)
        return "ok"

    x0, y0, x1, y1 = bbox
    x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD)
    x1, y1 = min(im.width, x1 + PAD), min(im.height, y1 + PAD)

    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    side = max(x1 - x0, y1 - y0)
    box = (int(cx - side / 2), int(cy - side / 2),
           int(cx + side / 2), int(cy + side / 2))

    im.crop(box).resize((SIZE, SIZE), Image.LANCZOS).save(out_path)
    return "ok"


def main():
    if not os.path.exists(CONFIG):
        print("找不到", CONFIG)
        return 1

    pairs = read_pairs()
    if not pairs:
        print("config.js 里没读到任何 src，检查一下格式？")
        return 1

    made = skipped = missing = 0

    for src, thumb in pairs:
        src_path = os.path.normpath(os.path.join(ROOT, src))
        if not os.path.exists(src_path):
            print("  缺原图:", src)
            missing += 1
            continue

        if not thumb:
            print("  没写 thumb，跳过:", src)
            skipped += 1
            continue

        out_path = os.path.normpath(os.path.join(ROOT, thumb))
        os.makedirs(os.path.dirname(out_path), exist_ok=True)

        try:
            state = make_one(src_path, out_path)
        except Exception as e:                     # noqa: BLE001
            print("  失败:", src, "→", e)
            missing += 1
            continue

        print("  %-8s %s → %s" % (state, src, thumb))
        made += 1

    print("\n完成：生成 %d 张，跳过 %d 张，问题 %d 张" % (made, skipped, missing))
    return 0


if __name__ == "__main__":
    sys.exit(main())
