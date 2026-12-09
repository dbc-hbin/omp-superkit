# Source and coverage

This browser workflow was written for native OMP and checked against the pinned
native OMP contracts below. The live `help://eval/browser` contract remains
authoritative. It ports instructions, not the OmOWright or BrowserSkill runtime.
No library, browser binary, extension payload or loader is bundled.

OMP has no equivalent guarantee for BrowserSkill's one-use cooperation context,
prompted borrow and human banner, OmOWright's merged cross-frame refs and step
trace package, CloakBrowser's pinned fingerprints or built-in OCR/CAPTCHA
helpers. These are not represented by fake aliases. The native references
preserve their underlying state/consent/evidence goals using supported
operations and identify real capability gaps.

OmOWright and Tencent BrowserSkill are credited under MIT for the systems they
drive. This port carries no copy of either implementation and does not claim its
APIs are present. Use the original repositories for their own software and
licensing, not as callable OMP interfaces.

Static URLs still use `read`; a browser-for-every-source rule, worker quotas and
legacy team/load-skills APIs are not copied. Browser instructions do not
implicitly activate SUPER. Original snapshot/import CLI commands are not invented
where the local report tools do not expose them; observed HTML and provenance are
saved through native file tools instead.

## Native contract refreshes

The duplicate shipped command manual was retired against the live **OMP 19.4.3**
`help://eval/browser` contract. This was a documentation cut, not a runtime or authorization change.

The earlier **OMP v19.1.0** refresh used
[`a7135b8f31826c878734388b648f52bed8da436e`](https://github.com/can1357/oh-my-pi/tree/a7135b8f31826c878734388b648f52bed8da436e).

- [Native relay setup and limitations](https://github.com/can1357/oh-my-pi/blob/a7135b8f31826c878734388b648f52bed8da436e/packages/browser-relay/README.md):
  Chrome-hosted relay, authorized profile installation/restart or manual loading, and
  extension-frame effects in driven tabs. Installer flags follow the shipped CLI help.
- [Browser helper contract](https://github.com/can1357/oh-my-pi/blob/a7135b8f31826c878734388b648f52bed8da436e/packages/coding-agent/src/prompts/tools/browser.md)
  and [field implementation](https://github.com/can1357/oh-my-pi/blob/a7135b8f31826c878734388b648f52bed8da436e/packages/coding-agent/src/tools/browser/interactions.ts):
  HTML select choices and version-scoped Chromium fill events.
- At the same pin, `packages/coding-agent/src/prompts/tools/browser-hidden-frames.md` and
  `browser-native-window.md` supply the reports for hidden extension frames and native dialogs.
  Neither report changes consent, borrowed-page navigation or child ownership rules.

The **2026-11-13** refresh used **OMP v18.20.0**, commit
[`c308970263ae13744ea15ab67302e3dac840e266`](https://github.com/can1357/oh-my-pi/tree/c308970263ae13744ea15ab67302e3dac840e266).

- [Native browser helper/selection contract](https://github.com/can1357/oh-my-pi/blob/c308970263ae13744ea15ab67302e3dac840e266/packages/coding-agent/src/prompts/tools/browser.md):
  `console`/`errors` envelopes, cursor-based evidence, longer Eval-cell timeout inheritance for
  direct helpers and runs without an explicit timeout, owned WebKit (ABKit), default selection and
  backend capability limits. WebKit/default-selection documentation corrects an omission of
  behavior already available in 18.19; it is not represented as a new 18.20 feature.
- [Bounded diagnostic capture](https://github.com/can1357/oh-my-pi/blob/c308970263ae13744ea15ab67302e3dac840e266/packages/coding-agent/src/tools/browser/console-capture.ts):
  `entries`, `nextSeq`, cumulative overflow `dropped`, sequence filtering and shared-buffer clear
  behavior used by the evidence recipe.

The refresh updates this skill's references and `visual-qa/references/browser-setup.md` without
copying the complete native helper reference, shipping a wrapper or changing installed OMP. The
live 18.19 contract inspected during the refresh lacks the two new 18.20 diagnostic/timeout notes;
this port does not claim those behaviors on that host. Installation, relay enabling, real-session
authorization, ownership and denial-final rules remain unchanged. No browser was opened and no
runtime or extension was installed/enabled as part of this documentation refresh.

Historical implementation sources from the initial 18.18.6 check (version-specific observations
remain labeled in the references; these links do not assert the current live implementation):

- [Host/prelude facade](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser.ts)
- [Worker methods and Puppeteer run contract](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser/tab-worker.ts)
- [Network route/request/HAR types](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser/network.ts)
- [Emulation options](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser/emulation.ts)
- [Tracing options](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser/tracing.ts)
- [Dialog policy](https://github.com/can1357/oh-my-pi/blob/v18.18.6/packages/coding-agent/src/tools/browser/dialogs.ts)

[Source evidence](references/source-evidence.md) keeps the source validation, archive provenance
and platform/media boundaries. No reader engine, platform scraper, credential helper or external
reader is bundled.
