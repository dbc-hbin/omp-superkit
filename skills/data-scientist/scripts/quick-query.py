#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = [
#     "duckdb",
#     "polars",
#     "pyarrow",
#     "typer",
#     "rich",
# ]
# ///

# ─── How to run ───
# uv run --script quick-query.py sales.csv 'SELECT count(*) FROM data'

"""Quick data query runner. SQL arg -> DuckDB; --filter (Polars SQL) -> Polars; --describe -> schema + stats."""

from __future__ import annotations

from pathlib import Path

import typer
from rich import print as rprint
from rich.table import Table
from rich.text import Text


def _run_duckdb(file_path: Path, sql: str) -> None:
    import duckdb

    # Let DuckDB resolve CTEs and aliases without rewriting the user's SQL.
    with duckdb.connect() as connection:
        source = connection.sql("SELECT * FROM '" + str(file_path).replace("'", "''") + "'")
        for alias in ("data", "df", file_path.stem):
            source.create_view(alias, replace=True)
        _print_polars(connection.sql(sql).pl())


def _run_polars_filter(file_path: Path, expr: str) -> None:
    import polars as pl

    df = _read_file(file_path)
    filtered = df.filter(pl.sql_expr(expr))
    _print_polars(filtered)


def _run_describe(file_path: Path) -> None:
    df = _read_file(file_path)

    rprint(Text.assemble(("\nSchema:", "bold"), f" {file_path.name} ({len(df)} rows × {len(df.columns)} cols)"))
    for name, dtype in zip(df.columns, df.dtypes):
        rprint(Text.assemble(f"  {name}: ", (str(dtype), "cyan")))

    rprint("\n[bold]Statistics:[/bold]")
    _print_polars(df.describe())


def _read_file(file_path: Path):  # noqa: ANN202
    import polars as pl

    suffix = file_path.suffix.lower()
    reader = {
        ".csv": pl.read_csv,
        ".parquet": pl.read_parquet,
        ".json": pl.read_json,
        ".jsonl": pl.read_ndjson,
        ".ndjson": pl.read_ndjson,
    }.get(suffix)
    if reader is None:
        rprint(Text.assemble(("Unsupported format:", "red"), f" {suffix} (Excel: export to CSV or Parquet first)"))
        raise SystemExit(1)
    # The CLI selects one existing file, not a Polars glob such as "[red]sales.csv".
    with file_path.open("rb") as source:
        return reader(source)


def _print_polars(df) -> None:  # noqa: ANN001
    table = Table(show_lines=False)
    for col_name in df.columns:
        table.add_column(Text(col_name))
    for row in df.iter_rows():
        table.add_row(*(Text(str(v)) for v in row))
    rprint(table)
    rprint(f"[dim]{df.shape[0]} rows × {df.shape[1]} cols[/dim]")


def main(
    file: Path = typer.Argument(help="Data file (csv, parquet, json, ndjson)"),
    sql: str = typer.Argument(None, help="SQL query (uses DuckDB). Use 'data' as table name."),
    filter_expr: str = typer.Option(None, "--filter", "-f", help="Polars SQL filter, e.g. 'amount > 100'"),
    describe: bool = typer.Option(False, "--describe", "-d", help="Print schema + stats"),
) -> None:
    """Query data files with DuckDB (SQL) or Polars (SQL filter expressions)."""
    if not file.exists():
        rprint(Text.assemble(("File not found:", "red"), f" {file}"))
        raise SystemExit(1)

    if describe:
        _run_describe(file)
    elif filter_expr:
        _run_polars_filter(file, filter_expr)
    elif sql:
        _run_duckdb(file, sql)
    else:
        _run_describe(file)


if __name__ == "__main__":
    typer.run(main)
