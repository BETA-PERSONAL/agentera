---
title: 上下文窗口：它为何聊着聊着就忘了
summary: 模型一次只能看到有限的文字；对话越长，早先的细节越容易被压缩、丢掉或看漏。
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

跟 AI 聊了大半天，它忽然问起你早上就已经交代过的事。这往往是因为对话太长，早先的内容被压缩、丢掉了，或者它已经记不准细节。

模型回答你时，能同时“看到”的文字有个上限，这就是上下文窗口。你们的整段对话、它读过的文件、跑命令的输出、它自己写过的回答，全算在里面。Anthropic 的文档把它比作模型的“工作记忆”，跟它训练时学过的海量资料是两回事。窗口快满了，早先的内容要么被压缩成摘要，要么直接被挤掉（文档提到，claude.ai 这类网页聊天界面可以按先进先出把最早的内容丢掉）。更麻烦的是，窗口远没满的时候，塞进去的 token（模型计量文字的单位）越多，它对细节的回忆和把握就越往下走，Anthropic 文档管这叫 context rot。短的一问一答用不着操心，可只要聊得久、读得多，这事就会找上门。

## 不能忘的，写进文件

所以，长期有效的规矩别只在聊天里说，写进项目里的文件才靠得住。Claude Code 是能在你电脑上读文件、跑命令的 AI 工具，这类能自己动手干活的叫 agent。它每次开工都会读项目里的 CLAUDE.md，别的工具多半用 AGENTS.md；Claude Code 的文档直说了，压缩时“早先的详细指令可能会丢”，得把它们放进 CLAUDE.md。

2026 年 12 月 29 日上午，我们碰上过一次。有个用 Claude Code 的 agent，从 27 日那次压缩后断断续续地改网页、发文章、查数据，到 29 日攒了约 22.3 万 token，快碰到我们自己设的上限（25.6 万，见文末）。Claude Code 把前面的内容压成一份约 1.26 万 token 的摘要，差不多十八比一，接着干活。

压完之后，摘要里留了做到哪、下一步做什么、哪些事不许碰，连“密钥只从文件读，不许出现在命令行和日志里”这样的规矩都原样留着；还有几行提示，说哪几个文件压之前读过但内容没带过来，要用得重读。另外，每次开工都会加载的规矩文件原封不动。我们 12 月 23 日定下的“每条帖子发出前要两道审批”就记在那里面，压缩前后照样管用。

摘要没写细的地方，它得自己查回来。接着发系列文章第二篇时，摘要记着要发到哪三个网站，至于上一篇具体是怎么发上去的，只写了一句“还得弄清楚”。它就回头去翻发稿脚本的说明和提交记录，弄明白了才动手。

## 几个平时能用的办法

换了不相干的事就开新对话，Claude Code 的文档说每个新会话都从一个空的上下文窗口开始。在 Claude Code 里输入 `/context`，能看见到底是什么在占地方。觉得快满了，可以自己先压缩，顺便告诉它重点留什么，比如 `/compact focus on the API changes`。要是发现它已经忘了某件事，别反复数落它，直接让它重读那个文件，或者把关键事实再说一遍。

文档说现在大多数 Claude 模型的窗口上限是 100 万 token，我们自己的工具有意设成它的四分之一，图的是省成本：模型每回应一次，都要把窗口里的内容从头读一遍，窗口短，它每走一步重读的对话就少，长会话里重读约占 95% 的 token、约四成的钱，具体见[token 与额度](/zh/tokens-and-quota/)。代价是压缩来得更勤，每压一次都可能丢细节。按我们自己的经验（文档没这么说），就算真攒到 100 万，实际用得上的也就是上一次压缩留下的摘要和最近几万 token。
