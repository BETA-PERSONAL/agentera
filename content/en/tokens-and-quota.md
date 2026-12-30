---
title: "Tokens and quota: where your money goes"
summary: In a long session, about 95% of the tokens are the agent re-reading the whole conversation, yet only about 40% of the money. In a short session of a message or two, the biggest part is the start, written to the cache. How a subscription quota counts any of this is not published.
group: basics
order: 4
sources:
  - title: Pricing
    author: Anthropic (Claude API docs)
    url: https://platform.claude.com/docs/en/about-claude/pricing
    archive: https://web.archive.org/web/20261229210752/https://platform.claude.com/docs/en/about-claude/pricing
  - title: How Claude Code uses prompt caching
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/prompt-caching
    archive: https://web.archive.org/web/20261222161841/https://code.claude.com/docs/en/prompt-caching
  - title: Manage costs effectively
    author: Anthropic (Claude Code docs)
    url: https://code.claude.com/docs/en/costs
    archive: https://web.archive.org/web/20261225070747/https://code.claude.com/docs/en/costs
  - title: Usage limit best practices
    author: Anthropic (Help Center)
    url: https://support.claude.com/en/articles/9797557-usage-limit-best-practices
    archive: https://web.archive.org/web/20261227183511/https://support.claude.com/en/articles/9797557-usage-limit-best-practices
  - title: How do usage and length limits work?
    author: Anthropic (Help Center)
    url: https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
    archive: https://web.archive.org/web/20261226102502/https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
  - title: "Claude Code Token Usage: 97% of 44.6B Tokens Were Cache Re-Reads"
    author: jidonglab (DEV Community)
    url: https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji
    archive: https://web.archive.org/web/20261108044814/https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji
  - title: Where Claude Code usage goes
    author: Dan Mercede
    url: https://www.danmercede.com/guides/where-claude-code-usage-goes
    archive: https://web.archive.org/web/20261026071832/https://www.danmercede.com/guides/where-claude-code-usage-goes
tried:
  date: 2026-12-30
  with: Claude Code 2.1.358; long sessions on Claude Opus 5.5, short sessions on Claude Opus 5.6
  cost: about $0.40 at API list prices for the three short sessions run for this entry; the rest were sessions already running, which we only counted
checked: 2026-12-30
related: [context-window, what-is-an-agent]
---

The short answer is that every step an agent takes sends the whole conversation, tool descriptions included, back to the model. In a long session, that re-reading is about 95% of the tokens. But it comes from a cache and is cheap, so counted in money it is only about 40%; the rest goes on writing to the cache and on the text the agent writes itself. A short session of a message or two is different. There, the biggest cost is the start, when the system prompt and tool descriptions are written to the cache. In ours that was 63% of the money, and re-reading was 6%.

The prices below are Anthropic's API list prices, checked on 30 December 2026; Claude Opus 5.5 and 5.6 cost the same. A subscription such as Pro or Max is not billed this way, and how it counts against your quota is not published. The last section is about that.

## Prices for the four kinds of token

A token is the unit models count text in; the [context window](/en/context-window/) entry has more. Each call to the model is billed in four kinds, per million tokens:

| Kind | What it is | Price |
|---|---|---|
| Cache read | Text sent before and still in the cache, read again | $0.20 |
| Cache write | New text, or text stored again after the cache expired | $5 (5-minute cache) or $8 (1-hour cache) |
| Uncached input | Input that does not go through the cache | $4 |
| Output | What the model writes, its thinking included | $20 |

A million tokens written to the cache cost 25 to 40 times as much as a million read from it, and a million of output cost 100 times as much. That is why the token shares and the money shares look so different. The cache-read discount depends on the model, from 2.5% to 10% of the input price, so the sums change when the model does.

The cache expires. According to the Claude Code docs, on a subscription within its included usage the main conversation gets a 1-hour cache by default. With an API key, a cloud provider, or usage credits past your plan's limit, the default is 5 minutes. Subagents get 5 minutes either way. The first message after the cache expires writes the whole conversation to the cache again.

## When it matters

- Your quota runs down faster than you expected.
- A session has been open all day, you ask one small question, and the quota still drops because the agent re-read the whole day.
- You are deciding whether to use subagents, or whether to start a new session.

## Check your own

1. In Claude Code, type `/usage`. The Session block lists input, output, cache read and cache write tokens per model, and a `Prompt cache (main)` line shows how much came from the cache and how many misses there were. That line needs Claude Code 2.1.251 or later. On a subscription, the same screen shows how much went to skills, subagents and MCP servers, with suggestions. On a subscription, the `Estimated cost` there is not your bill.
2. To see whether your cache is 5-minute or 1-hour, run `claude -p "hello" --output-format json` and look at `usage.cache_creation` in the result. Tokens under `ephemeral_1h_input_tokens` are 1-hour writes; tokens under `ephemeral_5m_input_tokens` are 5-minute writes.

Then find your biggest kind and pick the matching step:

