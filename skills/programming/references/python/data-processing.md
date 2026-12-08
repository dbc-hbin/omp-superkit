# Data Processing — Polars + DuckDB

Use Polars + NumPy and DuckDB for new data work rather than introducing pandas.
Respect an existing project's contracts. For a substantial analysis, load the
`data-scientist` skill for execution, measurement, and memory strategy.

## Tool selection

| Work | Starting point |
|---|---|
| Query CSV / Parquet / JSON or a DuckDB database | DuckDB |
| Filtering, sorting, windows, reshaping, strings | Polars expressions |
| Multi-table joins and analytical SQL | DuckDB |
| Larger-than-memory work | Polars streaming or DuckDB out-of-core execution |
| Mixed pipeline | Exchange through Arrow where supported; measure conversion/materialization |

These are starting points, not universal per-operation speed rankings.
Verify the actual data size, schema, memory use, and execution plan.

## Execution contracts

- Prefer Polars `scan_*` for lazy file reads; compose the plan before
  `collect()`. Use `lazy()` for an existing in-memory frame.
- Select the installed version's streaming API when memory is constrained.
  A lazy plan alone does not prove every operation streams.
- DuckDB can query files directly; it still uses memory for execution and
  results. Avoid describing a direct query as "zero memory load."
- Use DuckDB `.pl()` for Polars output; `.df()` produces pandas.
- Register a Polars frame with `duckdb.register(name, frame)` when SQL should
  consume it. Confirm whether a conversion is zero-copy for the actual types.
- Supply schema overrides and explicit casts when input inference is
  ambiguous. Keep precision, nullability, timezones, and column names intact.
- Prefer native Polars expressions over Python `map_elements` callbacks.

## Verification

Check source row counts, join cardinality, null handling, schema, aggregation
invariants, and output samples. Measure the real workload before selecting a
tool on performance grounds; do not copy unqualified benchmark multipliers.

## Sources

- [Polars](https://docs.pola.rs)
- [DuckDB Python](https://duckdb.org/docs/api/python/overview)
- This skill set's `data-scientist` skill for deeper workflows
