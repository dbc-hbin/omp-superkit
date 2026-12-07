import { parseArgs, type ParseArgsOptionsConfig } from "node:util";

export function scaffoldArgs<T extends ParseArgsOptionsConfig>(usage: string, kind: "project" | "script", options: T) {
  function usageError(problem: string): never {
    console.error(`Error: ${problem}\n\n${usage}`);
    process.exit(2);
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: Bun.argv.slice(2),
      options: { ...options, help: { type: "boolean", short: "h" } as const },
      allowPositionals: true,
      strict: true,
    });
  } catch (error) {
    if (error instanceof TypeError) return usageError(error.message);
    throw error;
  }
  if ("help" in parsed.values) {
    console.log(usage);
    process.exit(0);
  }
  const [name, ...extra] = parsed.positionals;
  if (name === undefined || extra.length > 0) return usageError(`expected exactly one ${kind} name`);
  return { name, values: parsed.values };
}

export class ScaffoldError extends Error {
  override readonly name = "ScaffoldError";
}

export function runProject(create: () => void, errorPrefix = "Error: "): never {
  try {
    create();
  } catch (error) {
    if (!(error instanceof ScaffoldError)) throw error;
    console.error(`${errorPrefix}${error.message}`);
    process.exit(1);
  }
  process.exit(0);
}
