"""Record a dedicated facadec-demo console into assets/demo.mp4."""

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
FPS = 16
MAX_SECONDS = 28
TITLE = "facadec-demo"


def find_demo_window():
    for w in gw.getAllWindows():
        title = (w.title or "").strip()
        if not w.visible:
            continue
        if TITLE in title and w.width > 400 and w.height > 250:
            return w
    raise RuntimeError("facadec-demo window not found")


def grab(win):
    left, top, width, height = win.left, win.top, win.width, win.height
    if width < 200 or height < 150:
        raise RuntimeError("window too small")
    box = (left, top, left + width, top + height)
    return np.asarray(ImageGrab.grab(bbox=box).convert("RGB"))


def even(frame):
    h, w = frame.shape[:2]
    return frame[: h - (h % 2), : w - (w % 2)]


def close_old():
    for w in gw.getAllWindows():
        if TITLE in ((w.title or "").strip()):
            try:
                w.close()
            except Exception:
                pass


def main():
    close_old()
    time.sleep(0.4)

    proc = subprocess.Popen(
        [
            "powershell.exe",
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(ROOT / "scripts" / "demo-coherent.ps1"),
        ],
        cwd=str(ROOT),
        creationflags=subprocess.CREATE_NEW_CONSOLE,
    )

    win = None
    for _ in range(80):
        time.sleep(0.2)
        try:
            win = find_demo_window()
            break
        except RuntimeError:
            continue
    if win is None:
        proc.kill()
        raise SystemExit("failed to open facadec-demo console")

    try:
        win.activate()
    except Exception:
        pass
    try:
        win.moveTo(80, 60)
        win.resizeTo(1080, 620)
    except Exception:
        pass
    time.sleep(0.5)

    # Re-acquire after resize; keep this object for the whole capture.
    try:
        win = find_demo_window()
    except RuntimeError:
        pass

    frames = []
    stop = threading.Event()
    start = time.time()
    misses = 0

    def loop():
        nonlocal misses, win
        next_t = time.time()
        while not stop.is_set() and (time.time() - start) < MAX_SECONDS:
            now = time.time()
            if now < next_t:
                time.sleep(0.003)
                continue
            next_t += 1.0 / FPS
            try:
                # Prefer the locked window object; fall back to title search.
                try:
                    frame = even(grab(win))
                except Exception:
                    win = find_demo_window()
                    frame = even(grab(win))
                frames.append(frame)
            except Exception:
                misses += 1
                if misses > 120:
                    break

    thread = threading.Thread(target=loop, daemon=True)
    thread.start()

    while time.time() - start < MAX_SECONDS:
        if proc.poll() is not None and len(frames) > FPS * 8:
            break
        if len(frames) > FPS * 18 and time.time() - start > 16:
            break
        time.sleep(0.25)

    time.sleep(1.2)
    stop.set()
    thread.join(timeout=2)
    if proc.poll() is None:
        try:
            proc.terminate()
        except Exception:
            pass

    if len(frames) < FPS * 5:
        raise SystemExit(f"recording too short: {len(frames)} frames misses={misses}")

    th, tw = frames[0].shape[:2]
    tw -= tw % 2
    th -= th % 2
    normalized = []
    for frame in frames:
        canvas = np.full((th, tw, 3), 12, dtype=np.uint8)
        h, w = frame.shape[:2]
        canvas[: min(h, th), : min(w, tw)] = frame[: min(h, th), : min(w, tw)]
        normalized.append(canvas)
    frames = normalized
    for _ in range(FPS * 2):
        frames.append(frames[-1])

    sample = frames[min(len(frames) - 1, len(frames) // 2)]
    white_ratio = float(np.mean(np.all(sample > 245, axis=2)))
    if white_ratio > 0.45:
        raise SystemExit(f"privacy gate failed: white_ratio={white_ratio:.2f}")
    top = sample[:40, :, :]
    if float(np.mean(np.all(top > 230, axis=2))) > 0.7:
        raise SystemExit("privacy gate failed: browser chrome suspected")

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
    imageio.imwrite(str(ROOT / "assets" / "_demo_audit.png"), frames[len(frames) // 2])
    print("saved", OUT, OUT.stat().st_size, "frames", len(frames), "secs", round(len(frames) / FPS, 1))


if __name__ == "__main__":
    main()
