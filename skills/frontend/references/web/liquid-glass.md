# Apple-style Liquid Glass on the web

Use this guide for Apple-style controls in a browser or webview. This is a web approximation, not Apple's system material. For a native SwiftUI, UIKit, or AppKit surface, use the [Apple native guide](../native/apple-liquid-glass.md).

## Choose the material

1. Use glass on a small number of controls above content, such as navigation, a grouped toolbar, or a floating action. Keep text-heavy content on a stable surface. A moving backdrop must not determine whether a label is readable.
2. Start with a working surface: semantic controls, a theme-aware fill, a quiet border, and a visible focus indicator. Use an opaque token when transparency or backdrop effects are unavailable. Blur and a rim highlight can add depth, but blur alone is not refraction.
3. Add refraction only when it is part of the requested look. Choose the implementation from the backdrop the component actually has:

   | Backdrop | Technique |
   |---|---|
   | A known image or static texture you control | Align a copy of the image to the backdrop. Clip it to the control and use an SVG displacement map through CSS `filter` to bend the copy at the rim. Keep controls and text above the effect. Check alignment as the image and control resize or scroll. |
   | Arbitrary live page content | A Chromium implementation can use an SVG URL in `backdrop-filter`. Do not rely on it in Safari or Firefox. Keep the filled or frosted surface in those browsers, and wherever the enhanced path fails. A positive `@supports` result does not prove the filter rendered. |
   | Video or canvas you control | Prefer the baseline unless refraction over moving media is essential. A texture-based WebGL renderer can sample the media; use it only when the project can support the cost and retain the static fallback. |

Prefer the project's existing styling and motion tools. Do not inject a CDN script or install a new engine merely to match an effect. See [Apple's material guidance](https://developer.apple.com/design/human-interface-guidelines/materials#Liquid-Glass) for where to use the material, and [gentpan's web examples](https://github.com/gentpan/liquidglass) and [Aave's implementation notes](https://aave.com/design/building-glass-for-the-web) for refraction techniques and engine limits.

## Verify the rendered control

- Use the normal [web scan](../perfection/detect.md) and Visual QA. Inspect light, dark, and detailed backdrops in each applicable theme. Check label and icon contrast, keyboard focus, and pointer and touch behavior against the rendered background.
- If you claim browser support, inspect Chromium, Safari or WebKit, and Firefox or Gecko at the target widths. Put a high-contrast line or image detail behind the glass: a refractive rim should visibly bend it while the center stays readable. Report when a browser displays the fallback instead.
- Test the fallback with the enhancement off. Keep controls legible and usable with reduced motion, forced colors, and reduced transparency where the preference is available. Do not animate decorative geometry under reduced motion. Use a solid fill when transparency needs to be reduced.
