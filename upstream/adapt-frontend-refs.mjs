import { designpowersAgents, designpowersSkills } from "./frontend-refs-manifest.mjs";

/**
 * Apply the OMP adaptations to freshly copied pinned references.
 * Targets are relative to skills/frontend, as in the materialization manifest.
 * @param {string} target
 * @param {string} content
 * @param {string} revision Verified upstream commit for links to unbundled files.
 * @returns {string}
 */
export function adapter(target, content, revision) {
  switch (target) {
    case "references/design/taste-skill.md":
      return content.replace(/^(?:---\r?\n[\s\S]*?\r?\n---\r?\n\s*)?/, [
        "> OMP reference for marketing and company sites. Superkit ships this document only.",
        "> The upstream assets, scripts, and hooks are not installed by Superkit.",
        "> Follow the OMP frontend router first. If the brief calls for the full kit, use",
        "> `upstream/skills/taste-skill/skills/taste-skill` if available, or see the",
        "> [official Taste Skill installation](https://github.com/Leonxlnx/taste-skill#install).",
        "> Do not run upstream commands or enable hooks merely because this reference mentions them.",
        "",
        "",
      ].join("\n")).replaceAll(
        "](references/",
        `](https://github.com/Leonxlnx/taste-skill/blob/${revision}/skills/taste-skill/references/`,
      );
    case "references/design/image-to-code-skill.md":
      return content
        .replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, header =>
          header.replace(/^description:[^\r\n]*/m,
            "description: Implement a supplied visual reference directly. Generate concepts only when requested or needed to resolve an open design choice."))
        .replace(
          /IMPORTANT:\r?\nFor visual website tasks,[\s\S]*?(?=\r?\n\r?\n---)/,
          "A user-supplied image is the visual target: analyze it and implement to match. Do not generate a competing target. The generation-only sections below apply when the brief calls for image concepts or when an open visual decision needs them. Use the image tool contract in `../runtime.md`.",
        )
        .replace(
          /## 2\. MANDATORY IMAGE-FIRST RULE[\s\S]*?(?=\r?\n\r?\n---)/,
          "## 2. Choose the reference\n\nUse a supplied image directly. Generate concepts only when the brief calls for them or an open visual choice needs an image to compare. Analyze the chosen reference and extract the design system before implementing to match.",
        )
        .replace(
          "When this skill is used inside Codex or any environment that supports image generation plus implementation, default to an image-first workflow for website design tasks.",
          "Use image generation only to develop a requested concept or compare an unresolved visual choice. Use a supplied image directly.",
        )
        .replace(
          "For visually important frontend tasks, do not begin by freely designing in code.\nBegin by creating the visual references first whenever image generation is available.",
          "When image concepts are needed and generation is available, choose a visual direction before coding. Do not make image generation a prerequisite for an already settled direction.",
        )
        .replace(
          "when the request is mainly about visual frontend quality.",
          "when the request calls for image concepts or an unresolved visual choice needs image exploration.",
        )
        .replace(
          /Trigger image-first workflow when the user asks for:\n(?:- [^\n]*\n)+/,
          "Use the image workflow when the user asks for:\n- a visual concept or mockup before code\n- a screenshot or image reference match (use the supplied image)\n- image-led exploration to decide between visual directions\n",
        )
        .replace(
          "For visual website work, the skill must first generate",
          "When the task needs a new image reference, first generate",
        )
        .replace(
          "Before implementing anything, deeply analyze the generated image(s).",
          "Before implementing, analyze the supplied or chosen reference image.",
        );
    default:
      break;
  }

  const skillReference = designpowersSkills.some(
    (name) => target === `references/designpowers/vendor/skills/${name}/reference.md`,
  );
  const agentReference = designpowersAgents.some(
    (name) => target === `references/designpowers/vendor/agents/${name}.md`,
  );
  if (!skillReference && !agentReference) return content;

  let adapted = content
    .replaceAll("design-state.md", "doc/frontend-design/state.md")
    .replaceAll("`design-state`", "the lead-owned doc/frontend-design/state.md ledger")
    .replaceAll("`design-discovery`", "the frontend direction/discovery lane")
    .replaceAll("`design-strategy`", "the frontend direction/strategy lane")
    .replaceAll("`design-taste`", "the current-project taste calibration in Lane A")
    .replaceAll("`using-designpowers`", "the local frontend orchestration contract")
    .replaceAll("**using-designpowers**", "**frontend orchestration**")
    .replaceAll(
      "**Calls:** `design-memory`",
      "**Records through:** actual OMP retain with provenance",
    )
    .replaceAll(
      "Invoke `design-memory` to add",
      "Use actual OMP recall/retain for observed design episodes with provenance to add",
    )
    .replaceAll("`design-memory`", "OMP recall/retain observational design episodes")
    .replaceAll("~/.designpowers/taste-profile.md", "the qualified observational design episodes returned by OMP recall");

  if (skillReference) {
    for (const name of designpowersSkills) {
      adapted = adapted.replaceAll(`\`${name}\``, `\`../${name}/reference.md\``);
    }
    adapted = adapted
      .replace(
        "Dispatch the existing reviewer agents **simultaneously**",
        "Dispatch the actual OMP reviewers using these role briefs **simultaneously**",
      )
      .replace(
        "dispatch `design-builder` with the prioritised fix list",
        "assign an actual OMP worker using the design-builder role brief with the prioritised fix list",
      )
      .replace(
        "This skill dispatches the **heuristic-evaluator** agent",
        "This reference supplies the heuristic-evaluator charter to an actual OMP reviewer",
      )
      .replace(
        "Dispatch the `heuristic-evaluator` agent (see `agents/heuristic-evaluator.md`).",
        "Dispatch an actual OMP reviewer using the local `../../agents/heuristic-evaluator.md` role brief.",
      );
  }

  if (agentReference) {
    adapted = adapted
      .replace(/^model: sonnet\n/m, "")
      .replace(
        /Use this instead of the built-in (?:content-designer|design-researcher|ux-lead) when working within a Designpowers workflow\./,
        "Use this as a role brief with actual listed OMP roles, not a callable agent type.",
      )
      .replace(
        "Use this instead of the built-in design-engineer when working within a Designpowers workflow.",
        "Use this as assignment context for an actual listed OMP worker; it is not a callable agent type.",
      )
      .replace(
        "If no content-writer output exists, write placeholder copy and mark it clearly as `/* TODO: content review needed */`",
        "If no content-writer output exists, use complete real copy from the task/project; ask only for missing required content and never ship placeholders",
      );
  }
  return adapted;
}
