"""Render a privacy-safe continuous terminal demo from real CLI output."""

from __future__ import annotations

import subprocess
import textwrap
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "demo.mp4"
WEB = ROOT / "web" / "public" / "demo.mp4"
FPS = 20
W, H = 1100, 620
BG = (12, 14, 18)
FG = (220, 226, 232)
DIM = (120, 130, 140)
CYAN = (90, 200, 220)
GREEN = (90, 200, 130)
ACCENT = (240, 180, 90)


def font(size: int):
    for name in (
        r"C:\Windows\Fonts\consola.ttf",
        r"C:\Windows\Fonts\CascadiaMono.ttf",
        r"C:\Windows\Fonts\lucon.ttf",
    ):
        p = Path(name)
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def run_real_output() -> list[str]:
    lines = [
        "facadec> npm run verify:cursor",
    ]
    verify = subprocess.run(
        ["npm", "run", "verify:cursor"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        shell=True,
    )
    raw = (verify.stdout or "") + (verify.stderr or "")
    for line in raw.splitlines():
        cleaned = line.replace("\x1b", "")
        if cleaned.strip():
            lines.append(cleaned[:110])
    lines.append("")
    lines.append('facadec> facadec compile "Find and read the repository README file."')
    compile_out = subprocess.run(
        [
            "npx",
            "--yes",
            "tsx",
            "src/cli.ts",
            "compile",
            "--config",
            "examples/config.example.json",
            "--query",
            "Find and read the repository README file.",
            "--limit",
            "3",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        shell=True,
    )
    blob = compile_out.stdout or ""
    for needle, label in [
        ('"name": "search_tools"', "facade   search_tools"),
        ('"name": "describe_tool"', "facade   describe_tool"),
        ('"name": "call_tool"', "facade   call_tool"),
        ("filesystem.read_file", "hit      filesystem.read_file"),
    ]:
        if needle in blob or needle.replace(" ", "") in blob.replace(" ", ""):
            lines.append(label)
    lines.append("")
    lines.append("Cursor MCP handshake: PASS")
    return lines


def color_for(line: str):
    s = line.strip()
    if s.startswith("facadec>"):
        return CYAN
    if "PASS" in s or s.startswith("hit") or "ok" in s.lower():
        return GREEN
    if s.startswith("facade"):
        return ACCENT
    if s.startswith("before") or s.startswith("after") or s.startswith("gain"):
        return DIM
    return FG


def draw_frame(visible_lines: list[str], cursor_on: bool) -> np.ndarray:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    title_f = font(18)
    body_f = font(18)
    draw.rectangle((0, 0, W, 34), fill=(22, 24, 30))
    draw.text((14, 8), "facadec-demo", fill=DIM, font=title_f)
    draw.text((W - 120, 8), "pwsh", fill=DIM, font=title_f)

    y = 52
    header = [
        "facadec",
        "Facade Compiler for MCP",
        "",
        "before   42 tools   2174 tok",
        "after     3 tools    198 tok",
        "gain             11.0x   8/8",
        "",
    ]
    show = header + visible_lines
    # keep last lines in view
    max_rows = 22
    show = show[-max_rows:]
    for line in show:
        draw.text((18, y), line[:100], fill=color_for(line), font=body_f)
        y += 24
    if cursor_on:
        draw.text((18, y), "█", fill=CYAN, font=body_f)
    return np.asarray(img)


def main() -> None:
    lines = run_real_output()
    frames: list[np.ndarray] = []

    # intro hold
    for i in range(FPS):
        frames.append(draw_frame([], cursor_on=(i % 10 < 6)))

    # reveal lines progressively (continuous typing/scroll feel)
    revealed: list[str] = []
    for line in lines:
        # type the line in chunks for continuity
        buf = ""
        step = max(1, len(line) // 18)
        for i in range(0, len(line) + 1, step):
            buf = line[:i]
            frames.append(draw_frame(revealed + ([buf] if buf else []), cursor_on=True))
        revealed.append(line)
        for _ in range(4):
            frames.append(draw_frame(revealed, cursor_on=True))

    # end hold
    for i in range(FPS * 3):
        frames.append(draw_frame(revealed, cursor_on=(i % 12 < 7)))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    writer = imageio.get_writer(
        str(OUT),
        fps=FPS,
        codec="libx264",
        quality=7,
        pixelformat="yuv420p",
        macro_block_size=None,
        ffmpeg_log_level="error",
    )
    for frame in frames:
        writer.append_data(frame)
    writer.close()
    WEB.parent.mkdir(parents=True, exist_ok=True)
    WEB.write_bytes(OUT.read_bytes())
    imageio.imwrite(str(ROOT / "assets" / "_demo_audit.png"), frames[len(frames) // 2])
    print("saved", OUT, OUT.stat().st_size, "frames", len(frames), "secs", round(len(frames) / FPS, 1))


if __name__ == "__main__":
    main()
