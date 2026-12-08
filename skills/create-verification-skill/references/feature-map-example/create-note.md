# Create a note

Create a titled note and reopen it later, or discard a draft without creating a record.

## Sub-features

- `create-open`: Open a blank editor.
- `create-save`: Save title and body and read both back.
- `create-cli`: Create a note from the terminal and read it back in the browser.
- `create-cancel`: Cancel a distinct unsaved draft and verify that it wasn't saved.

## How to get to it (user POV)

- Choose **New note** in the browser toolbar.
- Press `n` in the browser outside an editable field.
- Run the fictional Notes CLI against the same disposable data directory.

## Driving it with the browser and CLI

**Preconditions:** Doctor reports the expected loopback instance. The notes list has none of `Release checklist`, `Discard me`, or `CLI note`.

1. Press the button named **New note**. The editor opens with focus in **Title**. Fill `Release checklist` in **Title** and `Record the build tag` in **Body**, then press **Save note**.
2. Capture the saved status. Open the **All notes** link, then the **Release checklist** link. Both saved fields show their original values; this readback, not the notification alone, is proof of persistence.
3. Return to the list, move focus out of the editor, and press `n`. Confirm a blank editor opens. Type `Discard me` and press **Cancel**. Reopen the list: **Release checklist** remains and **Discard me** is absent.
4. Run `notes create --title "CLI note" --body "Created from terminal" --format json` against the same fixture. Check exit code `0` and the returned ID. Reopen **CLI note** from **All notes** and check its saved title and body.
5. Keep the CLI transcript, browser actions and readback under the creation feature ID. Remove the two saved notes during fixture cleanup and preserve the evidence.

## Gotchas

- `n` types a letter when a textbox has focus. Record the shortcut route separately from the toolbar route.
- A draft appearing in the editor isn't persistence. Check the second user-facing view before cleanup.
