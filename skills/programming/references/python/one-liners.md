# One-liner Scripts (PEP 723 + uv)

Every saved `.py` script, including a throwaway script, must carry PEP 723
metadata and a usage comment. Do not require a separate virtualenv,
`requirements.txt`, or `setup.py` for a standalone script.

## Canonical script

Keep these elements in order: shebang, inline metadata, usage comment, future
import, typed implementation, and an entry-point guard.

```python
#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = []
# ///

# ─── How to run ───
# 1. Install uv (if not installed):
#      curl -LsSf https://astral.sh/uv/install.sh | sh
# 2. Run directly (no venv, no pip install needed):
#      uv run my_script.py
# 3. Or make executable and run:
#      chmod +x my_script.py && ./my_script.py
# ──────────────────

from __future__ import annotations


def main() -> None:
    """Run the script."""
    print("ready")


if __name__ == "__main__":
    main()
```

Replace `my_script.py` with the real filename and document accepted arguments.
For async scripts use `anyio.run(main)`, never `asyncio.run`.

## Template generator

```bash
bun run "$SKILL_DIR/scripts/python/new-script.ts" my_tool
bun run "$SKILL_DIR/scripts/python/new-script.ts" my_tool --output ./scripts/my_tool.py
bun run "$SKILL_DIR/scripts/python/new-script.ts" my_tool --deps polars --deps duckdb --deps rich
```

The default destination is temporary. Repeat `--deps` for multiple dependencies.

## Dependency selection

| Task | Dependencies |
|---|---|
| HTTP / API client | `httpx2[http2,brotli,zstd]` |
| Data processing | `polars`, `duckdb` |
| CLI | `typer`, `rich` |
| Scraping | `httpx2[http2,brotli,zstd]`, `selectolax` |
| File watching | `watchfiles` |
| JSON display | `rich` |
| AI / LLM | `pydantic-ai`, `httpx2[http2,brotli,zstd]` |

Use the full client factory from
[httpx2-optimization.md](httpx2-optimization.md), including in small scripts.
Do not copy a reduced HTTP configuration into each example.

## Unsaved terminal one-shots

Use `uv run --with PACKAGE python -c '...'`; repeat `--with` as needed.
This invocation-only form does not replace metadata in a saved script.

## Sources

- [PEP 723](https://peps.python.org/pep-0723/)
- [uv scripts](https://docs.astral.sh/uv/guides/scripts/)
- [Original article](https://www.cottongeeks.com/articles/2025-06-24-fun-with-uv-and-pep-723)
- [One-shot Python tools](https://simonwillison.net/2024/Dec/19/one-shot-python-tools/)
