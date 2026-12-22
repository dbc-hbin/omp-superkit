# Coverage - capture every page, not a sample

A surface is rarely one screen, and a change is rarely one surface. Enumerate the COMPLETE set first: every page, slide, route, tab, modal state and scroll position of the changed UI, PLUS every route, app or sibling surface that shares the changed layout or component - a fix proven on one consumer and not on its siblings has not been proven. A 40-slide deck means 40 captures, not 5. Never sample a few representative screens and generalize: the defect you miss is always on the page you did not open.

The verdict is per page. One failing page fails the whole surface, so "most pages look fine" is not a PASS. Record the enumerated list (page count and identifiers) so the reviewer in Step 3 can confirm nothing was skipped.

Record the applicable matrix explicitly: page/state, viewport or terminal size, theme, scroll position and required motion/interaction states, with the criterion that requires each row. Give this same matrix to every oracle. Out-of-scope rows are not missing evidence; unavailable required rows remain blocked, never silently omitted or passed. A regression baseline alone does not expand this matrix.

### Evidence must be fresh

Bind captures and QA results to the rendered inputs they prove. An edit invalidates affected evidence; recapture those pages/states before review. Reuse unchanged evidence only when its input identity and required coverage remain current. The final approving round judges the complete applicable set on the same build; a newer timestamp alone does not establish freshness.

### Capture hygiene - validate before dispatching reviewers

Before any reviewer sees an image, verify each capture yourself: the file signature matches its extension (a JPEG named `.png` is invalid), the frame is fully composited (no black or missing regions from the screenshot compositor), and dimensions match the applicable capture row. A web or document capture must show the rendered page, not the browser's tabs, address bar, or capture tool UI; native app and terminal captures can include their own chrome. Confirm the intended build, data, theme, state and control: a wrong or unpainted frame is an `[evidence]` defect, not proof of a product defect. Repair and replace it before dispatch.

Open the actual saved PNG/JPEG path with OMP's native `read`; raster images render inline without a selector. Inspect the pixels, not just a path, stale capture preview, or diff statistics. Use the authorized, redacted copies for reviewer access. If image opening is unavailable to a reviewer, record `blocked_capability`, not PASS.
