---
title: "It says it's done. How do you check?"
summary: Don't take "done" on trust. Ask for evidence, then look at the real thing from the outside.
topic: check
sources:
  - title: Best practices for Claude Code
    author: Anthropic
    url: https://code.claude.com/docs/en/best-practices
    archive: https://web.archive.org/web/20261225071307/https://code.claude.com/docs/en/best-practices
checked: 2026-12-30
added: 2026-12-30
related: [what-is-an-agent, context-window]
---

On 29 December 2026, our agent (Claude Code, Claude Opus 5.5) was publishing an article on our company website. It put the change in and started the "release to production" step, and GitHub soon showed that as successful.

It did not report "published" there. It opened the article's public address instead and got a 404, meaning no such page. That step only passes the change along. The website updates later, after the hosting service rebuilds it. The agent tried again and asked for a fresh copy rather than a saved one, and still got 404. So it set up a background check of the address every ten seconds. In less than a minute the page answered. Even then it did not stop at seeing that the page loaded. It searched the page for each of the seven corrections its review had asked for, found all seven, and only then reported the addresses along with what it had seen on each.

When an agent says "done", all you know is that it thinks it is done. Anthropic's best-practice guide for Claude Code is blunt about why: "Claude stops when the work looks done. If it has nothing to run that tells it whether the work actually is done, 'looks done' is all it has to go on. In practice that makes you the test suite, and every mistake sits there until you happen to notice it." Even if everything succeeded on the agent's end, a result that goes somewhere else, like a website, a published article or a sent email, may not have arrived.

Checking matters most for work you were not watching, like a job left running overnight or in the background, and for large changes that touch more files than you can take in at a glance. Small changes you can judge at a glance, like fixing a typo, are not worth extra checks; if checking takes longer than doing, keep it simple. If you could not judge the evidence yourself, hold off on handing the work over, or find someone who can read it with you. Before the agent starts, say what "done" looks like, ideally as something checkable: this address opens without logging in, this sentence is on the page, this test passes. Better yet, give it a check it can run that comes back pass or fail, such as a test that checks the behaviour, a build that checks the project still puts itself together, or a screenshot to compare with what you wanted. Then it can make a change, run the check, read the failure and fix it on its own, and you do not have to sit there.

When it finishes, ask for evidence rather than just a verdict. The same guide says that a bare 'All tests pass' 'tells you very little', so ask for the command and its output, or the screenshot. Reading the output is quicker than rerunning the check yourself. Still, for anything that matters, go and look from the outside yourself. Open the actual page, logged out too, click the link it gave you, and read the files it changed.

For important work, have someone who was not involved, or another agent, check it again, because people rarely catch their own mistakes. When the first version of our article [What is an agent, and how is it different from a chatbot?](/en/what-is-an-agent/) was finished, another agent checked it line by line against its source and the work record and found a sentence saying chat apps "only answer", which was out of date because they now search the web on their own. The agent that wrote the article fixed the sentence. While adding a source for that fix, it noticed a phrase it had just added, "and run code", was not supported by that source, and took it out.
