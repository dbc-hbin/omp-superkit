# FastAPI + SQLAlchemy 2.x async + Postgres + Pydantic v2

Use this stack for a new Python web API. Keep application lifespan, settings,
database/session ownership, ORM models, API schemas, and routers separate.

## Dependencies

```bash
uv add fastapi 'sqlalchemy[asyncio]>=2.0' asyncpg 'pydantic[email]>=2' pydantic-settings 'uvicorn[standard]' orjson
uv add --dev httpx pytest alembic
```

Use the project's ASGI test transport for in-process tests. Outgoing network code
must follow [httpx2-optimization.md](httpx2-optimization.md).

## Configuration and application lifespan

- Validate settings with `BaseSettings` / `SettingsConfigDict`, including the
  database URL, debug flag, CORS origins, env prefix, and optional `.env`.
- Keep required settings required. Do not invent credential defaults or add
  `type: ignore` to make settings construction pass the checker.
- Construct the app through a factory and register routers explicitly.
- Own the engine in the application lifecycle and await `engine.dispose()` on
  shutdown. Use lifespan for initialization and cleanup.
- Keep `orjson` installed and configure `default_response_class=ORJSONResponse`
  for raw JSON responses. Preserve Pydantic's model serialization path; use
  [orjson-stack.md](orjson-stack.md) for response and streaming distinctions.

```bash
uv run uvicorn myapi.main:app --host 0.0.0.0 --port 8000 --reload
```

## Database and schemas

| Concern | Required contract |
|---|---|
| Driver | Async engine with `postgresql+asyncpg://...`; `pool_pre_ping=True` |
| Sessions | `async_sessionmaker(engine, expire_on_commit=False)`; one scoped session per request |
| Dependency | Async generator yielding `AsyncSession` inside `async with`; inject with `Annotated[..., Depends(...)]` |
| ORM | SQLAlchemy 2.x `DeclarativeBase`, `Mapped`, `mapped_column`; `MappedAsDataclass` when using dataclass constructors |
| Generated columns | For `MappedAsDataclass` models, `init=False` excludes server-generated IDs / timestamps from the dataclass constructor |
| Time | `DateTime(timezone=True)` and timezone-aware application values |
| API models | Separate input `*Create` and output `*Read` Pydantic models |
| ORM conversion | `ConfigDict(from_attributes=True)` on output models; declare `response_model` |
| Transactions | Explicit commit; refresh server-generated values when needed; ensure failures roll back |
| Missing rows | Convert absence to the declared API error, such as HTTP 404 |
| Collections | Materialize `list(result.scalars().all())` when a concrete list is required |

Keep persistence objects behind the API schema boundary. Do not expose ORM
models directly as the public request/response contract.

## Migrations

```bash
uv run alembic init -t async migrations
uv run alembic revision --autogenerate -m "create users"
uv run alembic upgrade head
```

Set `target_metadata = Base.metadata` in `migrations/env.py`. Set
`sqlalchemy.url` to the async database URL in Alembic configuration or through
`config.set_main_option("sqlalchemy.url", str(get_settings().database_url))`.
Inspect generated migrations before applying them.

## Verification and pitfalls

- Exercise create/read behavior through the actual ASGI app, checking status,
  returned schema, persisted values, and a missing-row response.
- Mark async tests with `@pytest.mark.anyio`; use an asyncio backend for
  asyncio-only dependencies. Include lifespan when testing its resources.
- Apply migrations to a Postgres test schema in CI (container or existing test
  service). SQLite cannot verify `JSONB`, `tsvector`, arrays, or other
  Postgres-specific behavior.
- Avoid implicit database I/O during response serialization. Keep
  `expire_on_commit=False`; inspect unloaded relationships separately rather
  than assuming that option fixes every `MissingGreenlet`.
- Size `pool_size` / `max_overflow` for measured concurrency when the pool is
  exhausted. Do not open a new engine per request.
- Use Pydantic v2 `model_config`, not v1 `Config.orm_mode`.

## Sources

- [FastAPI](https://fastapi.tiangolo.com)
- [SQLAlchemy async](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
- [SQLAlchemy dataclasses](https://docs.sqlalchemy.org/en/20/orm/dataclasses.html)
- [asyncpg](https://magicstack.github.io/asyncpg/current/)
- [Pydantic v2 migration](https://docs.pydantic.dev/latest/migration/)
- [Alembic async](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)
