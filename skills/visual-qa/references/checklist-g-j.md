# G–J: behavior and platform

**G. Motion and feedback**
- G1 Every animation has a cause - an interaction, a state change, an arrival; no motion on non-interactive elements, no hover that changes nothing, no permanent loop.
- G2 Transitions keep identity: a surface that resizes or moves animates from its old geometry to the new; exit mirrors entry; nothing reflows under the pointer.
- G3 Motion is interruptible and never gates input: mid-animation input retargets smoothly and never snaps; nobody waits for an animation to act.
- G4 Under `prefers-reduced-motion`, positional, scale and depth motion becomes a cross-fade; fades, progress and gesture tracking stay; blur never animates.
- G5 A press is acknowledged in the same frame; a spinner appears only past about one second; progress moves at an even pace, never swaps spinner for bar, never front-loads to 90%.
- G6 No layout shift after load; the first paint is the real first screen, not a branded splash.
- G7 No flashing or strobing; no slow (~0.2 Hz) oscillation on viewport-filling motion; motion never blocks reading.

**H. States**
- H1 Every view has empty, loading, error and offline states; the empty state offers the next action.
- H2 Loading shows something at once (placeholder or skeleton); a spinner only for waits past about one second, with a short specific description; an indicator that stops moving is a FAIL.
- H3 Failure is reported next to the object with its cause; success is shown by the changed state; a toast only for outcomes not visible in place; no alert for routine or undoable actions and none at launch.
- H4 Alerts: the title states the situation, the message is at most two short sentences, buttons are outcome verbs (not "OK"), Cancel is present whenever a destructive option exists, the destructive option is styled so, and the alert never scrolls.
- H5 Every control shows hover (pointer), pressed, focused and disabled states; disabled is dimmed but legible; a toggle's on and off differ by more than colour.
- H6 Sheets and modals: one at a time; always a visible way out (Cancel or Back beside Done); a grabber on resizable sheets; unsaved changes are confirmed before dismissal.
- H7 Long operations are cancellable when safe; a cancel with consequences warns first.
- H8 Permission and consent requests appear in context, not at launch unless core; a pre-prompt screen has one button that opens the system prompt and no exit that dodges it; the purpose text says what the data is for.
- H9 Sign-in is deferred until needed and its benefit stated; the auth method is named ("Sign in with GitHub", not "Sign in"); no license text in onboarding; password fields are masked and never pre-filled.
- H10 Search, when present: one search location, scope visible in the placeholder or a scope bar, recents or suggestions offered.
- H11 Settings, when present: labels say what ON does; system-wide settings are not duplicated; (mac) the settings window title names the visible pane.
- H12 A pending read honestly shows loading; a pending, failed or expired read never claims empty, zero, signed out or "none". After a retryable failure or deadline, show what happened and offer an appropriate recovery action.
- H13 At settlement the affected regions agree (header, row, badge, count, control, notice), and stale pending/error/notice/form UI clears as specified.
- H14 A held operation reaches success, failure, or a deadline with a way out; it cannot spin forever.
- H15 After switching targets, a late result from A cannot replace B's data, selection, dialog or error.
- H16 Persisted or restored results, state and usable controls survive the supported re-entry paths; discarded state stays discarded.
- H17 Suppress duplicates while the original request is pending. Where retry applies, it sends one new attempt only after the original request definitively failed; reconcile an uncertain write outcome first. Leaving mid-flight does not silently lose work.
- H18 Preserve the specified selection, input, focus, scroll and working-region geometry before, during and after a refetch or transition, except for deliberate changes.
- H19 On a first-use walk of the changed flow, each step exposes a findable next action whose label predicts its outcome; it responds and makes the result clear.

**I. Keyboard and accessibility**
- I1 A visible focus ring on every interactive element; focus order equals reading order; focus never moves without user action and never lands on a destructive or approve action by default.
- I2 Escape closes the topmost modal, popover or menu; Enter triggers the non-destructive default; standard shortcuts are not overridden (Cmd-, opens settings, Cmd-Z undoes).
- I3 Accessibility tree: inputs are named, icon-only controls have a name and a tooltip, meaningful images are described, landmarks exist.
- I4 Every gesture has a control alternative: a swipe-dismissed sheet also has a close control, swipe actions also live in a menu.
- I5 Autoplaying media shows pause and stop controls; no auto-play audio.

**J. Platform specifics**
- J1 (mac) System window chrome; every toolbar action also exists in the menu bar; Cmd-, opens settings titled by pane; 1 pt split-view dividers; sortable column headers where values exist; hover-revealed controls appear after hover intent and leave with the pointer.
- J2 (phone) No popover in compact width (a sheet instead); a large title collapses on scroll when used; `inputmode` matches the data (numeric, email, URL).
