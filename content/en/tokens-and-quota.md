---
title: "Tokens and quota: where your money goes"
summary: In a long session, about 95% of the tokens are the agent re-reading the whole conversation, yet only about 40% of the money. In a short session of a message or two, the biggest part is the start, written to the cache. How a subscription quota counts any of this is not published.
topic: choose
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
checked: 2026-12-30
added: 2026-12-30
related: [context-window, what-is-an-agent]
---

Ask one small question in a session that has been open all day, and you still pay for the whole conversation. Every step an agent takes sends the entire history back to the model, tool descriptions included. In a long session, that re-reading makes up about 95% of the tokens. It looks alarming until you check the price: because the text comes from a cache, re-reading is cheap, so counted in money it is only about 40%. The rest goes on writing to the cache and on the text the agent writes itself. A short session of a message or two flips that picture. There, the start is the biggest cost, when the system prompt and tool descriptions get written to the cache. In our short sessions, that took 63% of the money, and re-reading was only 6%.

The prices below are for Claude Opus 5.5 and 5.6, which cost the same. We checked Anthropic's API list prices on 30 December 2026. A subscription such as Pro or Max is not billed this way, and Anthropic does not publish how tokens count against your quota. We will come back to that at the end.

## Prices for the four kinds of token

Models count text in units called tokens; the [context window](/en/context-window/) entry explains more about how they fit into a session. The cache is a temporary memory that stores text you have already sent so the model does not have to process it from scratch, and after a while it expires. Every call to the model is billed in four separate kinds, priced per million tokens:

| Kind | What it is | Price |
|---|---|---|
| Cache read | Text sent before and still in the cache, read again | $0.20 |
| Cache write | New text, or text stored again after the cache expired | $5 (5-minute cache) or $8 (1-hour cache) |
| Uncached input | Input that does not go through the cache | $4 |
| Output | What the model writes, its thinking included | $20 |

Look at the gap between those numbers. A million tokens written to the cache cost 25 to 40 times as much as a million read from it. A million tokens of output cost 100 times as much as a million read. That is why token shares and money shares look so different. A cache read costs 2.5% to 10% of the normal input price, depending on the model, so the sums shift when the model changes.

According to the Claude Code docs, on a subscription within its included usage, the main conversation gets a 1-hour cache by default. With an API key, a cloud provider, or usage credits past your plan's limit, the default is 5 minutes. Subagents get 5 minutes either way. The first message you send after the cache expires writes the whole conversation to the cache again. If your company set up Claude Code for you, an administrator may have set a different cache lifetime, so those defaults may not apply to you.

## Where the money goes

### Re-reading the conversation

Re-reading happens at every step the agent takes, not only when you send a message: the model takes in the whole conversation again from the cache. On a long session, it dominates the token count. Our two long sessions, A and B, were sessions of our own that ran for days (counted in the table below), and all our cache writes were 5-minute ones. Long session A came to about $56 at list prices, and 43% of that was re-reading.

Uncached input was close to zero in every session we checked.

Because re-reading grows with the length of the conversation, the way to spend less is to stop dragging old context around when you no longer need it. When you switch to unrelated work, use `/clear` or start a new session so the old conversation stops being re-read at every step. Do not split one single job into lots of tiny sessions, though. In our logs, each new session starts by writing twenty-odd thousand tokens to the cache, so starting over too often can cost you more in writes than you save in reads, though a session started right away with the same opening can reuse part of the start.

### Writing to the cache

A cache write happens whenever new text enters the conversation, or when the cache expires and the whole conversation has to be stored again. Every cache write in the sessions we logged was a 5-minute write.

In a short session, the start dominates. A new session's first step writes the system prompt, the tool descriptions and the project instructions to the cache. For us, that was 24,000 to 28,000 tokens. Each of our five short sessions came to $0.11 to $0.40 at list prices. Two of those sessions were started right after the previous one with an identical opening, and their first step read 13,000 tokens from the cache.

In long session A, most of the written tokens came from a handful of calls: 70% came from 21 calls, which is just 2% of the calls. Every single one of those 21 happened after more than five minutes of quiet, when the cache had expired and the whole conversation was written again. On a 1-hour cache, 8 of those 21 gaps were short enough that nothing would have been rewritten. The trade-off is that every cache write on a 1-hour cache costs 60% more.

To spend less on cache writes, do not walk away mid-task for longer than the cache lasts, or your first message back will rewrite the whole conversation. Before you step away, run `/compact`. That shrinks the conversation to a summary so there is less to rewrite later. Do it before you leave, not when you come back. If the cache is still warm, compacting reads the conversation from it. If the cache has already expired, compacting has to process the whole conversation again. If you know you will not carry on with that work, use `/clear` when you return instead. Also avoid switching models with `/model` in the middle of a job. Each model has its own cache, so the next request rewrites everything from scratch.

### What the agent writes

Output is the text the model generates itself, and it includes its thinking. At $20 per million tokens, it is the most expensive kind per token.

