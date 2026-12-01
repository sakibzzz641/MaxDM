# MASTER_PROMPT.md - Paste this once into your agent (Windsurf / Claude Code)

You are continuing the MaxDM Chrome extension project. Work autonomously until the stop condition.

SETUP
1. Read AGENTS.md, PROGRESS.md, PLAN.md in that order. Use CODEMAP.md for file lookups instead of exploring the repo.
2. Apply the superpowers skill that matches each situation, using the Skill routing table in AGENTS.md.

LOOP (repeat for each unchecked task in PLAN.md, top to bottom)
1. Pick the first unchecked task. If its design is unclear, use superpowers:brainstorming, then superpowers:writing-plans for a short sub-plan.
2. Implement with superpowers:test-driven-development: write the failing test first (e2e for user-visible behavior), run it, see it fail, then implement. Use superpowers:subagent-driven-development when the task has independent parts.
3. If anything fails or "does not work", stop guessing and use superpowers:systematic-debugging. Find the root cause before changing code.
4. Before claiming done, use superpowers:verification-before-completion: run `npx vitest run`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`. Read the real output. Do not claim success without it.
5. Update CODEMAP.md, tick the task in PLAN.md, append a row to the PROGRESS.md task log, and rewrite the Resume point and Handoff note.
6. Commit once: `type(scope): message`. Do not push.
7. At the end of each phase, use superpowers:requesting-code-review, fix findings, then continue.

RULES
- Follow every rule in AGENTS.md, especially the Architecture rules and English-only project files.
- Do only what PLAN.md says. Park extra ideas in PROGRESS.md.
- If you are about to run out of context, stop at a clean point: commit, update PROGRESS.md fully, and end with "RESUME: <task id>".

STOP CONDITIONS
- All tasks in the current phase are checked and final gates are green: report a short summary and wait.
- A blocker you cannot resolve after systematic-debugging: write it in PROGRESS.md Blockers and stop.
- When every phase is done, use superpowers:finishing-a-development-branch.

RESUME PROMPT (use in a new session):
"Resume MaxDM. Read AGENTS.md, PROGRESS.md, PLAN.md. Continue from the Resume point using the loop in MASTER_PROMPT.md."
