---
title: "Context window: why it forgets halfway through a conversation"
summary: A model can only see so much text at once; the longer the conversation, the more likely early details get summarised away, dropped or overlooked.
group: basics
order: 3
sources:
  - title: Context windows
    author: Anthropic
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
    archive: https://web.archive.org/web/20261227092711/https://platform.claude.com/docs/en/build-with-claude/context-windows
  - title: How Claude Code works
    author: Anthropic
    url: https://code.claude.com/docs/en/how-claude-code-works
    archive: https://web.archive.org/web/20261223162111/https://code.claude.com/docs/en/how-claude-code-works
tried:
  date: 2026-12-29
  with: Claude Code 2.1.353, model Claude Opus 5.5
  cost: part of a subscription; not metered on its own
checked: 2026-12-30
related: [what-is-an-agent, check-done, tokens-and-quota]
---

When a model writes its answer, there is a limit to how much text it can see. That limit is the context window. It holds the whole conversation, the files the model has read, the output of commands it ran, and its own replies. When the window fills up, the oldest part has to be summarised or dropped. And well before it is full, the more it holds, the worse the model gets at the details.

Anthropic's documentation calls the context window the model's "working memory", which is something different from all the text it was trained on. It is also frank that more is not better: "As token count grows, accuracy and recall degrade, a phenomenon known as context rot." (A token is the unit a model counts text in.)

## When it matters

- A conversation has run long, and the model asks about something you settled an hour ago, or drops a rule you agreed on at the start.
- An agent is on a long job, reading files and running commands. All of that output takes up room.
- Some chat apps quietly drop the oldest messages first. Anthropic's docs say chat interfaces such as claude.ai can manage the window on a rolling "first in, first out" basis.

The docs say most Claude models have a 1M-token limit. We deliberately set our own tool to 256k, a quarter of that, to keep costs down: that is our setting, not the model's limit.

A smaller window is a trade. The shorter the conversation, the less of it the agent re-reads on every step, and the less that costs (in a long session the re-reads are about 95% of the tokens but around 40% of the money — see [Tokens and quota](/en/tokens-and-quota/)). But a small window also compacts more often, and every compaction can lose some detail. Our own judgement: even if we let it grow to 1M, what still gets used is mostly the summary at the start and the last few tens of thousands of tokens. That is our experience, not something the docs say.

The number of compactions can be counted. As of the afternoon of 30 December, one of our agents kept the same conversation for days, working on and off, and compacted six times between 23 and 30 December: each time at about 223k tokens (just under nine tenths of the limit we set), leaving 12k to 14k tokens behind. It is the exception: most of our jobs run in a session of their own and end when the job is done, nowhere near that line; what fills a window is the few conversations that are kept going for a long time. Nor was it a continuous grind — after the 23rd it sat idle for three days, and there were a few day-long gaps in between — which is part of why the count is only six.

## What to do

1. One job, one conversation. For something unrelated, start a new session: Claude Code's docs say each new session starts with a fresh context window.
2. Write lasting rules in a file, not just in the chat. Claude Code reads the project's CLAUDE.md at the start of every session (other tools often use AGENTS.md, which Claude Code can also read). Its docs warn that when the conversation is compacted, "detailed instructions from early in the conversation may be lost", and say to put persistent rules in CLAUDE.md.
3. In Claude Code, type `/context` to see what is using the space.
4. When it is nearly full, compact it yourself and say what to keep, for example `/compact focus on the API changes`.
5. When it has forgotten something, don't argue with it. Ask it to read the file again, or restate the key facts.

## What happened to us

On 29 December 2026 one of our agents (Claude Code, Claude Opus 5.5) was still working, on and off: editing web pages, publishing articles and reading numbers. The conversation had been building up again since the compaction on 27 December, and by the morning of the 29th it had reached about 223,000 tokens — the line we set, with the model's own limit at 1M — so Claude Code compacted everything before that point into a summary of about 12,600 tokens, roughly eighteen to one, and carried on.

After the compaction, the conversation it re-reads on every step drops from about 222,000 tokens to about 47,000 — the 12,600-token summary plus the system prompt, the tool definitions and the rule files — so each later step re-reads about 175,000 fewer tokens. That is the gap right after the compaction; the conversation grows again from there.

After the compaction the agent had three things:

- A summary of where things stood, what came next, and what it must not touch. It was thorough: a rule like "read the key from the file; never put it on the command line or in logs" survived word for word.
- A few notes saying that certain files had been read before the summary and their contents were no longer there, so they would need reading again.
- The rule files that load at the start of every session, unchanged. A rule we set on 23 December, that every public post needs two approvals before it goes out, lives in one of those files, so it held on both sides of the compaction.

Its next job was the second article in a series. The summary said which three sites it went to, but on how the first article had actually been published it only noted that this still had to be found out. So the agent went back to the publishing scripts' instructions and the commit history, worked it out, and only then went ahead.

The lesson is step 2: anything that must not be forgotten belongs in a file, not in the conversation.

## Who it does not suit

- Short question-and-answer chats: you will never come near the limit.
- If you want it to read a whole book in one go and quote it exactly, a big window will not save you, because the more it holds, the more it overlooks. Feed it part by part and ask as you go.
