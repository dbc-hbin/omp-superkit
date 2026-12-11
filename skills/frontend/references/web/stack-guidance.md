# Use the project's web stack

Read only the sections for the affected workspace package. Check its `package.json`, lockfile, build configuration, and existing components. A different package in the same monorepo does not establish this package's stack. Do not install or upgrade a framework to apply a visual reference.

## Tailwind CSS

Verify the installed Tailwind major before changing utilities, tokens, or build configuration. Preserve the project's plugin and browser support unless the task calls for a migration.

| Installed major | Follow |
|---|---|
| 3 | Follow the [Tailwind v3 docs](https://v3.tailwindcss.com/docs/configuration). Keep the project's `tailwind.config.*`, `content` paths, and CSS `@tailwind` directives. If the project uses PostCSS, `tailwindcss` is the v3 plugin. |
| 4 | Follow the [Tailwind v4 docs](https://tailwindcss.com/docs/installation). Use the project's integration: `@tailwindcss/vite` for Vite or `@tailwindcss/postcss` for PostCSS. Keep the CSS entry point's `@import "tailwindcss"` and define theme tokens in CSS with `@theme` where appropriate. Use `@theme inline` when a utility token refers to another CSS variable, as in shadcn themes. Do not treat the v3 JavaScript config or PostCSS plugin as v4 defaults. |

Use the [upgrade guide](https://tailwindcss.com/docs/upgrade-guide) for an authorized migration. Check its browser requirements before changing the major. Use complete class names in the source, or configure the project's source detection for the affected files. Build the real page and inspect computed styles for a changed utility or token. Classes in a template do not prove the compiler emitted them.

## shadcn/ui

If the target package uses `components.json`, open the [official shadcn skill](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) as a reference. Check its aliases, component base, registries, and local component source. Reuse installed primitives and semantic theme tokens. For an authorized add or update, follow the project's CLI version and inspect the proposed diff before overwriting locally edited component source. Verify semantics and focus on the real component, not the registry example. Do not run setup, install the upstream skill, or change registries merely to consult the reference.

## Astro Starlight

Confirm `@astrojs/starlight` in the target package or `starlight()` in its Astro configuration. Use the [official CSS and Tailwind guide](https://starlight.astro.build/guides/css-and-tailwind/) for themes and styles, and the [component override guide](https://starlight.astro.build/guides/overriding-components/) for custom layout. Use `customCss` and the documented Starlight theme variables before replacing a component. When Tailwind is already part of the site, match its installed major and the Starlight version. The current v4 guide uses the Tailwind Vite plugin and Starlight's complementary Tailwind CSS; do not transplant this setup into a v3 site. Build the docs and check the affected pages, navigation, search, and theme states that the change can touch.
