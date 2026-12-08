# Hono Backend Stack

Use Bun + Hono, Zod v4, `hono-openapi`, Scalar, and Swagger UI for the default
backend stack. Follow the project's lockfile; the source links below document
the imported API snapshot rather than a moving "latest" version guarantee.

## Install and run

```bash
mkdir my-api
cd my-api
bun init -y
bun add hono hono-openapi @scalar/hono-api-reference @hono/swagger-ui zod
bun add -d typescript @types/bun
bun run --hot app.ts
```

Use [bootstrap.md](bootstrap.md) for lint, strict TypeScript, and CI setup.

## Minimal integration

```typescript
import { Hono } from "hono"
import { describeRoute, openAPIRouteHandler, resolver, validator } from "hono-openapi"
import { Scalar } from "@scalar/hono-api-reference"
import { swaggerUI } from "@hono/swagger-ui"
import { z } from "zod"

const app = new Hono()
const QuerySchema = z.object({ name: z.string().optional() })
const ResponseSchema = z.object({ message: z.string() })

app.get(
  "/hello",
  describeRoute({
    summary: "Say hello",
    responses: {
      200: {
        description: "Greeting",
        content: {
          "application/json": { schema: resolver(ResponseSchema) },
        },
      },
    },
  }),
  validator("query", QuerySchema),
  (c) => c.json({ message: `Hello ${c.req.valid("query").name ?? "Hono"}!` }),
)

app.get(
  "/openapi.json",
  openAPIRouteHandler(app, {
    documentation: { info: { title: "API", version: "1.0.0" } },
  }),
)
app.get("/scalar", Scalar({ url: "/openapi.json" }))
app.get("/swagger", swaggerUI({ url: "/openapi.json" }))

export default app
```

The Bun entry point is a framework exception to the named-export rule.
For a custom port use `export default { port: 3000, fetch: app.fetch }`.
Production start is `bun run app.ts`; type-check with `tsc --noEmit`.

## API boundaries and pitfalls

| Concern | Required contract |
|---|---|
| Imports | Import from `hono-openapi` root; no `hono-openapi/zod` or `/valibot` subpath |
| Spec handler | Use `openAPIRouteHandler`, not the obsolete `openAPISpecs` name |
| Validation | `validator("query" / "json" / "param" / "form", schema)`; read `c.req.valid(target)` |
| Request schema | Validation middleware supplies the request schema; avoid a divergent manual copy |
| Responses | Describe status/content and use `resolver(schema)` for response schemas |
| Other exports | `describeResponse` attaches response metadata; `generateSpecs` supports programmatic generation |
| Package choice | Keep middleware-based `hono-openapi`; do not substitute `@hono/zod-openapi` / `OpenAPIHono` |
| Peers | Verify `@hono/standard-validator`, `@standard-community/standard-json`, `@standard-community/standard-openapi`, and `openapi-types` are installed as required |
| Scalar | Import `Scalar`, not deprecated `apiReference`; configure `url` or embedded `content` |
| Swagger UI | Serve the document through `url` / `urls`; use Scalar for the embedded-content recipe |
| Document version | The imported source emits OpenAPI 3.1.0; verify generated output for the installed package and downstream consumer |

Scalar accepts static configuration or a request-aware resolver. Check its
installed configuration types for theme, page title, CDN, proxy, authentication,
and source options rather than copying a large, stale option catalog.

Zod v4 integrates through Standard Schema. For an existing Zod v3 project,
check the `zod-openapi@4` compatibility layer before converting schemas;
do not upgrade the project's validator as an incidental setup step.

## Verification

Run the real app and check a valid and invalid request, the raw OpenAPI JSON,
and both documentation UIs. Verify request/response schemas, status codes,
and spec version. A rendered UI alone does not prove its spec or API works.
Check custom port, runtime deployment adapter, and any schema conversion
(such as dates) against the actual consumer.

## Sources

- [hono-openapi exports](https://github.com/rhinobase/hono-openapi/blob/10f45a66ede3764b5e6065805fb60fd5df090466/src/index.ts)
- [Middleware and schema conversion](https://github.com/rhinobase/hono-openapi/blob/10f45a66ede3764b5e6065805fb60fd5df090466/src/middlewares.ts)
- [Spec generation](https://github.com/rhinobase/hono-openapi/blob/10f45a66ede3764b5e6065805fb60fd5df090466/src/handler.ts)
- [Peer dependencies](https://github.com/rhinobase/hono-openapi/blob/10f45a66ede3764b5e6065805fb60fd5df090466/package.json)
- [Scalar Hono adapter](https://github.com/scalar/scalar/blob/8bcf8bf52a0da667d44eeec08648e3b1da044f97/integrations/hono/src/scalar.ts)
- [Scalar configuration types](https://github.com/scalar/scalar/blob/8bcf8bf52a0da667d44eeec08648e3b1da044f97/packages/types/src/api-reference/api-reference-configuration.ts)
- [Swagger UI adapter](https://github.com/honojs/middleware/blob/eb443a2fbda674bbe12d3f30e96854bb0cad6232/packages/swagger-ui/src/index.ts)
- [Hono on Bun](https://hono.dev/docs/getting-started/bun)
- [Zod compatibility](https://honohub.dev/docs/openapi/zod)
