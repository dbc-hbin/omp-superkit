// SPDX-License-Identifier: MIT

export function buildFileOperationsTuning({ toolNames }) {
  const patch = toolNames.includes("apply_patch");
  const mutations = [
    patch && "Use `apply_patch` for patches within its advertised scope.",
    !patch && toolNames.includes("edit") && "Use `edit` for edits within its advertised scope.",
    toolNames.includes("write") && "Use `write` for creation or replacement only where native routing and its advertised target scope allow it. A URI-only contract does not authorize arbitrary file writes.",
  ].filter(Boolean).join(" ");
  const body = [
    mutations && `${mutations} Do not use shell commands to bypass native file-mutation routing or permissions.`,
    patch && "Do not re-read a file immediately after a successful `apply_patch`; the call returns failure directly if the patch did not apply.",
  ].filter(Boolean).join("\n\n");
  return body ? `## File operations\n\n${body}` : "";
}
