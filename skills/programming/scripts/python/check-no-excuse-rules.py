#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
# noqa: SIZE_OK  — single self-contained checker, splitting adds import ceremony for no readability gain
"""Check Python files for no-excuse violations.

The python-programmer skill enforces these rules. Run after editing.

Rules:
  cast-any             - cast(Any, ...) / cast(typing.Any, ...) / typing.cast(Any, ...)
  type-ignore          - `# type: ignore` comments (any variant)
  pyright-ignore       - `# pyright: ignore` comments (any variant)
  bare-except          - `except:` with no class
  silent-except        - `except X: pass` or `except X: ...` (single statement)
  no-asyncio           - `import asyncio` / `from asyncio import ...`
                         Opt out per import line: trailing `# noqa: ANYIO_OK`
  no-pandas            - `import pandas` / `from pandas import ...`
                         Opt out per import line: trailing `# noqa: PANDAS_OK`
  mutable-dataclass    - @dataclass without frozen=True
                         Opt out: trailing `# noqa: MUTABLE_OK`
  missing-slots        - @dataclass without slots=True
                         Opt out: trailing `# noqa: SLOTS_OK`
  raw-dict-return      - function returns bare `dict` type
                         Opt out: trailing `# noqa: DICT_OK`
  missing-assert-never - match statement without assert_never in default case
                         Opt out: `# noqa: MATCH_OK` on the match line
  generic-exception    - raise ValueError/TypeError/RuntimeError with bare string
                         Opt out: trailing `# noqa: GENERIC_ERR_OK`
  no-object            - `object` used as type annotation (param, return, variable)
                         Opt out: trailing `# noqa: OBJECT_OK`
  if-elif-on-variant   - isinstance/enum-comparison if/elif chain (should be match/case)
                         Opt out: trailing `# noqa: IF_VARIANT_OK`
  oversized-module     - file exceeds 250 pure LOC (non-blank, non-comment)
                         Opt out: `# noqa: SIZE_OK` in first 10 lines
  broad-except         - `except Exception` / `except BaseException` (too broad)
                         Opt out: trailing `# noqa: BROAD_EXCEPT_OK`

Usage:
  check-no-excuse-rules.py <file-or-dir>...

Exit codes:
  0 - no violations
  1 - one or more violations
  2 - input error (path missing, etc.)
"""
from __future__ import annotations

import ast
import io
import re
import sys
import tokenize
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

EXCLUDED_DIRS = frozenset({
    ".git", ".hg", ".svn", ".venv", "venv", "env", ".env",
    "__pycache__", ".tox", ".nox", "dist", "build", ".eggs",
    ".ruff_cache", ".mypy_cache", ".pytest_cache", ".basedpyright",
    "node_modules",
})

SUPPRESSION_RE = re.compile(r"#\s*(type|pyright)\s*:\s*ignore\b")
ANYIO_OK_RE = re.compile(r"#\s*noqa:\s*ANYIO_OK\b")
PANDAS_OK_RE = re.compile(r"#\s*noqa:\s*PANDAS_OK\b")

BANNED_IMPORTS: dict[str, tuple[str, re.Pattern[str], str]] = {
    "asyncio": (
        "no-asyncio",
        ANYIO_OK_RE,
        "import asyncio - use anyio (opt out: trailing `# noqa: ANYIO_OK`)",
    ),
    "pandas": (
        "no-pandas",
        PANDAS_OK_RE,
        "import pandas - use polars (opt out: trailing `# noqa: PANDAS_OK`)",
    ),
}

# Opt-out patterns for new Rust-like rules
MUTABLE_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*MUTABLE_OK")
SLOTS_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*SLOTS_OK")
DICT_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*DICT_OK")
MATCH_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*MATCH_OK")
GENERIC_ERR_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*GENERIC_ERR_OK")
OBJECT_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*OBJECT_OK")
IF_VARIANT_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*IF_VARIANT_OK")
SIZE_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*SIZE_OK")
BROAD_EXCEPT_OK_RE: re.Pattern[str] = re.compile(r"#\s*noqa:\s*BROAD_EXCEPT_OK")

PURE_LOC_LIMIT: int = 250


@dataclass(frozen=True, slots=True)
class Violation:
    rule: str
    file: Path
    line: int
    col: int
    message: str

    def render(self) -> str:
        return f"{self.file}:{self.line}:{self.col}: [{self.rule}] {self.message}"


def _at_node(rule: str, file: Path, node: ast.expr | ast.stmt | ast.ExceptHandler, message: str) -> Violation:
    return Violation(rule, file, node.lineno, node.col_offset + 1, message)


def discover_files(inputs: Iterable[Path]) -> list[Path]:
    seen: set[Path] = set()
    for raw in inputs:
        path = raw.resolve()
        if not path.exists():
            print(f"check-no-excuse-rules: input does not exist: {path}", file=sys.stderr)
            sys.exit(2)
        if path.is_file():
            if path.suffix == ".py":
                seen.add(path)
            continue
        for child in path.rglob("*.py"):
            if any(part in EXCLUDED_DIRS for part in child.parts):
                continue
            seen.add(child)
    return sorted(seen)


