// SPDX-License-Identifier: MIT

export function buildFileOperationsTuning({ toolNames }) {
  const patch = toolNames.includes("apply_patch");
  const write = toolNames.includes("write");
  const mutations = patch || toolNames.includes("edit") || write;
  const rules = [
    mutations && "Do not use shell commands to bypass native file-mutation routing or permissions.",
    patch && "`apply_patch` reports patch failures directly in its result.",
    write && "A URI-only `write` contract does not authorize arbitrary file writes; stay within its advertised target scope.",
  ].filter(Boolean);
  return rules.length ? `## File operations\n\n${rules.join(" ")}` : "";
}
