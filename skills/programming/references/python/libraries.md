# Library Defaults — Decision Tree

Use these defaults for new code unless the project's `pyproject.toml` specifies
otherwise. Keep existing project choices; do not migrate a stack incidentally.

| Domain | Default and contract | Detailed reference |
|---|---|---|
| CLI | `typer`; `typer.run(main)` for one command, `Typer()` for subcommands | [one-liners.md](one-liners.md) |
| Terminal output | `rich` for tables, progress, tracebacks; keep machine output parseable | [textual-tui.md](textual-tui.md) for full-screen UI |
| HTTP | `httpx2[http2,brotli,zstd]`; use the shared factory, never a bare client | [httpx2-optimization.md](httpx2-optimization.md) |
| JSON | stdlib `json` for cold paths; `orjson` for hot non-Pydantic paths; Pydantic's serializer for models | [orjson-stack.md](orjson-stack.md) |
| Validation | Pydantic v2 at external boundaries; frozen dataclasses for internal records | [data-modeling.md](data-modeling.md) |
| Async | `anyio` task groups; no direct `asyncio` imports | [async-anyio.md](async-anyio.md) |
| HTTP server | FastAPI + Pydantic v2 | [fastapi-stack.md](fastapi-stack.md) |
| ORM | SQLAlchemy 2.x async, typed `Mapped` / `MappedAsDataclass` | [fastapi-stack.md](fastapi-stack.md) |
| Database | Postgres + asyncpg for new applications; migrations via Alembic | [fastapi-stack.md](fastapi-stack.md) |
| TUI | Textual when navigation, state, and input require a full-screen UI | [textual-tui.md](textual-tui.md) |
| AI agents | PydanticAI with typed dependencies and outputs | [pydantic-ai.md](pydantic-ai.md) |
| DataFrames / arrays | Polars + NumPy | [data-processing.md](data-processing.md) |
| Analytical SQL | DuckDB; query files directly and exchange via Arrow when appropriate | [data-processing.md](data-processing.md) |
| Tests | pytest, parametrization, explicit fixtures | [../testing/README.md](../testing/README.md) |
| Settings | `pydantic-settings`; typed env / file settings with explicit prefix | [fastapi-stack.md](fastapi-stack.md) |
| Logging | stdlib logging + RichHandler locally; structlog for production structured logs | [../logging.md](../logging.md) |

## HTTP client

Load [httpx2-optimization.md](httpx2-optimization.md) whenever writing network code.
It owns the sync/async factories, HTTP/2, pool limits, timeouts, transport retries,
TCP_NODELAY, redirects, compression extras, event hooks, and verification. Reuse
that contract instead of copying partial client configurations.

## Database

Use `postgresql+asyncpg://user:pass@host:5432/db`. Prefer Postgres for production;
SQLite tests are suitable only when they do not hide Postgres-specific behavior.

```bash
uv add alembic
uv run alembic init -t async migrations
```

## Tests

Use `test_*.py` / `test_*`, `@pytest.fixture`, and
`@pytest.mark.parametrize`. Mark async tests with `@pytest.mark.anyio`; the
plugin is bundled with AnyIO. Select the asyncio backend when dependencies
require it, as described in [async-anyio.md](async-anyio.md).

```toml
[tool.pytest.ini_options]
minversion = "8.0"
testpaths = ["tests"]
addopts = ["-ra", "--strict-config", "--strict-markers"]
```

## Settings and logging

Validate required settings at the application boundary; avoid scattered
`os.environ.get` calls. Keep credentials out of logs. Use the existing logging
configuration rather than inventing a second structured logging system.
