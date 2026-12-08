# Textual TUI

Use Textual for a full-screen interface with navigation, state, and input.
Use Typer + Rich for a one-off CLI, progress indicator, or table.

## Install and run

```bash
uv add textual
uv add --dev textual-dev
uv run python counter.py
uv run textual run --dev counter.py
```

## UI contracts

- Subclass `App[Result]`; return widgets from `compose() -> ComposeResult`.
  Keep state in its owning app/widget instead of duplicating it in labels.
- Use `reactive()` for state-driven rendering; use `watch_<attr>` or
  `validate_<attr>` when needed. `recompose=True` reruns composition.
- Bind keys with `BINDINGS` and `action_*` methods. Use priority bindings
  deliberately so child widgets retain their expected keyboard behavior.
- Put styles in `CSS` or `CSS_PATH = "app.tcss"`; verify focused, active,
  disabled, and narrow-terminal states in the actual interface.

## Async work — workers

Never block the UI event loop. Use Textual workers (`@work` / `run_worker`)
for background work, choosing async or thread workers for the operation.

`exclusive=True` cancels superseded workers. Workers participate in the
app's lifecycle and are cancelled on exit; make cleanup cancellation-safe.
Textual's internal asyncio use does not authorize direct `asyncio` imports
in application code. Network work follows
[httpx2-optimization.md](httpx2-optimization.md).

## Testing

Exercise the UI through `app.run_test()` and its pilot:

```python
async with app.run_test() as pilot:
    await pilot.click("#inc")
    await pilot.press("q")
```

Use `pilot.pause()` when a frame must settle; assert the resulting state
and rendered behavior, not merely that the pilot calls returned. Mark async
pytest tests with `@pytest.mark.anyio` and choose the backend required by
Textual. Also inspect the real terminal for layout, focus, scrolling, and exit
behavior that an isolated state assertion does not cover.

## Sources

- [Textual documentation](https://textual.textualize.io)
- [Tutorial](https://textual.textualize.io/tutorial/)
- [API reference](https://textual.textualize.io/api/)
