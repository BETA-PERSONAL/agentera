---
title: token 与额度：你的钱花在哪里
summary: 长会话里，约 95% 的 token 是 agent 把整段对话重读一遍，按价钱算却只占四成左右；只问一两句的短会话里，最大的一笔是开头写缓存，占六成多。订阅额度怎么折算，官方没有公开。
topic: choose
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
checked: 2026-12-30
added: 2026-12-30
related: [context-window, what-is-an-agent]
---

在开了一整天的会话里问一个小问题，额度也会跟着掉一截。因为 agent 每走一步，都要把整段对话连同工具说明重新发给模型一遍。

这笔账先看单价。下面的价格是 Anthropic API 的标价，2026 年 12 月 30 日查的，Claude Opus 5.5 和 5.6 同价。如果你用的是 Pro、Max 这类订阅，账单当然不按这个扣，额度细则官方也没公开，那部分放在最后单独讲。下面聊的和数的都只是 Claude Code，网页或手机上的 claude.ai 聊天我们没量过。

## 四种 token 的单价

token 是模型计量文字的单位，[上下文窗口](/zh/context-window/)那篇讲过。每次调用模型，用量分成四类，下面是每百万 token 的价格：

| 类别 | 是什么 | 单价 |
|---|---|---|
| 缓存读取 | 之前发过、还在缓存里的部分，这次再读一遍 | $0.20 |
| 缓存写入 | 新内容，或缓存过期后只好重新存的部分 | $5（5 分钟缓存）或 $8（1 小时缓存） |
| 普通输入 | 不进缓存的输入 | $4 |
| 输出 | 它写出来的字，包括它的思考 | $20 |

把表里的数字拉到一起比，落差很大。同样一百万 token，写一次缓存是读一次的 25 到 40 倍，输出更是读一次的 100 倍。所以你看 token 数量的比例，和真正花钱的比例完全对不上。缓存读取的价钱只有普通输入价的 2.5% 到 10%，因模型而异，换模型要重新算。

再说缓存本身。服务端会把处理过的内容暂存一阵，下次开头相同就不用从头处理，过了时间就作废。按 Claude Code 的文档，用订阅且还在额度以内时，主对话默认用 1 小时缓存；用 API key、云服务商，或者超出额度改用 usage credits 时，默认 5 分钟。子 agent 不管走哪种方式，都默认 5 分钟。如果是公司统一配置的 Claude Code，管理员可能改了缓存时长，那得看公司的设置。一旦过期，你回来的第一句话，就要把整段对话重新写一遍缓存。

## 钱花在哪儿

开销分三类：重读、写缓存、它写的字。子 agent 的钱也由这三类组成，单独放在最后说。

### 重读

重读就是表格里的缓存读取，之前发给过模型、还留在缓存里的内容，这一步再读一遍。长会话里，它占了大约 95% 的 token。我们数到的两个长会话 A 和 B，是我们自己跑了好几天的两个会话（数法见后面的表，我们的缓存都是 5 分钟的），一个是 96.1%，一个是 94.8%。好在单价低，按 API 标价算，重读在长会话 A 里只占 43% 的钱，长会话 B 里占 35%。短会话就完全是另一回事了，只问一两句就结束的五个短会话，重读占了 69.6% 的 token，可只花掉 6% 的钱。

换了一件不相干的事，就敲 `/clear` 或者直接开个新会话，免得旧对话每一步都被拖着重读。不过也别走另一个极端，把同一件事拆成一堆小会话。每个新会话开头都要先把两三万 token 的东西写进缓存，反倒把钱花在了下面要说的写缓存上。

### 写缓存

新说的话、新读的文件，或者缓存过期以后不得不重新存一遍的内容，都算写缓存。它的单价高，所以在短会话里是大头。我们那五个短会话，开头要装入约 2.4 万到 2.8 万 token；缓存写入合计占 63% 的钱，主要是开头这笔。单个短会话按标价算 0.11 到 0.40 美元。其中两个是紧接着上一个开的，开头那段一模一样，第一步就直接从缓存里读到了 1.3 万 token。

在长会话里，写缓存最容易因为人走开而猛增。我们的长会话 A 按标价算约 56 美元，写缓存占了 39%。翻开记录看，写缓存的 token 里有 70% 都出自 21 次调用，而这 21 次只占总调用次数的 2%。每一次的前面，都隔了 5 分钟以上没动静，缓存过期了，只好整段重写。要是当时用的是 1 小时缓存（我们用的是 5 分钟），其中 8 次隔得不到一小时，就不用重写；但代价是平时每次写缓存都要贵六成。

要离开超过缓存时长（见上文，1 小时或 5 分钟），走之前先 `/compact`，它把对话缩成摘要，等你回来要重写的就短多了。别等回来再压缩：缓存还在的时候，压缩是从缓存里读对话；等缓存过期了再压缩，它得把整段对话重新处理一遍。不需要接着干的，回来直接 `/clear` 就好。另外，一件事做到一半别用 `/model` 换模型，每个模型的缓存各算各的，一换，下一次请求就整段重写。

### 它写的字

输出就是模型自己写出来的字，包括它思考的过程。在长会话里，它占的 token 少得可怜，不到 1%（长会话 A 是 0.4%，长会话 B 是 0.7%），但因为单价是重读的 100 倍，算起钱来长会话 A 占 19%，长会话 B 占 24%，短会话合计更是占了 30%。

