---
title: 上下文窗口：它为何聊着聊着就忘了
summary: 模型一次只能看到有限的文字；对话越长，早先的细节越容易被压缩、丢掉或看漏。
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
  with: Claude Code 2.1.353，模型 Claude Opus 5.5
  cost: 订阅内，没有单独计量
checked: 2026-12-30
related: [what-is-an-agent, check-done]
---

模型回答你的时候，能“看到”的文字有个上限，这就是上下文窗口：你们的整段对话、它读过的文件、命令的输出、它自己的回答，全算在里面。快满了，早先的内容就得压缩成摘要，或者干脆丢掉；而且远没满的时候，内容越多，它对其中细节的把握也越差。

Anthropic 的文档把上下文窗口比作模型的“工作记忆”，跟它训练时学过的海量资料是两回事。文档还说得很直白：内容不是越多越好，token（模型计量文字的单位）越多，准确度和回忆能力越往下走，这叫 context rot。

## 什么时候要紧

- 一个对话聊了很久，它开始问你早就说过的事，或者把前面定好的规矩忘了。
- 让 agent 干一件长活儿，读了一堆文件、跑了一堆命令。这些输出都在占地方。
- 网页上的聊天窗口，有的会按“先进先出”把最早的内容挤掉（Anthropic 的文档提到 claude.ai 这类界面可以这样管理）。

窗口本身不小，文档说现在大多数 Claude 模型是 100 万 token。我们给自己的工具设的是 25.6 万 token 的窗口，这是我们的设置，不是模型的上限。就这样，干长活的 agent 也装得满：12 月 23 日到 30 日这八天，我们一个 agent 的对话压缩了五次。

## 怎么办

1. 一件事开一个对话。换了不相干的事，就开新会话：Claude Code 的文档说，每个新会话都从一个空的上下文窗口开始。
2. 长期有效的规矩写进文件，别只在聊天里说。Claude Code 每次开工都会读项目里的 CLAUDE.md（别的工具多用 AGENTS.md）；文档原话是，压缩时“早先的详细指令可能会丢”，所以要把它们放进 CLAUDE.md。
3. 在 Claude Code 里输入 `/context`，看看是什么在占地方。
4. 快满了，可以自己先压缩，并告诉它重点留什么，比如 `/compact focus on the API changes`。
5. 发现它忘了，别反复数落它。让它重新读一遍那个文件，或者把关键的事实再说一遍。

## 我们碰上的一次

2026 年 12 月 29 日，我们的一个 agent（Claude Code，模型 Claude Opus 5.5）连着干了很久：改网页、发文章、查数据。对话攒到约 22.3 万 token，装不下了，Claude Code 把前面的内容压缩成一份约 1.26 万 token 的摘要，差不多十八比一，接着干。

压缩之后，它手里是这样一些东西：

- 一份摘要：做到哪了、下一步做什么、哪些事不许碰。摘要写得挺细，连“密钥只从文件读，不许出现在命令行和日志里”这样的规矩都原样留着。
- 几行提示：某几个文件压缩前读过，内容没带过来，要用就再读一遍。
- 每次开工都会加载的规矩文件，原封不动。我们 12 月 23 日定下的规矩“每条帖子发出前要两道审批”就记在这类文件里，所以压缩前后都照样管用。

它接着往下干，要发系列文章的第二篇。摘要里记着发到哪三个网站，可上一篇具体是怎么发上去的，摘要只写了一句“还得弄清楚”。它就回头去翻发稿脚本的说明和提交记录，弄明白了才动手。

这件事给我们的教训就是第 2 步：真正不能忘的，放在文件里，不要指望对话记得。

## 不适合谁

- 一问一答的短对话用不着操这个心，窗口远远没满。
- 如果你要它一次读完一整本书再逐字引用，窗口再大也悬：内容越多，细节越容易看漏。分段读、分段问更靠得住。