In our logs, output was always a tiny share of the tokens and a much bigger share of the money, as the table below shows.

If output is your biggest cost, lower the effort (how much the model thinks before it answers) with `/effort` for simple jobs. Since thinking is billed as output, lowering effort cuts the output count directly. Set it when you start a job, because on many models changing effort mid-session also makes the next request rewrite the whole cache. When you change effort on Opus, Sonnet and Haiku 5.5 or later, they usually keep the cache on an API key or a subscription, with some exceptions.

### Subagents

A subagent is a separate agent run spun off by the main session to handle a task. It starts from nothing and cannot read the main conversation's cache. Its first step writes its own cache, and that cache lasts 5 minutes by default even on a subscription.

In our logs, the eight subagents started by the long sessions accounted for 12% of the total cost at list prices. Seven of the eight read nothing from the cache on their first step and wrote 12,000 to 29,000 tokens each.

A subagent pays off when it handles a lot of output that you do not want sitting in the main conversation, such as test runs or log files. Otherwise, all that output would be re-read at every single step of the main conversation. For a small lookup, do not send one; the startup cost is not worth it.

## Our session logs

On 30 December 2026, we counted our own Claude Code session logs. We measured Claude Code only, not the claude.ai chat on web or phone. Our set included two long sessions that ran for days, five short sessions of a message or two, and the eight subagents that the long sessions started. Three of the short sessions were run that day for this entry: write a small word-count script, add an option to it, and write a README.

The log writes each model call as several lines, each carrying the same usage data, so we counted each message id once. That turned 2,429 lines into 1,269 calls. Subagent logs are stored separately; we included them and list them on their own row. All money figures use the list prices above.

| | Calls | Cache read: tokens / money | Cache write: tokens / money | Output: tokens / money |
|---|---|---|---|---|
| Long session A | 922 | 96.1% / 43% | 3.5% / 39% | 0.4% / 19% |
| Long session B | 109 | 94.8% / 35% | 4.5% / 41% | 0.7% / 24% |
| Five short sessions | 16 | 69.6% / 6% | 27.2% / 63% | 3.3% / 30% |
| Eight subagents | 222 | 94.8% / 32% | 4.2% / 36% | 0.9% / 32% |

Uncached input was close to zero in every row.

## What others found

Other people who counted far more sessions got token shares close to our long sessions. In money, re-reading was a somewhat larger share for them than it was for us. jidonglab counted 30 days of their own logs: 97% of tokens were cache reads, and at list prices reads were 56.6% of the money, writes 31.7% and output 11.6% ([post](https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji)). Dan Mercede counted a week of their own sessions, 471 of them: cache reads were 96.9% of tokens and about 46% of the money ([guide](https://www.danmercede.com/guides/where-claude-code-usage-goes)). Dan Mercede also spotted the idle rewrites: 223 of their 21,449 calls held 42% of the written tokens, and 209 of those 223 came after a gap longer than the cache lifetime, the same pattern we saw.

## How to check your own usage

In Claude Code, type `/usage`. The Session block lists input, output, cache read and cache write tokens per model, and a `Prompt cache (main)` line shows how much came from the cache and how many misses there were. That line needs Claude Code 2.1.251 or later. On a subscription, the same screen shows how much went to skills, subagents and MCP servers, along with suggestions, and the `Estimated cost` figure shown there is not your bill. In a company set-up, an administrator may have made `/usage` show the company's contract rates instead.

To see whether your cache is 5-minute or 1-hour, run `claude -p "hello" --output-format json` and look at `usage.cache_creation` in the result. Tokens under `ephemeral_1h_input_tokens` are 1-hour writes; tokens under `ephemeral_5m_input_tokens` are 5-minute writes.

Multiply each token count by its price before comparing, which gives API cost rather than subscription quota. Once you see which kind is your biggest share of the cost, you can match it to the steps above: `/clear` for unrelated work when reads pile up, `/compact` before stepping away when cache writes after a gap take over, `/effort` for simple jobs when output is high, and skipping subagents for small lookups.

## What Anthropic has not said about subscription quota

All the shares above are API prices, not subscription quota. Anthropic does not publish how much quota a cache read uses. As of 30 December 2026, this is all we found from Anthropic on the subject:

The Help Center lists what affects usage: message length, attachment size, the length of the current conversation, tools, model and effort, among others. It says content in Projects is cached and counts less against your limits when reused, but it does not say how much less ([Usage limit best practices](https://support.claude.com/en/articles/9797557-usage-limit-best-practices)).

It also says conversations long enough to trigger automatic context management use more of your limit, and it suggests starting a new conversation when you are close to it ([How do usage and length limits work?](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work)).

The Claude Code docs say a long session's history is re-read at the cached token rate, so a one-line question in a session open all day still draws usage for the whole conversation ([Manage costs effectively](https://code.claude.com/docs/en/costs)).

So don't assume re-reading is cheap on a subscription. Do not work out your quota from the money shares above; watch your own usage bars in `/usage`.
