# orjson — Selection and Integration

Use stdlib `json` for cold paths and configuration. Consider `orjson` for
measured JSON hot paths such as cache/queue payloads, logs, and raw API
responses. Keep Pydantic v2 model serialization in `model_dump_json()` unless
a concrete integration requires a different representation.

## Install

```toml
dependencies = ["orjson>=3.10"]
```

Check wheel/runtime support for the deployment target rather than assuming
every Python implementation is supported.

## Encoding contract

- `orjson.dumps` returns bytes; decode only for a consumer requiring text.
- Use `default=` for unsupported types, not a `JSONEncoder` subclass.
  The callback must raise `TypeError` for unhandled values; returning
  `None` would silently encode JSON null.
- Preserve Decimal precision and custom domain encodings deliberately.
- Native dataclass serialization does not require
  `OPT_SERIALIZE_DATACLASS` in current orjson.
- Do not claim dict/list subclasses are universally unsupported; inspect
  passthrough options when custom serialization is required.

## Options and edge cases

| Option / case | Contract |
|---|---|
| `OPT_NAIVE_UTC` | Treat naive datetime values as UTC only if that is the application's time contract |
| `OPT_UTC_Z` | Render UTC with a `Z` suffix |
| `OPT_SERIALIZE_NUMPY` | Enable supported NumPy value serialization |
| `OPT_NON_STR_KEYS` | Enable supported non-string keys; check for collisions after conversion |
| `OPT_SORT_KEYS` | Request sorted output when required; benchmark its cost |
| `OPT_INDENT_2` | Two-space pretty printing; there is no general `indent` argument |
| Integers | Default supports 64-bit values; `OPT_STRICT_INTEGER` enforces the 53-bit boundary needed by some consumers |
| Datetimes | Prefer timezone-aware inputs; naive values do not implicitly acquire the system timezone |

Enable options for the payload contract rather than copying every flag into
a universal default. Test boundary values in the consumer's JSON parser.

## FastAPI and streaming

For raw responses, the stack default is
`FastAPI(default_response_class=ORJSONResponse)`. Keep Pydantic response
models and their validation/serialization behavior intact; do not convert a
model to a dict just to route it through orjson. Response-class configuration
does not replace request validation.

The exact response serialization path depends on the installed FastAPI /
Pydantic versions. Inspect or measure that path before claiming an encoder is
bypassed or faster.

`ORJSONResponse` buffers its response. For NDJSON use `StreamingResponse`
with individually encoded records and newline delimiters; SSE needs its own
event framing. Verify the bytes, media type, and streaming behavior.

## Cache, queue, and logging integrations

- Redis can consume encoded bytes directly. Distinguish a missing cache key
  from a present falsey value; parse the returned bytes at the boundary.
- A queue serializer's content type/encoding must match its decoder. Convert
  bytes to text only when the queue API requires it.
- For structlog, integrate through `JSONRenderer(serializer=orjson.dumps)`
  with an output pipeline that accepts bytes.
- Do not promise a fixed speedup or negligible callback cost. Benchmark
  representative payloads, versions, warmup, and the full request/consumer
  path; serialization microbenchmarks alone do not establish endpoint gains.

## Sources

- [orjson options and supported types](https://github.com/ijl/orjson)
- [Pydantic serialization](https://docs.pydantic.dev/latest/concepts/serialization/)
- [FastAPI custom responses](https://fastapi.tiangolo.com/advanced/custom-response/)
- [Original FastAPI discussion](https://github.com/fastapi/fastapi/discussions/11728)
- [structlog JSONRenderer](https://www.structlog.org/en/stable/api.html#structlog.processors.JSONRenderer)
