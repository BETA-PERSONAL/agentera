---
title: token 与额度：你的钱花在哪里
summary: 长会话里，约 95% 的 token 是 agent 把整段对话重读一遍，按价钱算却只占四成左右；只问一两句的短会话里，最大的一笔是开头写缓存，占六成多。订阅额度怎么折算，官方没有公开。
group: basics
order: 4
sources:
  - title: Pricing
    author: Anthropic（Claude API 文档）
    url: https://platform.claude.com/docs/en/about-claude/pricing
    archive: https://web.archive.org/web/20261229210752/https://platform.claude.com/docs/en/about-claude/pricing
  - title: How Claude Code uses prompt caching
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/prompt-caching
    archive: https://web.archive.org/web/20261222161841/https://code.claude.com/docs/en/prompt-caching
  - title: Manage costs effectively
    author: Anthropic（Claude Code 文档）
    url: https://code.claude.com/docs/en/costs
    archive: https://web.archive.org/web/20261225070747/https://code.claude.com/docs/en/costs
  - title: Usage limit best practices
    author: Anthropic（帮助中心）
    url: https://support.claude.com/en/articles/9797557-usage-limit-best-practices
    archive: https://web.archive.org/web/20261227183511/https://support.claude.com/en/articles/9797557-usage-limit-best-practices
  - title: How do usage and length limits work?
    author: Anthropic（帮助中心）
    url: https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
    archive: https://web.archive.org/web/20261226102502/https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
  - title: "Claude Code Token Usage: 97% of 44.6B Tokens Were Cache Re-Reads"
    author: jidonglab（DEV Community）
    url: https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji
    archive: https://web.archive.org/web/20261108044814/https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji
  - title: Where Claude Code usage goes
    author: Dan Mercede
    url: https://www.danmercede.com/guides/where-claude-code-usage-goes
    archive: https://web.archive.org/web/20261026071832/https://www.danmercede.com/guides/where-claude-code-usage-goes
tried:
  date: 2026-12-30
  with: Claude Code 2.1.358；长会话用 Claude Opus 5.5，短会话用 Claude Opus 5.6
  cost: 为这篇新跑的三个短会话，按 API 标价约 0.4 美元；其余是本来就在跑的会话，只拿来数
checked: 2026-12-30
related: [context-window, what-is-an-agent]
---

简单说：agent 每走一步，都要把整段对话连同工具说明重新发给模型一遍。在长会话里，这种“重读”占了约 95% 的 token；可重读走缓存，单价很低，按价钱算只占四成左右，其余的钱花在写缓存和它自己写出来的字上。只问一两句的短会话不一样，最大的一笔是开头把系统提示和工具说明写进缓存，占了 63% 的钱，重读只占 6%。

下面的价格是 Anthropic API 的标价（2026 年 12 月 30 日查，Claude Opus 5.5 和 5.6 同价）。订阅（Pro、Max 这些）不按这个收钱，额度怎么扣也没有公开细则，最后一节专门说。

## 四种 token 的单价

token 是模型计量文字的单位，[上下文窗口](/zh/context-window/)那篇讲过。每次调用模型，用量分四类（每百万 token）：

| 类别 | 是什么 | 单价 |
|---|---|---|
| 缓存读取 | 之前发过、还在缓存里的部分，这次再读一遍 | $0.20 |
| 缓存写入 | 新内容，或缓存过期后只好重新存的部分 | $5（5 分钟缓存）或 $8（1 小时缓存） |
| 普通输入 | 不进缓存的输入 | $4 |
| 输出 | 它写出来的字，包括它的思考 | $20 |

同样一百万 token，写一次缓存是读一次的 25 到 40 倍，输出是 100 倍。所以 token 数的比例和钱的比例对不上。缓存读取的折扣因模型而异，是普通输入价的 2.5% 到 10%，换了模型要重新算。

缓存会过期。按 Claude Code 文档，用订阅且在额度以内时，主对话默认用 1 小时缓存；用 API key、云服务商，或者超出额度改用 usage credits 时，默认 5 分钟。子 agent 不论哪种都默认 5 分钟。过期以后的第一句话，要把整段对话重新写一遍缓存。

## 什么时候值得看

- 额度掉得比你想的快。
- 一个会话开了一整天，你只问了一句小问题，额度也掉了一截，因为它重读了一整天的对话。
- 你在想要不要派子 agent，要不要开新会话。

## 自己看一眼

1. 在 Claude Code 里输入 `/usage`。Session 一栏按模型列出 input、output、cache read、cache write 各多少；下面的 `Prompt cache (main)` 一行说缓存命中了多少、漏了几次，这一行要 Claude Code 2.1.251 或更新的版本才有。用订阅的话，同一页还列出技能、子 agent、MCP 服务器各占多少，并给出建议。订阅用户在这里看到的 `Estimated cost` 不是你的账单。
2. 想知道自己的缓存是 5 分钟还是 1 小时：运行 `claude -p "hello" --output-format json`，看结果里的 `usage.cache_creation`。数字记在 `ephemeral_1h_input_tokens` 下是 1 小时，记在 `ephemeral_5m_input_tokens` 下是 5 分钟。

然后看哪一类最大，挑对应的那条：

