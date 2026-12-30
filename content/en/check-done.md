---
title: "It says it's done. How do you check?"
summary: Don't take "done" on trust. Ask for evidence, then look at the real thing from the outside.
group: safety
order: 24
sources:
  - title: Best practices for Claude Code
    author: Anthropic
    url: https://code.claude.com/docs/en/best-practices
    archive: https://web.archive.org/web/20261225071307/https://code.claude.com/docs/en/best-practices
tried:
  date: 2026-12-29
  with: Claude Code 2.1.353, model Claude Opus 5.5
  cost: part of a subscription; not metered on its own
checked: 2026-12-30
related: [what-is-an-agent, context-window]
---

When an agent says "done", all you know is that it thinks it is done. Ask for evidence, like the command it ran and what came back, a screenshot, or a link. For anything that matters, also go and look at the real thing yourself.

Anthropic's best-practice guide for Claude Code is blunt about why: "Claude stops when the work looks done. If it has nothing to run that tells it whether the work actually *is* done, 'looks done' is all it has to go on. In practice that makes you the test suite, and every mistake sits there until you happen to notice it."

## When it matters

- Work you weren't watching: a job you left running overnight or in the background.
- Results that land somewhere else, like a website, a published article or a sent email. Even if the agent's end succeeded, the thing may not have arrived.
- Large changes that touch more files than you can take in at a glance.

## How to check

1. Before it starts, say what "done" looks like, ideally as something checkable: this address opens without logging in, this sentence is on the page, this test passes.
2. Give it a check it can run that comes back pass or fail: a test, a build, a screenshot. Then it can make a change, run the check, read the failure and fix it on its own, and you don't have to sit there.
3. Ask for evidence rather than just a verdict. The same guide says "All tests pass" on its own "tells you very little"; ask for the command and its output, or the screenshot. Reading the output is quicker than rerunning the check yourself.
4. Check it yourself from the outside. Open the actual page (logged out too), click the link it gave you, and read the files it changed. A successful pipeline doesn't always mean the result is actually there.
5. For important work, have someone who wasn't involved, or another agent, check it again. People rarely catch their own mistakes.

## What happened to us

On 29 December 2026 our agent (Claude Code, Claude Opus 5.5) was publishing an article on our company website. After merging the change, it started the "release to production" workflow, and GitHub soon showed that run as successful.

It did not report "published" at that point. It opened the article's public address instead and got a 404 (no such page). That workflow only hands the code to the production branch; the site changes once the hosting service has rebuilt it. The agent tried again with a parameter to skip the cache, and still got 404.

So it set up a background check of the address every ten seconds. In less than a minute the page answered. Even then it didn't stop at seeing that the page loaded. It searched the page for each of the seven corrections the reviewer had asked for, found all seven, and only then reported the three addresses along with what it had seen on each.

This encyclopedia works the same way. When the entry [What is an agent, and how is it different from a chatbot?](/en/what-is-an-agent/) was finished, another agent checked it line by line against its source and the work record, and found a sentence that had gone out of date: chat apps now search the web on their own, so it is no longer true that they "only answer". The writer fixed it. While adding a source for the fix, the writer also noticed that a phrase it had just added, "and run code", was not supported by that source, and took it out.

## Who it does not suit

- Small changes you can judge at a glance, like fixing a typo. If checking takes longer than doing, keep it simple.
- Work you cannot check at all. If you can't read the evidence either, hold off on handing it over, or find someone who can read it with you.
