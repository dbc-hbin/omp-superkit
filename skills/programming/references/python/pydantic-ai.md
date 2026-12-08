# PydanticAI Integration

Use this reference for typed agent outputs, dependencies, tools, and execution.
Check the project's installed version before copying an API signature.

## Construction and output

- Set `output_type` to the required Pydantic model or other supported output
  type; read a completed run's `result.output`. Avoid the old
  `result_type` / `result.data` spellings.
- Pass a dependency **type** as `deps_type` and a dependency **instance** as
  `deps` for each run. Keep reusable clients in that instance.
- Supply instructions/system prompts deliberately. Constructor options such as
  retries, output retries, end strategy, deferred model checking, and
  instrumentation must match the installed version.
- Use a configured `provider:model-name` string or model object. Models may
  also be selected per run; do not copy a historical model ID as a default.

## Tools and dependencies

Use `@agent.tool` when the function needs `RunContext[Deps]`; use
`@agent.tool_plain` otherwise. The context exposes dependencies, model, usage,
messages, and retry state. Keep tool inputs and returns typed.

Dependency containers should follow [README.md](README.md)'s immutability
rules. For network tools, create and close the shared client through
[httpx2-optimization.md](httpx2-optimization.md); do not embed a bare HTTP client
or credential literal in the tool.

## Execution

| Call | Use |
|---|---|
| `await agent.run(prompt, deps=deps)` | Async caller; inspect completed `result.output` |
| `agent.run_sync(prompt, deps=deps)` | Synchronous entry point only |
| `async with agent.run_stream(prompt, deps=deps) as response:` | Streaming; consume the stream using the installed API |

Never call `run_sync()` inside an active event loop. Use `anyio.run(main)`
for the script entry point. Do not assume a streaming response has the same
final-output accessor or completion timing as a completed run.

## Errors and observation

- Raise `ModelRetry` from a tool or validator to request a bounded retry with
  actionable feedback. Configure tool/output retry budgets explicitly when
  defaults are unsuitable.
- Handle `UnexpectedModelBehavior` at the owning boundary; preserve its cause.
- Use `capture_run_messages()` when investigating an agent run.
- If Logfire is already configured, use `logfire.instrument_pydantic_ai()`
  or the installed version's agent instrumentation option. Check optional
  dependencies before enabling it.

Verify dependency injection, tool failure/retry exhaustion, structured output,
and streaming completion through the application's consumer. Follow existing
test doubles and provider fixtures; do not require a paid model call merely
to test wiring.

## Sources

- [PydanticAI documentation](https://ai.pydantic.dev)
- [Imported source snapshot](https://github.com/pydantic/pydantic-ai/blob/cad956910079737ea0886b50cef15777208f92e6)