def _name(node: ast.expr | None) -> str | None:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return node.attr
    return None


def _enabled(decorator: ast.expr, keyword: str) -> bool:
    if isinstance(decorator, ast.Call):
        for kw in decorator.keywords:
            if kw.arg == keyword and isinstance(kw.value, ast.Constant):
                return bool(kw.value.value)
    return False


def _asserts_never(case: ast.match_case) -> bool:
    pattern = case.pattern
    if not isinstance(pattern, ast.MatchAs):
        return False
    inner = pattern.pattern
    if inner is not None and not (
        isinstance(inner, ast.MatchAs) and inner.pattern is None and inner.name is None
    ):
        return False
    return any(
        isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Call)
        and _name(stmt.value.func) == "assert_never"
        for stmt in case.body
    )


def _variant(test: ast.expr) -> bool:
    if isinstance(test, ast.Call):
        return isinstance(test.func, ast.Name) and test.func.id == "isinstance"
    return (
        isinstance(test, ast.Compare) and len(test.ops) == 1
        and isinstance(test.ops[0], (ast.Eq, ast.Is))
        and (isinstance(test.left, ast.Attribute) or isinstance(test.comparators[0], ast.Attribute))
    )


def _variant_chain(node: ast.If) -> bool:
    if not _variant(node.test):
        return False
    while len(node.orelse) == 1 and isinstance(node.orelse[0], ast.If):
        node = node.orelse[0]
        if _variant(node.test):
            return True
    return False


def find_comment_violations(source: str, file: Path) -> list[Violation]:
    """Use tokenize so we don't false-match `# type: ignore` inside string literals."""
    violations: list[Violation] = []
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(source).readline))
    except tokenize.TokenError as exc:
        print(f"check-no-excuse-rules: tokenize failed for {file}: {exc}", file=sys.stderr)
        return violations

    for tok in tokens:
        if tok.type != tokenize.COMMENT:
            continue
        match = SUPPRESSION_RE.search(tok.string)
        if not match:
            continue
        kind = match.group(1)
        rule = "type-ignore" if kind == "type" else "pyright-ignore"
        violations.append(Violation(
            rule=rule,
            file=file,
            line=tok.start[0],
            col=tok.start[1] + match.start() + 1,
            message=f"`# {kind}: ignore` - fix the underlying type instead",
        ))
    return violations


def find_oversized_module_violations(
    source_lines: list[str], file: Path,
) -> list[Violation]:
    """Check if file exceeds 250 pure LOC (non-blank, non-comment)."""
    # File-level opt-out in first 10 lines (shebang + script metadata can push it down)
    for line in source_lines[:10]:
        if SIZE_OK_RE.search(line):
            return []

    pure_loc = sum(
        1 for line in source_lines
        if line.strip() and not line.strip().startswith("#")
    )
    if pure_loc > PURE_LOC_LIMIT:
        return [Violation(
            rule="oversized-module",
            file=file,
            line=1,
            col=1,
            message=f"{pure_loc} pure LOC (limit: {PURE_LOC_LIMIT}) \u2014 split by responsibility",
        )]
    return []


