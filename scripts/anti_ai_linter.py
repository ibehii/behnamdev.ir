#!/usr/bin/env python3
import ast
import collections
import math
import os
import pathlib
import re
import sys

SCANNED_EXTENSIONS = {".astro", ".ts", ".tsx", ".js", ".mjs", ".css", ".py"}
STYLE_TEMPLATE_EXTENSIONS = {".astro", ".ts", ".tsx", ".js", ".mjs", ".css"}
JS_LIKE_EXTENSIONS = {".astro", ".ts", ".tsx", ".js", ".mjs"}
PRUNED_DIRS = {"node_modules", "dist", ".astro", ".git", ".hallmark", "__pycache__"}

BANNED_EMOJI_MAP = {
    chr(0x1F680): "U+1F680",
    chr(0x1F3AF): "U+1F3AF",
    chr(0x2728): "U+2728",
    chr(0x1F525): "U+1F525",
    chr(0x1F389): "U+1F389",
    chr(0x1F916): "U+1F916",
}

EMPTY_CATCH_RE = re.compile(r"\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}", re.MULTILINE)
NARRATION_COMMENT_RE = re.compile(
    r"(?://|/\*+|#)\s*(?:step\s+\d+\b|function\s+to\b|here\s+we\s+implement\b|as\s+requested\b)",
    re.IGNORECASE,
)
COMPLEXITY_COMMENT_RE = re.compile(
    r"\b(?:time|space)\s+complexity\s*:\s*O\s*\(",
    re.IGNORECASE,
)
LIFECYCLE_FLAG_RE = re.compile(
    r"\b_(?:isDestroyed|isMounted|initialized|isTerminated)\b"
)
MACHINE_TRAILER_RE = re.compile(
    r"(?:co-authored-by\s*:[^\n]*(?:gpt|claude|copilot|assistant|gemini)|generated-by\s*:)",
    re.IGNORECASE,
)
TRANSITION_ALL_RE = re.compile(r"(?:\btransition-all\b|\btransition\s*:\s*all\b)")
TOKEN_RE = re.compile(
    r"[A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF]*|\d+|[^\s\w]"
)

MIN_STAT_LINES = 60
MIN_ENTROPY_BITS = 3.5
MIN_BURSTINESS = -0.75


def line_number_at(content: str, offset: int) -> int:
    return content.count("\n", 0, offset) + 1


def iter_target_files(targets: list[str]) -> list[pathlib.Path]:
    discovered: list[pathlib.Path] = []
    for raw in targets:
        root = pathlib.Path(raw)
        if not root.exists():
            raise FileNotFoundError(f"Path does not exist: {raw}")
        if root.is_file():
            if root.suffix in SCANNED_EXTENSIONS:
                discovered.append(root)
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = sorted(d for d in dirnames if d not in PRUNED_DIRS)
            base = pathlib.Path(dirpath)
            for name in sorted(filenames):
                candidate = base / name
                if candidate.suffix in SCANNED_EXTENSIONS:
                    discovered.append(candidate)
    return discovered


def shannon_entropy(tokens: list[str]) -> float:
    total = len(tokens)
    if total == 0:
        return 0.0
    counts = collections.Counter(tokens)
    entropy = 0.0
    for count in counts.values():
        prob = count / total
        entropy -= prob * math.log2(prob)
    return entropy


def line_burstiness(lines: list[str]) -> float:
    lengths = [len(line.strip()) for line in lines if line.strip()]
    if len(lengths) < 2:
        return 0.0
    mean = sum(lengths) / len(lengths)
    variance = sum((val - mean) ** 2 for val in lengths) / len(lengths)
    std = math.sqrt(variance)
    denom = std + mean
    if denom == 0.0:
        return 0.0
    return (std - mean) / denom


def check_python_ast(path: pathlib.Path, content: str) -> list[str]:
    issues: list[str] = []
    try:
        tree = ast.parse(content, filename=str(path))
    except SyntaxError as exc:
        lineno = exc.lineno or 1
        issues.append(f"{path}:{lineno}: Python syntax error: {exc.msg}")
        return issues

    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler):
            is_empty_pass = all(
                isinstance(stmt, ast.Pass)
                or (
                    isinstance(stmt, ast.Expr)
                    and isinstance(stmt.value, ast.Constant)
                    and stmt.value.value is Ellipsis
                )
                for stmt in node.body
            )
            if node.type is None or is_empty_pass:
                issues.append(
                    f"{path}:{node.lineno}: bare or pass-only except block swallows errors"
                )
    return issues


def scan_file(path: pathlib.Path) -> list[str]:
    content = path.read_text(encoding="utf-8")
    issues: list[str] = []
    ext = path.suffix

    if ext in JS_LIKE_EXTENSIONS:
        for match in EMPTY_CATCH_RE.finditer(content):
            line = line_number_at(content, match.start())
            issues.append(f"{path}:{line}: empty catch block swallows errors")

    for regex, message in (
        (NARRATION_COMMENT_RE, "instructional narration comment"),
        (COMPLEXITY_COMMENT_RE, "textbook complexity comment"),
        (LIFECYCLE_FLAG_RE, "artificial lifecycle boolean flag"),
        (MACHINE_TRAILER_RE, "machine co-author or generated-by trailer"),
    ):
        for match in regex.finditer(content):
            line = line_number_at(content, match.start())
            issues.append(f"{path}:{line}: {message} ({match.group(0).strip()})")

    for glyph, code_label in BANNED_EMOJI_MAP.items():
        start = 0
        while True:
            idx = content.find(glyph, start)
            if idx == -1:
                break
            line = line_number_at(content, idx)
            issues.append(f"{path}:{line}: banned hype emoji ({code_label})")
            start = idx + len(glyph)

    if ext in STYLE_TEMPLATE_EXTENSIONS:
        for match in TRANSITION_ALL_RE.finditer(content):
            line = line_number_at(content, match.start())
            issues.append(
                f"{path}:{line}: broad transition ({match.group(0)}) violates Hallmark Gate 10a"
            )

    if ext == ".py":
        issues.extend(check_python_ast(path, content))

    lines = content.splitlines()
    if len(lines) > MIN_STAT_LINES:
        tokens = TOKEN_RE.findall(content)
        entropy = shannon_entropy(tokens)
        if entropy < MIN_ENTROPY_BITS:
            issues.append(
                f"{path}:1: token entropy {entropy:.2f} bits is below {MIN_ENTROPY_BITS:.2f}"
            )
        burst = line_burstiness(lines)
        if burst < MIN_BURSTINESS:
            issues.append(
                f"{path}:1: line burstiness {burst:.2f} is below {MIN_BURSTINESS:.2f}"
            )

    return issues


def main(argv: list[str]) -> int:
    targets = argv[1:] or ["src", "scripts"]
    try:
        files = iter_target_files(targets)
    except FileNotFoundError as exc:
        sys.stderr.write(f"anti_ai_linter: {exc}\n")
        return 1

    if not files:
        sys.stderr.write("anti_ai_linter: no matching source files found\n")
        return 1

    all_issues: list[str] = []
    for file_path in files:
        all_issues.extend(scan_file(file_path))

    if all_issues:
        for issue in all_issues:
            sys.stderr.write(f"{issue}\n")
        sys.stderr.write(
            f"anti_ai_linter: failed with {len(all_issues)} issue(s) across {len(files)} file(s)\n"
        )
        return 1

    sys.stdout.write(f"anti_ai_linter: {len(files)} file(s) clean\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
