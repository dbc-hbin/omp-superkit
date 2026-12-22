# Bootstrap — Runtime, Package Manager, Tooling

Use this reference for a new project. Preserve an existing repository's
runtime, package manager, lockfile, framework, and test infrastructure.

## Choose the runtime

| Target | Default |
|---|---|
| Script / CLI | Bun; `bun run script.ts` |
| New backend | Bun + Hono |
| Node-only dependency or deployment | Node + Hono; pnpm |
| Edge platform | Match the platform's supported runtime |
| Frontend | Vite; Bun as package manager |
| Published library | tsdown or unbuild; Node 20+ target; pnpm for monorepo workspaces |

Use Bun unless compatibility requires Node. Avoid adding ts-node/tsx.
Retain npm/yarn when required by the existing workspace; do not migrate its
lockfile while doing an unrelated task.

## Library defaults

Use these for a new choice, not to replace an existing stack. Keep heavy
analytics outside the TypeScript application.

| Need | Default |
|---|---|
| API and docs | Hono, `hono-openapi`, Scalar or Swagger UI; not Express |
| Validation and environment | Zod 4 (Standard Schema); validate `process.env` at startup |
| ORM | Drizzle; keep Prisma or TypeORM only where established |
| HTTP | `ky`, or direct `undici` for high throughput or pooling; follow the [client policy](README.md#hard-rules) |
| Structured JSON logs | `pino` |
| CLI / TUI | `@clack/prompts` and `commander`; Ink for a full TUI |
| LLM / agent | Vercel AI SDK |

## Backend

The scaffold creates a minimal Hono service with Zod 3, Bun scripts, a strict
source-only TypeScript config, and the local OXC plugin:

```bash
bun run "$SKILL_DIR/scripts/typescript/new-project.ts" my-api
cd my-api
bun install
```

Pass `--path ./projects` to create the project under another directory.
For an OpenAPI service, apply the package and route setup in
[backend-hono.md](backend-hono.md) inside the generated project. Its example
uses Zod 4 and adds the spec handler, Scalar, and Swagger UI.

## Strict tooling and commands

[tsconfig-strict.md](tsconfig-strict.md) owns the compiler configuration.
For manual setup, start with `bunx tsc --init` and apply that strict config.
[oxc-lint.md](oxc-lint.md) owns `.oxlintrc.json`, `.oxfmtrc.json`,
the `no-em-dash-copy` / `require-suppression-reason` plugin, and its license.
Copy the complete setup, not a reduced configuration from an app example.

For a Bun app with tests under `tests/`, merge these fields into the generated
`tsconfig.json`. Keep its other compiler options. The project root covers
both source and tests, and Bun handles builds.

```json
{
  "compilerOptions": {
    "rootDir": ".",
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noEmit": true
  },
  "include": ["src", "tests"]
}
```

| Script | Command |
|---|---|
| dev | `bun run --hot src/index.ts` |
| start | `bun run src/index.ts` |
| build (add to `scripts` when a bundle is needed) | `bun build src/index.ts --target bun --outdir dist` |
| typecheck | `tsc --noEmit` |
| lint | `oxlint --type-aware --deny-warnings` |
| fmt | `oxfmt` |
| fmt:check | `oxfmt --check` |
| test | `bun test` |

Type-aware lint needs its installed companion and a supported target. On an
unsupported target use syntax lint plus the compiler; report what actually ran.
Retain ESLint, Prettier, or Biome only where already established.

## Frontend and tests

```bash
bun create vite my-app -- --template react-ts
cd my-app
bun install
bun run dev
```

Use `bun test` for a Bun project without Vite-specific resolution needs.
Use Vitest for a Vite frontend or existing DOM, browser, snapshot, or advanced
test infrastructure. Do not introduce Jest in a new project.

Choose an existing application framework when it supplies required wiring:
Next.js for an internal full-stack tool; Astro/VitePress for documentation;
Vite + React + TanStack Query/Router for a data-heavy SPA; a dedicated realtime
library for complex sockets or WebRTC.