- **缓存读取多：** 换一件不相干的事，就 `/clear` 或开新会话，旧对话就不会每一步都被重读了。但一件事别拆成很多小会话，因为每个新会话开头都要先写两三万 token 的缓存，下面有我们的数字。
- **缓存写入多：** 干到一半别走开太久。超过缓存时长再回来，第一句话就要把整段对话重写一遍。要走开，走之前先 `/compact`，它把对话缩成摘要，回来要重写的就短了。别等回来再压缩：缓存还在时，压缩从缓存里读对话；缓存过期以后，它要把整段对话重新处理一遍。不需要接着干的，回来直接 `/clear`。也别在一件事做到一半时用 `/model` 换模型：每个模型的缓存各是各的，换了以后下一次请求整段重写。
- **输出多：** 简单的事用 `/effort` 把 effort 调低。思考按输出计价，调低减的是输出。在一件事开始时就定好：在很多模型上，中途改 effort 也会让下一次请求整段重写缓存；Opus、Sonnet、Haiku 5.5 及以后的模型，用 API key 或订阅时一般能保住缓存，但也有例外。
- **子 agent：** 每个子 agent 从零开始，读不到主对话的缓存，第一步就要写一遍自己的，缓存默认还只有 5 分钟。值得派的情况是它要处理一大堆你不想留在主对话里的输出，比如跑测试、翻日志，不然这些输出会在主对话里每一步都被重读。如果只是查个小东西，就别派了。

## 我们数的

2026 年 12 月 30 日，我们把自己的 Claude Code 会话记录数了一遍：两个跑了好几天的长会话，五个一两句话就结束的短会话，还有长会话派出的 8 个子 agent。五个短会话里有三个是当天为这篇新跑的：写一个数单词的小脚本，给它加一个选项，再写一份说明。

怎么数的：每次调用模型，记录里会写成好几行，每行都带着同一份用量，所以我们按消息 id 每次调用只算一次，2,429 行合并成 1,269 次调用。子 agent 的记录另存一处，我们算进去了，单独列出。价钱按上面的 API 标价算。我们这些会话的缓存写入全部是 5 分钟缓存。

| | 调用次数 | 缓存读取：token / 钱 | 缓存写入：token / 钱 | 输出：token / 钱 |
|---|---|---|---|---|
| 长会话 A | 922 | 96.1% / 43% | 3.5% / 39% | 0.4% / 19% |
| 长会话 B | 109 | 94.8% / 35% | 4.5% / 41% | 0.7% / 24% |
| 五个短会话合计 | 16 | 69.6% / 6% | 27.2% / 63% | 3.3% / 30% |
| 8 个子 agent 合计 | 222 | 94.8% / 32% | 4.2% / 36% | 0.9% / 32% |

普通输入在每一行都接近 0。

长会话 A 按标价约 56 美元，重读只占其中 43%。写缓存占 39%，而写缓存的 token 里有 70% 出自 21 次调用，只占调用次数的 2%。这 21 次，每一次前面都隔了 5 分钟以上没动静，缓存过期了，只好整段重写。要是用的是 1 小时缓存，其中 8 次隔得不到一小时，就不用重写；代价是平时每次写缓存贵六成。

短会话的钱主要花在开头。每个新会话第一步要把系统提示、工具说明、项目说明写进缓存，我们这边是 2.4 万到 2.8 万 token。五个短会话按标价每个 0.11 到 0.40 美元。其中两个是紧接着上一个开的，开头那段一模一样，第一步就从缓存里读到了 1.3 万 token。

子 agent 占全部标价的 12%。8 个里有 7 个第一步什么缓存也没读到，各自先写了 1.2 万到 2.9 万 token。

数得更多的人，token 比例和我们的长会话接近；按钱算，他们重读占的份额比我们高一些。jidonglab 数了自己 30 天的记录，97% 的 token 是缓存读取，按标价算读取占 56.6%、写入 31.7%、输出 11.6%（[原文](https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji)）。Dan Mercede 数了自己一周的 471 个会话，缓存读取占 token 的 96.9%、钱的约 46%（[原文](https://www.danmercede.com/guides/where-claude-code-usage-goes)）。Dan Mercede 也发现了空闲后重写：21,449 次调用里有 223 次大笔写缓存，占写入 token 的 42%，其中 209 次前面隔的时间超过了缓存时长，和我们那 21 次是一回事。这是他们各自的统计。

## 订阅额度里官方没说的部分

上面的百分比都是按 API 价格算的，不是订阅额度。订阅里一次缓存读取扣多少额度，Anthropic 没有公开。我们找到的官方说法只有这些（2026 年 12 月 30 日查）：

- 帮助中心说，影响额度的有消息长度、附件大小、当前对话的长度、工具、模型、effort 等；还说放进 Projects 的内容会缓存，再用时比新内容少算，没说少算多少（[Usage limit best practices](https://support.claude.com/en/articles/9797557-usage-limit-best-practices)）。
- 帮助中心还说，长到触发自动整理的对话会用掉更多额度，快到上限时可以开一个新对话（[How do usage and length limits work?](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work)）。
- Claude Code 文档说，长会话的历史按缓存价重读，所以在开了一整天的会话里问一句话，也要为整段对话付出用量（[Manage costs effectively](https://code.claude.com/docs/en/costs)）。

所以“重读便宜，不要紧”只在按 API 计价时成立。用订阅的话，别拿上面的百分比去推算额度，看 `/usage` 里你自己的额度条。

## 不适合谁

- 在 claude.ai 网页或手机上聊天的人：我们只量了 Claude Code，没量聊天那边。
- 公司统一配置的 Claude Code：管理员可能定了缓存时长，或者让 `/usage` 按公司的合同价显示，先看公司的设置。