def check_file(file: Path) -> list[Violation]:
    source = file.read_text(encoding="utf-8")
    try:
        tree = ast.parse(source, filename=str(file))
    except SyntaxError as exc:
        return [Violation(
            rule="syntax-error",
            file=file,
            line=exc.lineno or 1,
            col=exc.offset or 1,
            message=f"SyntaxError: {exc.msg}",
        )]

    source_lines = source.splitlines()
    # One breadth-first traversal, separate buckets to preserve CLI diagnostic order.
    general: list[Violation] = []
    imports: list[Violation] = []
    dataclasses: list[Violation] = []
    returns: list[Violation] = []
    matches: list[Violation] = []
    raises: list[Violation] = []
    objects: list[Violation] = []
    variants: list[Violation] = []
    broad: list[Violation] = []

    def exempt(node: ast.expr | ast.stmt | ast.ExceptHandler, rule: re.Pattern[str]) -> bool:
        return node.lineno <= len(source_lines) and rule.search(source_lines[node.lineno - 1]) is not None

    def check_annotation(annotation: ast.expr | None) -> None:
        if annotation is None:
            return
        for child in ast.walk(annotation):
            if isinstance(child, ast.Name) and child.id == "object":
                if exempt(child, OBJECT_OK_RE):
                    return
                objects.append(_at_node(
                    "no-object", file, child,
                    "`object` as type annotation \u2014 use Protocol, TypeVar, or union",
                ))

    for node in ast.walk(tree):
        match node:  # noqa: MATCH_OK  — filtering walk, not discriminating a closed union
            case ast.Call() if _name(node.func) == "cast" and node.args and _name(node.args[0]) == "Any":
                general.append(_at_node(
                    "cast-any", file, node,
                    "cast(Any, ...) - narrow with isinstance/TypeGuard or use a Protocol/TypedDict",
                ))
            case ast.ExceptHandler():
                if node.type is None:
                    general.append(_at_node(
                        "bare-except", file, node, "bare `except:` - catch the narrowest exception you mean",
                    ))
                exc_name = _name(node.type)
                if exc_name in {"Exception", "BaseException"} and not exempt(node, BROAD_EXCEPT_OK_RE):
                    broad.append(_at_node(
                        "broad-except", file, node,
                        f"`except {exc_name}` is too broad \u2014 catch the specific exception you expect",
                    ))
                if len(node.body) != 1:
                    continue
                body = node.body[0]
                if isinstance(body, ast.Pass):
                    statement = "pass"
                elif (
                    isinstance(body, ast.Expr)
                    and isinstance(body.value, ast.Constant)
                    and body.value.value is Ellipsis
                ):
                    statement = "..."
                else:
                    continue
                general.append(_at_node(
                    "silent-except", file, body,
                    f"silent `except: {statement}` - log, re-raise, or actually handle the error",
                ))
            case ast.Import() | ast.ImportFrom():
                if isinstance(node, ast.Import):
                    modules = [alias.name for alias in node.names]
                else:
                    modules = [node.module or ""]
                for module in modules:
                    ban = BANNED_IMPORTS.get(module.partition(".")[0])
                    if ban is None:
                        continue
                    rule, opt_re, message = ban
                    if not exempt(node, opt_re):
                        imports.append(_at_node(rule, file, node, message))
            case ast.ClassDef():
                for dec in node.decorator_list:
                    target = dec
                    while isinstance(target, ast.Call):
                        target = target.func
                    if _name(target) != "dataclass":
                        continue
                    for keyword, opt_re, rule in (
                        ("frozen", MUTABLE_OK_RE, "mutable-dataclass"),
                        ("slots", SLOTS_OK_RE, "missing-slots"),
                    ):
                        if not _enabled(dec, keyword) and not exempt(dec, opt_re):
                            dataclasses.append(_at_node(
                                rule, file, dec, f"class {node.name}: @dataclass without {keyword}=True",
                            ))
            case ast.FunctionDef() | ast.AsyncFunctionDef():
                if _name(node.returns) == "dict" and not exempt(node, DICT_OK_RE):
                    returns.append(_at_node(
                        "raw-dict-return", file, node,
                        f"`{node.name}` returns bare dict - use TypedDict/dataclass/Pydantic model",
                    ))
                args = node.args
                for arg in (*args.args, *args.posonlyargs, *args.kwonlyargs, args.vararg, args.kwarg):
                    if arg is not None:
                        check_annotation(arg.annotation)
                check_annotation(node.returns)
            case ast.AnnAssign():
                check_annotation(node.annotation)
            case ast.Match():
                if not exempt(node, MATCH_OK_RE) and not any(map(_asserts_never, node.cases)):
                    matches.append(_at_node(
                        "missing-assert-never", file, node, "match without `case _: assert_never(x)` default",
                    ))
            case ast.Raise(exc=ast.Call() as raised) if raised.args:
                exc_name = _name(raised.func)
                if exc_name not in {"ValueError", "TypeError", "RuntimeError", "KeyError"}:
                    continue
                if not exempt(node, GENERIC_ERR_OK_RE) and all(
                    (isinstance(arg, ast.Constant) and isinstance(arg.value, str))
                    or isinstance(arg, ast.JoinedStr)
                    for arg in raised.args
                ):
                    raises.append(_at_node(
                        "generic-exception", file, node,
                        f'`raise {exc_name}("...")` - define a typed error class instead',
                    ))
            case ast.If() if not exempt(node, IF_VARIANT_OK_RE) and _variant_chain(node):
                variants.append(_at_node(
                    "if-elif-on-variant", file, node,
                    "isinstance/enum if/elif chain \u2014 use match/case + assert_never",
                ))

    return [
        *general,
        *imports,
        *find_comment_violations(source, file),
        *dataclasses,
        *returns,
        *matches,
        *raises,
        *objects,
        *variants,
        *find_oversized_module_violations(source_lines, file),
        *broad,
    ]


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: check-no-excuse-rules.py <file-or-dir>...", file=sys.stderr)
        return 2

    files = discover_files(Path(arg) for arg in sys.argv[1:])
    if not files:
        print("check-no-excuse-rules: no .py files found", file=sys.stderr)
        return 0

    violations: list[Violation] = []
    for file in files:
        violations.extend(check_file(file))

    if not violations:
        print(f"no violations in {len(files)} file(s)")
        return 0

    for violation in violations:
        print(violation.render(), file=sys.stderr)
    print(
        f"\n{len(violations)} violation(s) in {len(files)} file(s)",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
