// Preload for the report CLI: keep each rename target open, as Windows scanners do.
// HOLD_RENAME_TARGET=transient closes it after the first refused rename; persistent never does.
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";

const rename = fs.renameSync;
const held = new Map();
fs.renameSync = (from, to) => {
  if (!held.has(to) && fs.existsSync(to)) held.set(to, fs.openSync(to, "r"));
  try {
    rename(from, to);
  } catch (error) {
    if (process.env.HOLD_RENAME_TARGET === "transient" && held.get(to) !== undefined) {
      fs.closeSync(held.get(to));
      held.set(to, undefined);
    }
    throw error;
  }
};
syncBuiltinESMExports();
