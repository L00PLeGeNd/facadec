from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(r"N:\NoteGlass")

SKIP_DIRS = {".git", "node_modules", "dist", "web/dist", "assets/frames"}
TEXT_EXTS = {
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".json",
    ".md",
    ".html",
    ".css",
    ".yml",
    ".yaml",
    ".ps1",
    ".py",
    ".txt",
}


def should_touch(path: Path) -> bool:
    if any(part in SKIP_DIRS for part in path.parts):
        return False
    if path.suffix.lower() not in TEXT_EXTS and path.name not in {".gitignore"}:
        return False
    # keep generated writer scripts optional
    return True


def transform(text: str, path: Path) -> str:
    # order matters
    text = text.replace("L00PLeGeNd/facadec", "L00PLeGeNd/facadec")
    text = text.replace("l00plegend.github.io/facadec", "l00plegend.github.io/facadec")
    text = text.replace("facadec@0.1.0", "facadec@0.1.0")
    text = text.replace("name\": \"facadec\"", "name\": \"facadec\"")
    text = text.replace('"facadec"', '"facadec"')
    text = text.replace("'facadec'", "'facadec'")
    text = text.replace("`facadec`", "`facadec`")
    text = text.replace("# facadec", "# facadec")
    text = text.replace("facadec —", "facadec —")
    text = text.replace("facadec -", "facadec -")
    text = text.replace("facadec ", "facadec ")
    text = text.replace(" facadec", " facadec")
    text = text.replace("facadec/", "facadec/")
    text = text.replace("/facadec", "/facadec")
    text = text.replace("Configure facadec", "Configure facadec")
    text = text.replace("base: \"/facadec/\"", "base: \"/facadec/\"")
    text = text.replace("base: '/facadec/'", "base: '/facadec/'")
    # leftover bare word at starts/ends
    text = re.sub(r"\btoolc\b", "facadec", text)
    return text


def main() -> None:
    changed = []
    for path in ROOT.rglob("*"):
        if not path.is_file() or not should_touch(path):
            continue
        raw = path.read_bytes()
        if len(raw) > 2 and raw[1] == 0:
            text = raw.decode("utf-16-le")
            if text.startswith("\ufeff"):
                text = text[1:]
        else:
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                continue
        new = transform(text, path)
        if new != text:
            path.write_text(new, encoding="utf-8")
            changed.append(str(path.relative_to(ROOT)))

    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    pkg["name"] = "facadec"
    pkg["description"] = (
        "Facade Compiler for MCP: compile fat tool catalogs into search_tools, "
        "describe_tool, and call_tool."
    )
    pkg["bin"] = {"facadec": "./dist/cli.js"}
    pkg["homepage"] = "https://l00plegend.github.io/facadec/"
    pkg["repository"] = {"type": "git", "url": "git+https://github.com/L00PLeGeNd/facadec.git"}
    pkg["bugs"] = {"url": "https://github.com/L00PLeGeNd/facadec/issues"}
    (ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
    print("changed", len(changed))
    for item in changed[:40]:
        print(" ", item)


if __name__ == "__main__":
    main()
