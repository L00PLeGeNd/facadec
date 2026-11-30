"""Record continuous terminal motion into assets/demo.mp4 while the demo runs."""

from __future__ import annotations

import subprocess
import threading
import time
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
import pygetwindow as gw
from PIL import ImageGrab

ROOT = Path(r"N:\NoteGlass")
OUT = ROOT / "assets" / "demo.mp4"
FPS = 14
MAX_SECONDS = 30
TITLE = "facadec-demo"


def find_terminal():
    wins = [
        w
        for w in gw.getAllWindows()
        if w.visible
        and w.width > 400
        and (
            TITLE in (w.title or "")
            or "pwsh" in (w.title or "").lower()
            or "NoteGlass" in (w.title or "")
            or "facadec" in (w.title or "").lower()
        )
    ]
    if not wins:
        raise SystemExit("no terminal window found")
    # prefer exact title
    preferred = [w for w in wins if TITLE in (w.title or "")]
    return max(preferred or wins, key=lambda w: w.width * w.height)


def grab(win):
    return np.asarray(
        ImageGrab.grab((win.left, win.top, win.left + win.width, win.top + win.height)).convert("RGB")
    )


def even_frame(frame: np.ndarray) -> np.ndarray:
    h, w = frame.shape[:2]
    return frame[: h - (h % 2), : w - (w % 2)]


def main() -> None:
    # Launch a fresh terminal that immediately runs the coherent demo.
    subprocess.Popen(
        [
            "wt",
            "-d",
            str(ROOT),
            "--title",
            TITLE,
            "powershell",
            "-NoProfile",
            "-File",
            str(ROOT / "scripts" / "demo-coherent.ps1"),
        ]
    )

    # wait for window
    win = None
    for _ in range(40):
        time.sleep(0.15)
        try:
            win = find_terminal()
            if TITLE in (win.title or ""):
                break
        except SystemExit:
            continue
    if win is None:
        raise SystemExit("failed to open demo terminal")

    try:
        win.moveTo(80, 40)
        win.resizeTo(1080, 620)
    except Exception:
        pass
    time.sleep(0.25)

    frames: list[np.ndarray] = []
    stop = threading.Event()
    start = time.time()

    def capture_loop() -> None:
        next_t = time.time()
        while not stop.is_set() and (time.time() - start) < MAX_SECONDS:
            now = time.time()
            if now < next_t:
                time.sleep(0.004)
                continue
            next_t += 1.0 / FPS
            try:
                current = find_terminal()
                frames.append(even_frame(grab(current)))
            except Exception:
                break

    thread = threading.Thread(target=capture_loop, daemon=True)
    thread.start()

    # record through demo runtime
    while time.time() - start < MAX_SECONDS:
        time.sleep(0.35)
        if len(frames) > FPS * 12 and time.time() - start > 18:
            break

    time.sleep(1.5)
    stop.set()
    thread.join(timeout=2)

    if len(frames) < FPS * 4:
        raise SystemExit(f"recording too short: {len(frames)} frames")

    # normalize geometry (window chrome can resize mid-run)
    target_h, target_w = frames[0].shape[:2]
    target_w -= target_w % 2
    target_h -= target_h % 2
    normalized: list[np.ndarray] = []
    for frame in frames:
        canvas = np.full((target_h, target_w, 3), 255, dtype=np.uint8)
        h, w = frame.shape[:2]
        use_h, use_w = min(h, target_h), min(w, target_w)
        canvas[:use_h, :use_w] = frame[:use_h, :use_w]
        normalized.append(canvas)
    frames = normalized

    for _ in range(FPS * 2):
        frames.append(frames[-1])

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
    print(
        "saved",
        OUT,
        "bytes",
        OUT.stat().st_size,
        "frames",
        len(frames),
        "secs",
        round(len(frames) / FPS, 1),
    )


if __name__ == "__main__":
    main()
