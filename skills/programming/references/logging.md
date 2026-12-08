# Logging — Cross-Language Methodology

A log line needs an ongoing consumer: an operator reconstructing an incident
or a developer reproducing a bug. Do not add speculative narration.

## Discover the existing contract

Before adding logs, inspect initialization, wrappers, nearby call sites, and
project guidance. Follow the existing library, levels, argument order,
reserved fields, error serialization, stage routing, and redaction.

- Never add a second logging framework or bypass the designated logger.
- Keep CLI output distinct from diagnostic logging.
- Respect a library/script with no logging. Add infrastructure only when the
  task authorizes observability work; otherwise report the opportunity.
- Record newly discovered project-specific serialization rules in the
  project's guidance when that documentation is in scope.

## Greenfield setup

Use one initialization module and the stack's standard structured logger.
Callers use the same API in every stage; initialization selects the sink and
format. Development uses human-readable output at `debug`; production uses
JSON to stdout at `info`, with a `LOG_LEVEL`-style override.

Pass a real exception through the production formatter and assert its type,
message, and stack survive. Test the actual reserved-key/argument convention;
an empty serialized error object is not an acceptable result.

## Levels

| Level | Consumer and use |
|---|---|
| `error` | Immediate alert: a user-visible service operation failed and cannot recover |
| `warn` | Batch triage: abnormal but recovered path, retry, fallback, or degradation |
| `info` | Incident timeline: meaningful session/job/connection state transitions |
| `debug` | Local reproduction detail; excluded by the production threshold |

Routine client mistakes are not service failures: 4xx is `warn` at most,
or `info` for ordinary misses. Genuine failures belong at `warn` / `error`,
not `info`. Choose the level by the consumer's action.

## Placement and ownership

Log boundaries, state transitions, decisions, and the one layer that finally
handles an error. Pure functions and helpers stay silent; their caller has
the context to describe an outcome.

- One event, one line. Layers that only propagate must not log and rethrow.
- Converting failure to HTTP/SSE output, a tool-error result, or a nonzero
  exit code still needs one operational log at the handling layer.
- If conversion layers nest, use the project's handled/logged marker so
  outer catch-all handlers do not duplicate the incident.
- Expected validation feedback returned to the caller is response content,
  not an anomaly. Log genuine I/O/subprocess failures and security rejections.
- Put mechanical request/response logging in middleware. Exclude health
  probes and metrics through a central exclusion set.

## Event fields and safety

Use a stable message with structured fields, correlation/request IDs, and
relevant entity IDs. Name semantic events such as `payment.fallback`,
not positional steps. Do not interpolate changing data into the message.

Never log credentials, tokens, cookies, or PII; sanitize URLs and query
parameters. LLM messages, model responses, and tool payloads belong in the
tracing product. Logs carry correlation metadata (hash/length and only an
appropriate short excerpt), not conversation dumps.

Logging failures must not break the operation. If serialization or the
logging wrapper can fail, handle that failure through a safe warning path;
do not use an empty catch or recursively call the same failing logger.

## Debugging bridge

If diagnosis took extra rounds because a decision or state was invisible,
retain a properly leveled log at that decision through the existing logger.
Remove temporary prints/debug calls that only served the investigation.
The criterion is an ongoing consumer, not whether a line was useful once.