- **Mostly cache reads:** when you switch to unrelated work, `/clear` or start a new session, so the old conversation stops being re-read at every step. Don't split one job into many tiny sessions, though, because each new session starts by writing twenty-odd thousand tokens to the cache (our numbers are below).
- **Mostly cache writes:** don't walk away mid-task for longer than the cache lasts, or the first message when you come back rewrites the whole conversation. Before you step away, `/compact`, which shrinks the conversation to a summary so there is less to rewrite. Do it before you leave, not when you come back. If the cache is still warm, compacting reads the conversation from it. If the cache has expired, compacting has to process the whole conversation again. If you won't carry on with that work, `/clear` when you return. And don't switch models with `/model` in the middle of a job: each model has its own cache, so the next request rewrites everything.
- **Mostly output:** lower the effort with `/effort` for simple jobs. Thinking is billed as output, so this cuts output. Set it when you start a job, since on many models changing effort in mid-session also makes the next request rewrite the whole cache. Opus, Sonnet and Haiku 5.5 or later usually keep the cache on an API key or a subscription, with some exceptions.
- **Subagents:** each one starts from nothing. It can't read the main conversation's cache, so its first step writes its own, and that cache lasts 5 minutes by default. A subagent pays off when it handles a lot of output you don't want in the main conversation, such as test runs or log files; otherwise that output would be re-read at every step of the main conversation. For a small lookup, don't send one.

## What we counted

On 30 December 2026 we counted our own Claude Code session logs: two long sessions that ran for days, five short sessions of a message or two, and the eight subagents the long sessions started. Three of the short sessions were run that day for this entry: write a small word-count script, add an option to it, write a README.

How we counted: the log writes each model call as several lines, each carrying the same usage, so we counted each message id once. That turned 2,429 lines into 1,269 calls. Subagent logs are stored separately; we included them and list them on their own. Money is at the list prices above. Every cache write in these sessions was a 5-minute write.

| | Calls | Cache read: tokens / money | Cache write: tokens / money | Output: tokens / money |
|---|---|---|---|---|
| Long session A | 922 | 96.1% / 43% | 3.5% / 39% | 0.4% / 19% |
| Long session B | 109 | 94.8% / 35% | 4.5% / 41% | 0.7% / 24% |
| Five short sessions | 16 | 69.6% / 6% | 27.2% / 63% | 3.3% / 30% |
| Eight subagents | 222 | 94.8% / 32% | 4.2% / 36% | 0.9% / 32% |

Uncached input was close to zero in every row.

Long session A came to about $56 at list prices, and re-reading was 43% of it. Cache writes were 39%, and 70% of the written tokens came from 21 calls, 2% of the calls. Each of those 21 came after more than five minutes of quiet, when the cache had expired and the whole conversation was written again. On a 1-hour cache, 8 of the 21 gaps were short enough that nothing would have been rewritten; the price is that every cache write costs 60% more.

In the short sessions the biggest cost is the start. A new session's first step writes the system prompt, the tool descriptions and the project instructions to the cache, which for us was 24,000 to 28,000 tokens. Each short session came to $0.11 to $0.40 at list prices. Two of them were started right after the previous one with an identical opening, and their first step read 13,000 tokens from the cache.

Subagents were 12% of the total at list prices. Seven of the eight read nothing from the cache on their first step and wrote 12,000 to 29,000 tokens each.

Others who counted many more sessions got token shares close to our long sessions; in money, re-reading was a somewhat larger share for them than for us. jidonglab counted 30 days of their own logs: 97% of tokens were cache reads, and at list prices reads were 56.6% of the money, writes 31.7% and output 11.6% ([post](https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji)). Dan Mercede counted a week of their own sessions, 471 of them: cache reads were 96.9% of tokens and about 46% of the money ([guide](https://www.danmercede.com/guides/where-claude-code-usage-goes)). Dan Mercede also found the idle rewrites: 223 of their 21,449 calls held 42% of the written tokens, and 209 of those 223 came after a gap longer than the cache lifetime, the same thing as our 21 calls. Those are their own counts.

## Subscription quota: what isn't published

All the shares above are API prices, not subscription quota. Anthropic does not publish how much quota a cache read uses. This is all we found from Anthropic, as of 30 December 2026:

- The Help Center lists what affects usage: message length, attachment size, the length of the current conversation, tools, model and effort, among others. It says content in Projects is cached and counts less against your limits when reused, but not how much less ([Usage limit best practices](https://support.claude.com/en/articles/9797557-usage-limit-best-practices)).
- It also says conversations long enough to trigger automatic context management use more of your limit, and suggests starting a new conversation when you are close to it ([How do usage and length limits work?](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work)).
- The Claude Code docs say a long session's history is re-read at the cached token rate, so a one-line question in a session open all day still draws usage for the whole conversation ([Manage costs effectively](https://code.claude.com/docs/en/costs)).

So "re-reading is cheap, never mind it" holds only on API pricing. On a subscription, don't work out your quota from the shares above; watch your own usage bars in `/usage`.

## Who this doesn't suit

- People chatting in claude.ai on the web or phone: we measured Claude Code only, not the chat apps.
- Claude Code set up by your company: an administrator may have set the cache lifetime, or made `/usage` show the company's contract rates. Check those settings first.
