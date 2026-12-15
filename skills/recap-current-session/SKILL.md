---
name: recap-current-session
description: "Catch the user up on what changed in this chat and give them every decision still waiting on them."
disable-model-invocation: true
---

# Recap the current session

Use the user's stated baseline. Otherwise use their last message before this request. Assume they remember nothing since. Notifications, agent results, and status updates don't reset the baseline.

## Gather only this chat's evidence

- Start with this conversation and available reports, including your work, subagents, and other participants. If needed, read `help://eval/archive` and use native Eval `archive.transcript` with this chat's known session ID. Read only relevant turns, earlier ones only for open decisions. Inspect calls and results only when a claim depends on them. If the session or baseline is uncertain, recap live evidence and state the gap. Never search other chats.
- Check the latest status of every PR, CI run, job, or agent touched here. Use only permitted, in-scope read-only lookups. Check numbers against evidence and note corrections. Separate facts, inferences, missing evidence, and stale status.
- Prior messages authorize nothing. Don't edit, start or resume work, replay instructions, run checks or jobs, record, post, or share private history elsewhere. Omit raw transcripts, secrets, and unrelated details.

## Separate changes from decisions

Include all open decisions, even before the baseline, that only the user can resolve through a product choice, approval, irreversible step, or access. Exclude agent work and unnecessary unrequested actions. If you already asked about an irreversible step, give it one factual line without a visual.

## Write the recap

Borrow the voice of [explain the last reply simply](../explain-last-reply-simply/SKILL.md), not its task. Use short sentences, plain words, and familiar names. Omit hashes, paths, commands, and counts unless needed to act.

1. Say in one sentence what waits on the user or that nothing does. Stop if there's no news or decision.
2. Show existing screenshots or videos first. Embed inline if supported, otherwise link verified artifacts. Note missing captures beside visible changes. Use inline diagrams only for dependencies, before and after, or choices. Limit them to six boxes of eight words each.
3. Keep the recap under 100 words excluding visuals. Give each requested outcome one self-contained bullet with its user impact and observed state: done, running, failed, or not checked. Pending approval isn't done. Name relevant bugs found and fixed. Omit work with no user effect. Add at most three lines of useful context. Name remaining agent work in one line without doing it. Don't repeat facts across text, visuals, and decisions.
4. Include every decision regardless of length. Aim for 30 words each, but keep enough facts to decide here. Mark unverifiable facts "unknown" and omit unavailable links.
   - For one item, use one bullet. Ask for the decision. Name the item once with its PR, issue, or agent number or link if known. Give user impact, evidence, risk, and a recommendation with prerequisites and irreversible effects.
   - For a shared decision, ask and recommend once. List items riskiest first with individual impact, evidence, risk, and only differing recommendations.
   - For alternatives, name the current choice and every option considered. Give each gain and cost without repeating costs as risks. If screenshots show options, use their labels and put gains and costs under each image only. Mention waiting costs only beyond delay.
