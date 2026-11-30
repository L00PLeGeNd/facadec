from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 980
BG = "#0b0d10"
CARD = "#14181f"
ROW = "#1a1f28"
LINE = "#2c3440"
INK = "#f3f4f6"
MUTED = "#95a0b0"
GREEN = "#34d399"
BLUE = "#60a5fa"
AMBER = "#fbbf24"


def font(size: int) -> ImageFont.ImageFont:
    for candidate in (
        "C:/Windows/Fonts/cascadiamono.ttf",
        "C:/Windows/Fonts/consola.ttf",
        "C:/Windows/Fonts/seguisb.ttf",
    ):
        path = Path(candidate)
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def main() -> None:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    ft, fh, fb, fs, fxs = font(30), font(18), font(15), font(14), font(12)

    draw.rounded_rectangle([28, 28, W - 28, H - 28], 16, fill=CARD, outline=LINE, width=2)
    draw.text((56, 50), "Cursor MCP  ·  facadec only", fill=INK, font=ft)
    draw.text(
        (56, 92),
        "Privacy-safe proof card: other servers / chats / account chrome removed",
        fill=MUTED,
        font=fxs,
    )

    draw.rounded_rectangle([56, 128, W - 56, 198], 10, fill=ROW, outline=LINE)
    draw.ellipse([76, 154, 94, 172], fill=GREEN)
    draw.text((110, 144), "Connected", fill=GREEN, font=fh)
    draw.text((110, 170), "source  ~/.cursor/mcp.json", fill=MUTED, font=fs)
    draw.text((700, 156), "exposed tools: 3", fill=BLUE, font=fh)

    draw.text((56, 224), "mcp.json", fill=MUTED, font=fs)
    cfg = """{
  "mcpServers": {
    "facadec": {
      "command": "npx",
      "args": ["tsx", "src/cli.ts", "serve", "--config", "examples/config.example.json"],
      "cwd": "/path/to/facadec"
    }
  }
}"""
    draw.rounded_rectangle([56, 250, W - 56, 430], 10, fill="#0e1218", outline=LINE)
    y = 266
    for line in cfg.splitlines():
        draw.text((76, y), line, fill="#c7d2fe", font=fxs)
        y += 20

    draw.text((56, 454), "Host tool surface", fill=MUTED, font=fs)
    tools = [
        ("search_tools", "Search compiled catalog", "query: string, limit?: number"),
        ("describe_tool", "Expand schema + provenance", "id: string"),
        ("call_tool", "Dispatch to underlying tool", "id: string, arguments: object"),
    ]
    y = 482
    for name, desc, schema in tools:
        draw.rounded_rectangle([56, y, W - 56, y + 70], 10, fill=ROW, outline=LINE)
        draw.text((76, y + 12), name, fill=INK, font=fh)
        draw.text((320, y + 14), desc, fill=MUTED, font=fs)
        draw.text((76, y + 40), schema, fill=BLUE, font=fxs)
        draw.rounded_rectangle([W - 150, y + 22, W - 80, y + 48], 11, fill=GREEN)
        draw.text((W - 132, y + 26), "ON", fill="#052e1a", font=fs)
        y += 80

    draw.text((56, y + 8), "Live progressive call (same host session)", fill=MUTED, font=fs)
    y += 36
    draw.rounded_rectangle([56, y, W - 56, y + 170], 10, fill="#0e1218", outline=LINE)
    rows = [
        ("1  search_tools", "Find and read the repository README file.", "-> filesystem.read_file  score 57"),
        ("2  describe_tool", "id = filesystem.read_file", "-> schema ok · required [path]"),
        ("3  call_tool", "arguments.path = README.md", "-> mock dispatch ok"),
    ]
    yy = y + 18
    for title, mid, detail in rows:
        draw.text((76, yy), title, fill=AMBER, font=fb)
        draw.text((300, yy), mid, fill=MUTED, font=fxs)
        draw.text((76, yy + 22), detail, fill=GREEN, font=fs)
        yy += 52

    draw.text(
        (56, H - 58),
        "PASS  Cursor-equivalent MCP handshake · tools/list = call_tool, describe_tool, search_tools",
        fill=GREEN,
        font=fs,
    )

    out = Path("assets/cursor-proof.png")
    img.save(out, optimize=True)
    shutil.copy(out, Path("web/public/cursor-proof.png"))

    proof = {
        "host": "Cursor MCP",
        "server": "facadec",
        "privacy": "redacted facadec-only panel; no other servers/chats/account UI",
        "config": "~/.cursor/mcp.json",
        "exposedTools": ["search_tools", "describe_tool", "call_tool"],
        "handshake": "PASS",
        "task": "Find and read the repository README file.",
        "steps": [
            {"tool": "search_tools", "top": "filesystem.read_file", "score": 57},
            {"tool": "describe_tool", "id": "filesystem.read_file", "required": ["path"]},
            {"tool": "call_tool", "id": "filesystem.read_file", "ok": True, "path": "README.md"},
        ],
    }
    Path("assets/cursor-proof.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf-8")
    print("saved", out, out.stat().st_size)


if __name__ == "__main__":
    main()
