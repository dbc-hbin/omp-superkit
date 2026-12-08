# AnyIO: Concurrency, Cancellation, and Backends

Use `anyio` rather than direct `asyncio` imports. Let applications choose the
backend; libraries should use backend-neutral APIs. Check the installed AnyIO
version before using newer task-handle APIs.

## Task groups

A task group owns its children and waits for them before exiting. A failure
cancels sibling tasks; propagate the resulting exception group rather than
silently losing child failures.

| Operation | Contract |
|---|---|
| `tg.start_soon(func, *args)` | Pass a coroutine function and arguments, not a coroutine object |
| `await tg.start(func, *args)` | Wait for initialization; the child must call `task_status.started()` |
| `tg.create_task(coro)` | Where supported, pass a coroutine object and use its task handle for the result |
| `tg.cancel_scope.cancel()` | Cancel the group and allow its children to finish cleanup |

AnyIO 4.14 added task handles to `start_soon` as well. Do not assume it always
returns `None`, or assume a handle API exists in an older project. Check
`TaskFailed` / `TaskCancelled` and result handling against that version.

Start all independent work before awaiting individual results. Readiness
(`start`) and completion are different events; do not use arbitrary sleeps
to wait for a server or worker to initialize.

## Cancellation and timeouts

AnyIO uses level cancellation: while a scope is cancelled, subsequent yield
points can raise cancellation again. Catch cancellation portably with
`anyio.get_cancelled_exc_class()` and always re-raise it after cleanup.

- `with anyio.fail_after(seconds)`: timeout raises `TimeoutError`.
- `with anyio.move_on_after(seconds) as scope`: exits on timeout; inspect
  `scope.cancelled_caught` when timeout changes the result.
- Both are synchronous context managers.
- An enclosing scope may impose an earlier deadline.
- Keep a timeout around the entire work it owns, including waiting for child
  tasks. A timeout around only `start_soon` calls does not bound child runtime.
- Shield cleanup from outer cancellation with a bounded scope such as
  `with anyio.move_on_after(10, shield=True): await resource.aclose()`.
  Re-raise the original cancellation/failure afterward.
- Shielding protects the block, not unrelated tasks launched in another
  scope. Do not use it to detach work from its owner.

A bounded task batch:

```python
import anyio

async def worker(item: int) -> None:
    await anyio.sleep(item * 0.1)

async def main() -> None:
    """Run a bounded batch."""
    with anyio.fail_after(5):
        async with anyio.create_task_group() as tg:
            for item in range(3):
                tg.start_soon(worker, item)

anyio.run(main)
```

## Primitive selection

| Need | AnyIO API / pitfall |
|---|---|
| Sleep | `anyio.sleep` |
| Event | `anyio.Event`; create a new event instead of clearing/reusing it |
| Lock / semaphore / condition | `anyio.Lock`, `Semaphore`, `Condition`; scope acquisition with `async with` |
| Concurrency limit | `anyio.CapacityLimiter`; match the protected resource's budget |
| Queue | `anyio.create_memory_object_stream[T]` with `max_buffer_size=N` |
| Blocking operation | `anyio.to_thread.run_sync(func, *args, limiter=...)` |
| Async call from an AnyIO worker thread | `anyio.from_thread.run(func, *args)` |
| Sync call on the event-loop thread from a worker | `anyio.from_thread.run_sync(func, *args)` |
| Signals | `anyio.open_signal_receiver` |
| Network protocol | AnyIO streams/sockets rather than direct loop/Future manipulation |

Do not block the event loop with synchronous I/O. Check cancellation behavior
before choosing `abandon_on_cancel=True`: the thread's work may continue.

## Memory object streams

Creation returns send and receive ends. Use typed streams, close both ends
with their owners, and consume the receive end with `async for`.

- `max_buffer_size=0` is a rendezvous: sending waits for a receiver.
- Use a finite buffer when backpressure is required.
- Each producer/consumer can own a clone. Iteration does not end until all
  send clones close; leaked clones can keep the consumer waiting.
- Use `close()` or context managers; do not implement a second sentinel
  protocol when stream closure already expresses completion.

## Backend compatibility and verification

`anyio.run(main)` selects the default asyncio backend. Applications may
explicitly choose `backend="trio"` or `backend="asyncio"` with appropriate
options. An asyncio-only dependency requires the asyncio backend; AnyIO does
not make that dependency work under Trio.

Keep such integration behind a small adapter and document the backend
requirement. Do not copy direct-event-loop examples into backend-neutral
code. For pytest, use `@pytest.mark.anyio` and select compatible backends.

Verify child failure propagation, cancellation, deadline expiry, resource
cleanup, and stream closure. Use
[httpx2-optimization.md](httpx2-optimization.md) for network factories.

## Sources

- [AnyIO documentation](https://anyio.readthedocs.io/en/stable/)
- [Tasks and versioned task handles](https://anyio.readthedocs.io/en/stable/tasks.html)
- [Cancellation and timeouts](https://anyio.readthedocs.io/en/stable/cancellation.html)
- [Streams](https://anyio.readthedocs.io/en/stable/streams.html)
- [Synchronization](https://anyio.readthedocs.io/en/stable/synchronization.html)
- [Threads](https://anyio.readthedocs.io/en/stable/threads.html)
- [Backends](https://anyio.readthedocs.io/en/stable/basics.html)
- [Design rationale](https://anyio.readthedocs.io/en/stable/why.html)