想省输出，简单的事可以用 `/effort` 把 effort（让模型想多深的档位）调低。思考按输出计价，调低 effort 减掉的就是这部分输出。这件事最好在一开始就定好：在很多模型上，中途改 effort 也会让下一次请求整段重写缓存。Opus、Sonnet、Haiku 5.5 及以后的模型，用 API key 或订阅时一般能保住缓存，不过也有例外。

### 子 agent

派一个子 agent 出去干活，相当于另开了一个小帮手，但它从零开始，读不到主对话的缓存。第一步它就要写一遍自己的缓存，而且默认只有 5 分钟。我们那 8 个子 agent 合计起来，占了全部标价的 12%。8 个里面有 7 个第一步什么缓存也没读到，各自先写了 1.2 万到 2.9 万 token。按 token 算，它们也有 94.8% 是缓存读取，但按钱算，重读 32%、写缓存 36%、输出 32%，差不多是三分天下。

它要处理一大堆你不想留在主对话里的输出时，比如跑测试、翻日志，派子 agent 就划算，不然这些输出留在主对话里，之后每一步都要被重读。如果只是查一个小东西，就别派了，开头那笔写缓存划不来。

## 我们的记录表

上面提到的这些比例，都是 2026 年 12 月 30 日我们把自己的 Claude Code 会话记录数了一遍得出来的：两个跑了好几天的长会话，五个一两句话就结束的短会话，还有长会话派出的 8 个子 agent。五个短会话里，有三个是当天为了这篇文章新跑的，内容就是写一个数单词的小脚本、给它加一个选项、再写一份说明。

数的时候有个小坑。每次调用模型，记录里会写成好几行，每行都带着同一份用量，所以我们按消息 id 合并，每次调用只算一次，最后把 2,429 行合并成了 1,269 次调用。子 agent 的记录另存一处，我们也算进去了，单独列成一行。价钱都按前面的 API 标价算，我们这些会话的缓存写入全部是 5 分钟缓存。

| | 调用次数 | 缓存读取：token / 钱 | 缓存写入：token / 钱 | 输出：token / 钱 |
|---|---|---|---|---|
| 长会话 A | 922 | 96.1% / 43% | 3.5% / 39% | 0.4% / 19% |
| 长会话 B | 109 | 94.8% / 35% | 4.5% / 41% | 0.7% / 24% |
| 五个短会话合计 | 16 | 69.6% / 6% | 27.2% / 63% | 3.3% / 30% |
| 8 个子 agent 合计 | 222 | 94.8% / 32% | 4.2% / 36% | 0.9% / 32% |

普通输入在每一行都接近 0，表里就没单列。

## 别人数的结果

我们的样本不算大，再看看数得更多的人各自统计的结果。他们的 token 比例和我们的长会话挺接近，按钱算的话，他们重读占的份额比我们高一些。jidonglab 数了自己 30 天的记录，97% 的 token 是缓存读取，按标价算读取占 56.6%、写入 31.7%、输出 11.6%（[原文](https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji)）。Dan Mercede 数了自己一周的 471 个会话，缓存读取占 token 的 96.9%、钱的约 46%（[原文](https://www.danmercede.com/guides/where-claude-code-usage-goes)）。Dan Mercede 同样发现了空闲后重写这件事：21,449 次调用里有 223 次大笔写缓存，占了写入 token 的 42%，其中 209 次前面隔的时间超过了缓存时长，和我们那 21 次是一回事。

## 自己怎么查

在自己的 Claude Code 里敲 `/usage` 就能看。Session 一栏会按模型列出 input、output、cache read、cache write 各是多少；下面的 `Prompt cache (main)` 一行会说缓存命中了多少、漏了几次，不过这一行需要 Claude Code 2.1.251 或更新的版本才有。如果你是订阅用户，同一页还会列出技能、子 agent、MCP 服务器各占多少，并给出建议。有一点容易看错：订阅用户在这里看到的 `Estimated cost` 不是你的账单。如果是公司统一配的，管理员也可能让 `/usage` 按公司的合同价显示。

想知道自己的缓存到底是 5 分钟还是 1 小时，可以在命令行跑一下：

`claude -p "hello" --output-format json`

看返回结果里的 `usage.cache_creation`。如果数字记在 `ephemeral_1h_input_tokens` 下，就是 1 小时；记在 `ephemeral_5m_input_tokens` 下，就是 5 分钟。查完再对照前面的三类开销，把 token 数乘上单价再比，哪一类最大，就从哪一类省。

## 订阅额度里官方没说的部分

前面按钱算的百分比，都是拿 API 标价算出来的。订阅里一次缓存读取到底扣多少额度，Anthropic 并没有公开。截至 2026 年 12 月 30 日，我们能查到的官方说法只有这些：

帮助中心说，影响额度的有消息长度、附件大小、当前对话的长度、工具、模型、effort 等；还说放进 Projects 的内容会缓存，再用时比新内容少算，但没说少算多少（[Usage limit best practices](https://support.claude.com/en/articles/9797557-usage-limit-best-practices)）。帮助中心另一篇说，长到触发自动整理的对话会用掉更多额度，快到上限时可以开一个新对话（[How do usage and length limits work?](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work)）。Claude Code 文档则说，长会话的历史按缓存价重读，所以在开了一整天的会话里问一句话，也要为整段对话付出用量（[Manage costs effectively](https://code.claude.com/docs/en/costs)）。

所以重读便宜，说的是 API 的价钱，放到订阅里未必。别拿前面的百分比去推算订阅额度，直接看 `/usage` 里的额度条更实在。
