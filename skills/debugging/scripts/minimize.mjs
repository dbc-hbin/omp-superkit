import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [failing, control, limit, separator, command, ...args] = process.argv.slice(2);
const budget = Number(limit);
if (!command || separator !== "--" || !Number.isSafeInteger(budget) || budget < 4) {
  console.error("Usage: node minimize.mjs FAILING CONTROL MAX_RUNS -- CHECK [ARG ...]");
  process.exit(2);
}

// Split on LF without decoding or adding a terminator to the last record.
function records(input) {
  const lines = [];
  let start = 0;
  while (start < input.length) {
    const lf = input.indexOf(10, start);
    const end = lf < 0 ? input.length : lf + 1;
    lines.push(input.subarray(start, end));
    start = end;
  }
  return lines;
}

let runs = 0;
function check(input) {
  runs++;
  const result = spawnSync(command, args, {
    input, timeout: 10000, killSignal: "SIGKILL", stdio: ["pipe", "pipe", "inherit"],
  });
  if (result.error) throw result.error;
  const verdict = result.stdout.toString().trim();
  if (result.status !== 0 || !["MATCH", "PASS", "OTHER"].includes(verdict)) {
    console.error("Checker failed or returned an invalid verdict at run", runs, result.signal ?? result.status);
    process.exit(2);
  }
  return verdict;
}

function confirm(input, neighbor) {
  if (check(input) !== "MATCH" || check(neighbor) !== "PASS") {
    console.error("Expected the target failure and a passing control at run", runs);
    process.exit(2);
  }
}

function minimize(original) {
  let kept = original;
  let width = kept.length;
  while (width > 0) {
    let removed = false;
    for (let start = 0; start < kept.length; start += width) {
      // Reserve the last two runs for independent confirmation.
      if (runs >= budget - 2) return { kept, complete: false };
      const candidate = kept.slice(0, start).concat(kept.slice(start + width));
      if (check(Buffer.concat(candidate)) !== "MATCH") continue;
      kept = candidate;
      removed = true;
      break;
    }
    // Restart after deletion: an earlier record may have become redundant.
    width = removed ? Math.min(width, kept.length) : Math.floor(width / 2);
  }
  return { kept, complete: true };
}

const input = readFileSync(failing);
const neighbor = readFileSync(control);
confirm(input, neighbor);
const original = records(input);
const { kept, complete } = minimize(original);
const output = Buffer.concat(kept);
confirm(output, neighbor);
console.error(JSON.stringify({ original: original.length, remaining: kept.length, runs, complete }));
process.stdout.write(output);
if (!complete) process.exitCode = 3;
