---
name: research
description: "Research a choice before committing to it: ask Morgan the depth (quick, standard or deep) with its cost first, work through a fixed source checklist, and write a dated research note with quotes, links and a Not searched list. Use before a brainstorm, before writing a spec, and before choosing a library, framework, service or provider (WS-10); also when Morgan says research, compare options or find out what exists. Not for reading this repo's own code to answer a question about it."
---

# Research

WS-10: before a brainstorm, a spec or a library or service choice, research first, and ask the depth and cost before searching. The note this skill writes is what the brainstorm, spec or choice cites.

## Depth

Ask Morgan one question first, with the three depths, each cost and your recommendation marked. Recommend the cheapest depth that can settle the choice; a choice that is hard to undo (a backend, a paid service, a licence) earns standard or deep.

- **Quick**: you alone, in this session, a few searches and pages. Cost as an inline task: median $0.07-0.74 per task (measured, the master's routing table, [routing pilot](https://github.com/DdraigFawr13/AI-Master-Instructions/blob/9f3387e/decisions/benchmarks/evals/2026-11-02-routing-pilot.md)).
- **Standard**: one `reader` agent sweeps the checklist and you check its cited lines. Cost as a delegated reader: whole run $0.15-0.21 (measured, same table and source). A project with no `.claude/agents/reader.md` (Rapid has no agents) gives the same brief to the built-in general-purpose agent; that cost is not measured, so say so.
- **Deep**: several parallel searches, one per group of checklist sources, then one synthesis, in the style of Claude's deep-research skill. Not measured: estimate $0.52-1.79 (3 readers at $0.15 plus a $0.07 synthesis, to 5 readers at $0.21 plus a $0.74 synthesis). Say it is an estimate, and record the real cost in the note.

Say what the depth will not cover. If Morgan gives no depth, use your recommendation and say which.

## Source checklist

Work through every source, in this order. A source you skip goes on the note's Not searched list with the reason.

1. **Official docs and changelogs**: the current docs page, the latest release notes, and the version each fact applies to.
2. **The provider's terms and pricing**: licence, usage limits, free-tier limits, data handling, the price page with its date.
3. **GitHub issues and discussions**: open bugs, maintainer replies, how recent the last release and commit are.
4. **Papers**: when the choice rests on a method or a measured claim.
5. **Comparable skills and tools**: what others built for the same job, and why they chose as they did.
6. **Morgan's other repos and their LESSONS**: search `docs/LESSONS.md` and `decisions/` in the repos this session can read (`mcp__claude-code-remote__list_repos`) for the same library, service or problem.
7. **Recent posts, with dates**: blog posts, forum threads and release write-ups; give each its date and prefer the last 12 months.

Copy names, versions and prices from the source, never from memory (WS-06). A fact with no source is an assumption; label it one.

## Note

Write one dated note, `YYYY-MM-DD-<topic>.md`, in the folder the project's AGENTS.md names for research, else `docs/research/`. Commit it with the work it informs.

- **Question and depth**: the question as Morgan asked it, the depth chosen, and the cost (measured or estimated, labelled; REP-01).
- **Answer**: the recommendation first, then the options compared, each with its main risk.
- **Findings**: each with a short verbatim quote and its link (WS-01). Mark inference as inference.
- **Not searched**: the last section, always present. Each checklist source or question not covered, with why (out of depth, no access, no time). Write "nothing" only when every source was searched.

Then link the note from the brainstorm, spec or decision it informs, and give Morgan its link with the answer.
