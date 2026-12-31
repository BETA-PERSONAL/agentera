---
title: "Context window: why it forgets halfway through a conversation"
summary: A model can only see so much text at once; the longer the conversation, the more likely early details get summarised away, dropped or overlooked.
topic: understand
sources:
  - title: Context windows
    author: Anthropic
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
    archive: https://web.archive.org/web/20261227092711/https://platform.claude.com/docs/en/build-with-claude/context-windows
  - title: How Claude Code works
    author: Anthropic
    url: https://code.claude.com/docs/en/how-claude-code-works
    archive: https://web.archive.org/web/20261223162111/https://code.claude.com/docs/en/how-claude-code-works
checked: 2026-12-30
added: 2026-12-30
related: [what-is-an-agent, check-done, tokens-and-quota]
---

You are an afternoon into a conversation with an AI agent, and suddenly it asks you about something you settled an hour ago. Or it quietly drops a rule you agreed on at the very start.

One reason is that a model can only see so much text when it writes a reply. That limit is its context window. It holds the whole conversation, plus every file the model has read, the output of commands it ran, and its own replies. On a long job, all that reading and output takes up room. Once the window fills up, the oldest part has to be summarised or dropped. Tools such as Claude Code, a coding agent, replace the older part with a summary. This is called compaction. Some chat apps drop the oldest messages without saying anything. Anthropic's docs say chat interfaces such as claude.ai can manage the window on a rolling "first in, first out" basis, dropping the oldest messages first.

Even before the window is full, things get worse. Anthropic's documentation calls the context window the model's "working memory", separate from all the text it was trained on. It also states plainly that more is not better: "As token count grows, accuracy and recall degrade, a phenomenon known as context rot." A token is simply the unit a model counts text in.

## Put what matters in a file

Because long conversations lose detail, anything you cannot afford to have forgotten belongs in a file, not just in the chat. Claude Code reads a project's CLAUDE.md file at the start of every session, and other tools often use AGENTS.md, which Claude Code can also read. Claude Code's docs warn that when a conversation is compacted, "detailed instructions from early in the conversation may be lost", and tell you to put persistent rules in CLAUDE.md.

Here is what one compaction looked like for us on 29 December 2026. One of our agents, running Claude Code with Claude Opus 5.5, had been working on and off, editing web pages, publishing articles and reading numbers. By that morning its conversation had grown to about 223,000 tokens, the point where our setup compacts (just under nine tenths of the 256k limit we set). Claude Code compacted everything before that point into a summary of about 12,600 tokens, roughly eighteen to one, and carried on.

Right after that compaction, the rule files that load at the start of every session were still there, untouched. A rule we set on 23 December, that every public post needs two approvals before it goes out, lived in one of those files, so it held on both sides of the compaction. The summary itself was thorough enough that a rule about a password-like access key survived word for word: "read the key from the file; never put it on the command line or in logs", and it listed which three sites the next article in a series would go to. On how the first article had actually been published, it only noted that this still had to be found out. So the agent went back to the publishing scripts' instructions and the commit history, worked it out, and only then went ahead.

## Keeping a session light

A few smaller habits also help. Stick to one job per conversation, and start a new session for anything unrelated; Claude Code's docs say each new session starts with a fresh context window. If you are in Claude Code, you can type `/context` to see what is using the space, and when the window is nearly full, compact it yourself and say what to keep, for example `/compact focus on the API changes`. If the agent forgets something anyway, do not argue with it; ask it to read the file again, or tell it the key facts again.

As for window size, the docs say most Claude models have a 1M-token limit, but we set our own tool to 256k, a quarter of that, to keep costs down. The model allows more, and the smaller setting is a trade-off. At every step the agent reads the whole conversation again, so a shorter one costs less (in a long session the re-reads are about 95% of the tokens and around 40% of the money, as we explain in [Tokens and quota](/en/tokens-and-quota/)), yet a smaller window also compacts more often and can lose detail each time. In our experience (the docs don't say this), even with a 1M window the agent would mostly use the summary at the start and the last few tens of thousands of tokens, which is why we accept the smaller window.
