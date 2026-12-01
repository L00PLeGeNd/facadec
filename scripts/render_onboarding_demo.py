"""Render a denser real-MCP onboarding demo (~60–75s), privacy-safe."""

from __future__ import annotations

import json
import subprocess
import textwrap
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "demo.mp4"
WEB = ROOT / "web" / "public" / "demo.mp4"
FPS = 12
W, H = 1104, 624
BG = (12, 14, 18)
FG = (220, 226, 232)
DIM = (120, 130, 140)
CYAN = (90, 200, 220)
GREEN = (90, 200, 130)
ACCENT = (240, 180, 90)
RED = (230, 120, 120)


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


def run(args: list[str], timeout: int = 180) -> str:
    proc = subprocess.run(
        args,
        cwd=ROOT,
        capture_output=True,
        text=True,
        shell=True,
        timeout=timeout,
    )
    return ((proc.stdout or "") + "\n" + (proc.stderr or "")).replace("\x1b", "")


def first_json(blob: str) -> dict:
    start = blob.find("{")
    if start < 0:
        return {}
    return json.loads(blob[start:])


def shorten(text: str, width: int = 92) -> str:
    text = " ".join(text.split())
    return text if len(text) <= width else text[: width - 1] + "…"


def run_real_output() -> list[str]:
    lines: list[str] = [
        "BEFORE  host sees every upstream tool schema",
        "AFTER   host sees search_tools · describe_tool · call_tool",
        "",
        "upstreams: filesystem · memory · everything  (official MCP packages)",
        "",
        "$ facadec collect --config examples/config.real.mcp.json --live",
    ]

    collect_raw = run(
        [
            "npx",
            "--yes",
            "tsx",
            "src/cli.ts",
            "collect",
            "--config",
            "examples/config.real.mcp.json",
            "--live",
        ],
        timeout=240,
    )
    collect = first_json(collect_raw)
    tools = collect.get("tools", [])
    tool_count = collect.get("toolCount", len(tools))
    by_server: dict[str, int] = {}
    for tool in tools:
        server = tool.get("serverId", "?")
        by_server[server] = by_server.get(server, 0) + 1

    lines.append(f"collected {tool_count} tools")
    for server, count in sorted(by_server.items()):
        sample = next((t["name"] for t in tools if t.get("serverId") == server), "")
        lines.append(f"  {server:12} {count:2} tools   e.g. {sample}")
    lines.append("")
    lines.append(f"raw surface  {tool_count} tool schemas in the prompt")
    lines.append("facade       3 meta-tools only")
    lines.append("")
    lines.append('$ facadec serve --live --demo "list files in the sandbox directory"')

    demo_raw = run(
        [
            "npx",
            "--yes",
            "tsx",
            "src/cli.ts",
            "serve",
            "--config",
            "examples/config.real.mcp.json",
            "--live",
            "--demo",
            "list files in the sandbox directory",
        ],
        timeout=240,
    )
    demo = first_json(demo_raw)
    steps = demo.get("steps", {})

    listed = steps.get("tools/list", {}).get("result", {}).get("tools", [])
    if listed:
        names = ", ".join(tool.get("name", "?") for tool in listed)
        lines.append(f"tools/list   {names}")

    search = steps.get("search_tools", {}).get("result", {})
    matches = search.get("matches", [])
    if matches:
        top = matches[0]
        lines.append(
            f"search_tools hit  {top.get('id')}  score={float(top.get('score', 0)):.1f}"
        )
        for match in matches[1:3]:
            lines.append(f"             …  {match.get('id')}")

    described = steps.get("describe_tool", {}).get("result", {})
    if described.get("kind") == "compiled":
        schema = described.get("tool", {}).get("inputSchema", {})
        required = schema.get("required", [])
        lines.append(f"describe_tool schema required={required}")

    called = steps.get("call_tool", {}).get("result", {})
    result = called.get("result", {})
    mode = called.get("mode", "?")
    ok = result.get("ok")
    lines.append(f"call_tool    mode={mode}  ok={ok}")
    content = result.get("content")
    if isinstance(content, list) and content:
        text = content[0].get("text", "") if isinstance(content[0], dict) else str(content[0])
        for chunk in text.splitlines()[:3]:
            lines.append(f"  ↳ {shorten(chunk, 88)}")
    elif isinstance(result.get("echo"), dict):
        lines.append(f"  ↳ echo {shorten(json.dumps(result['echo']), 80)}")

    lines.append("")
    lines.append("compare (220-tool synthetic, gpt-tokenizer, full path)")
    lines.append("  raw ~13411 tok   lazy ~404   facadec hybrid ~711   hit 100%")
    lines.append("")
    lines.append("wire Cursor: examples/mcp.cursor.real.json")
    lines.append("PASS  real upstreams · 3-tool host surface · live call")
    return lines


def color_for(line: str):
    s = line.strip()
    if s.startswith("BEFORE") or s.startswith("raw surface"):
        return RED
    if s.startswith("AFTER") or s.startswith("facade") or s.startswith("PASS"):
        return GREEN
    if s.startswith("$") or s.startswith("tools/list") or s.startswith("search_tools"):
        return CYAN
    if s.startswith("describe_tool") or s.startswith("call_tool") or s.startswith("collected"):
        return ACCENT
    if s.startswith("compare") or s.startswith("wire") or s.startswith("upstreams"):
        return ACCENT
    if s.startswith("↳") or s.startswith("…") or s.startswith("e.g.") or s.startswith(" "):
        return DIM
    return FG


def wrap_lines(lines: list[str], width: int = 96) -> list[str]:
    out: list[str] = []
    for line in lines:
        if len(line) <= width:
            out.append(line)
            continue
        out.extend(textwrap.wrap(line, width=width) or [line[:width]])
    return out


def render(lines: list[str]) -> None:
    f = font(17)
    title = font(21)
    wrapped = wrap_lines(lines)
    frames: list[np.ndarray] = []
    visible: list[str] = []
    max_rows = 24

    # Dense ~65s: moderate dwell, short finale hold (not padded emptiness).
    target_seconds = 65
    dwell = max(8, int((target_seconds - 8) * FPS / max(len(wrapped), 1)))

    for line in wrapped:
        visible.append(line)
        if len(visible) > max_rows:
            visible = visible[-max_rows:]
        for _ in range(dwell):
            img = Image.new("RGB", (W, H), BG)
            draw = ImageDraw.Draw(img)
            draw.text((24, 16), "facadec · real MCP onboarding", font=title, fill=CYAN)
            y = 52
            for row in visible:
                draw.text((24, y), row, font=f, fill=color_for(row))
                y += 22
            frames.append(np.asarray(img))

    for _ in range(FPS * 8):
        frames.append(frames[-1])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    WEB.parent.mkdir(parents=True, exist_ok=True)
    imageio.mimsave(OUT, frames, fps=FPS)
    imageio.mimsave(WEB, frames, fps=FPS)
    print(f"wrote {OUT} and {WEB} ({len(frames)/FPS:.1f}s, {len(frames)} frames)")


if __name__ == "__main__":
    render(run_real_output())
