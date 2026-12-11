# Adopt Liquid Glass in an Apple app

Use this guide with the [Apple native application and verification reference](apple-native.md). It applies to native SwiftUI, UIKit, and AppKit surfaces. If the target is a browser or webview, follow the [web guide](../web/liquid-glass.md) instead.

## Start with system components

1. Check the target SDK, deployment target, and actual framework. Build with the project-approved SDK and run on a supported OS before changing appearance code. Standard toolbars, tab bars, sidebars, sheets, and popovers can already adopt the platform's appearance. Inspect existing appearance overrides and backgrounds before adding a material.
2. Use Liquid Glass sparingly for navigation and controls above content. Keep reading and editing surfaces on standard materials. Prefer the regular variant; use clear only over rich media when foreground controls remain legible.
3. Add a custom effect only where a standard control or container cannot express the design. Use the API for the actual toolkit:

   | Toolkit | Native path |
   |---|---|
   | SwiftUI | Use system button styles where they fit. For a custom view, apply `glassEffect` after its layout and appearance modifiers. Group related glass views in `GlassEffectContainer` when they need to merge or animate together. Use stable `glassEffectID` values when morphing effects across states. |
   | UIKit | Prefer system bars and controls. For a custom surface on supported versions, use `UIGlassEffect` in a `UIVisualEffectView`. Use the view's `contentView` for its controls. |
   | AppKit | Prefer system toolbars and split views. For custom glass, use `NSGlassEffectView` on supported macOS versions. |

   Confirm API availability against the installed SDK. Where the deployment target includes older OS versions, use availability checks and the existing system control or material as the fallback. Do not raise the deployment target or add a shader to imitate an unavailable system effect.

## Verify in the app

Exercise the actual navigation or action on a supported OS and the fallback on an older supported OS. With representative scrolling content, check legibility, focus, input, and presentation transitions. Exercise the platform's Reduce Transparency, Increase Contrast, and Reduce Motion settings as applicable. Let standard controls adapt automatically; when custom effects or animations obscure labels or feedback, provide a readable static alternative. Record untested OS versions or settings as unverified.

Sources: [Apple HIG: Liquid Glass](https://developer.apple.com/design/human-interface-guidelines/materials#Liquid-Glass), [Apple's adoption guide](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), and [SwiftUI custom view examples](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views).
