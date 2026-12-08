# httpx2 — Production Defaults

Every outgoing HTTP request uses `httpx2[http2,brotli,zstd]`. Keep HTTP/2,
compression support, pool limits, split timeouts, connection retries,
TCP_NODELAY, redirects, and observability enabled by default.
A bare client is not this stack's factory contract.

## Installation

```toml
dependencies = ["httpx2[http2,brotli,zstd]"]
```

Add `socks` only for SOCKS proxies. For a Trio backend, check the project's
`httpcore2[trio]` dependency; AnyIO application code still owns backend choice.

## Canonical factories

Own these factories once in the application. Sync clients require sync hooks;
async clients require async hooks. The required hook parameters make the
observability contract explicit without `Any` or untyped `**kwargs`.

```python
from collections.abc import Awaitable, Callable
import socket
from typing import Final

import httpx2

_LIMITS: Final = httpx2.Limits(
    max_connections=200,
    max_keepalive_connections=40,
    keepalive_expiry=30.0,
)
_TIMEOUT: Final = httpx2.Timeout(
    connect=5.0,
    read=30.0,
    write=10.0,
    pool=10.0,
)
_SOCKET_OPTIONS: Final = [(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)]


def create_async_client(
    *,
    on_request: Callable[[httpx2.Request], Awaitable[None]],
    on_response: Callable[[httpx2.Response], Awaitable[None]],
    base_url: str = "",
    headers: dict[str, str] | None = None,
    http2: bool = True,
    retries: int = 3,
    limits: httpx2.Limits = _LIMITS,
    timeout: httpx2.Timeout = _TIMEOUT,
) -> httpx2.AsyncClient:
    """Create the application's configured async HTTP client."""
    transport = httpx2.AsyncHTTPTransport(
        http2=http2,
        retries=retries,
        limits=limits,
        socket_options=_SOCKET_OPTIONS,
    )
    return httpx2.AsyncClient(
        transport=transport,
        timeout=timeout,
        base_url=base_url,
        headers=headers,
        event_hooks={"request": [on_request], "response": [on_response]},
        follow_redirects=True,
    )


def create_client(
    *,
    on_request: Callable[[httpx2.Request], None],
    on_response: Callable[[httpx2.Response], None],
    base_url: str = "",
    headers: dict[str, str] | None = None,
    http2: bool = True,
    retries: int = 3,
    limits: httpx2.Limits = _LIMITS,
    timeout: httpx2.Timeout = _TIMEOUT,
) -> httpx2.Client:
    """Create the application's configured synchronous HTTP client."""
    transport = httpx2.HTTPTransport(
        http2=http2,
        retries=retries,
        limits=limits,
        socket_options=_SOCKET_OPTIONS,
    )
    return httpx2.Client(
        transport=transport,
        timeout=timeout,
        base_url=base_url,
        headers=headers,
        event_hooks={"request": [on_request], "response": [on_response]},
        follow_redirects=True,
    )
```

Use `async with create_async_client(...)` or `with create_client(...)`.
Reuse the client for its owning lifespan rather than recreating a pool per
request. Check HTTP status with `raise_for_status()` in the response hook or
caller according to the application's error policy.

## Hooks and overrides

Record request start time with `time.perf_counter()` in request extensions.
The response hook should emit method, sanitized URL, status, elapsed time,
and negotiated HTTP version through the existing logger. Follow
[../logging.md](../logging.md); never log credentials or raw secret query
parameters. Timing to response headers is not a measurement of a complete
streaming body.

| Requirement | Explicit override |
|---|---|
| LLM stream without a read deadline | `Timeout(connect=10.0, read=None, write=10.0, pool=10.0)`; retain cancellation |
| Low-concurrency single host | `Limits(max_connections=50, max_keepalive_connections=20, keepalive_expiry=60.0)` |
| Short-lived requests | `keepalive_expiry=5.0` when justified |
| Unix socket | `AsyncHTTPTransport(uds="/path/to/socket", ...)` |
| mTLS | Configure an SSL context with `load_cert_chain` and pass it to the owning transport |
| SOCKS proxy | Install `httpx2[socks]`; configure `proxy="socks5://..."` on the owning transport |

With an explicit transport, configure transport-owned settings there rather
than assuming a client-level option overrides it. Keep TLS verification,
HTTP/1 fallback, environment handling, UTF-8 decoding, and the normal redirect
limit unless the integration requires a documented change.

Transport retries cover connection failures such as `ConnectError` /
`ConnectTimeout`; they are not an application retry policy for arbitrary
status codes or failed streamed bodies.

## Verification

Verify the constructed client and real endpoint separately:

1. Inspect installed extras and actual transport settings.
2. Check status handling, `response.http_version`, content decoding, redirect
   behavior, event fields, and the configured timeout/cancellation paths.
3. Exercise concurrent requests to test pooling; a sequential average cannot
   prove multiplexing or suitable pool capacity.
4. If evaluating performance, warm up and measure representative payloads and
   concurrency. Report results even if these defaults are slower; do not
   label an unmeasured configuration a performance proof.

## Source

- [pydantic/httpx2](https://github.com/pydantic/httpx2)
