---
title: 什么是 agent：和聊天机器人差在哪
summary: 聊天机器人的做法是你问一句，它答一句；agent 会自己动手，看了结果再决定下一步，直到把事办完。
group: basics
order: 1
sources:
  - title: Building effective agents
    author: Erik S.、Barry Zhang（Anthropic）
    url: https://www.anthropic.com/engineering/building-effective-agents
    archive: https://web.archive.org/web/20261019054858/https://www.anthropic.com/engineering/building-effective-agents
  - title: Searching the web with ChatGPT
    author: OpenAI Help Center
    url: https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt
    archive: https://web.archive.org/web/20261030084628/https://help.openai.com/en/articles/9237897-chatgpt-search
tried:
  date: 2026-12-29
  with: Claude Code 2.1.353，模型 Claude Opus 5.5
  cost: 订阅内，这一次没有单独计量
checked: 2026-12-30
related: [context-window, check-done]
---

聊天机器人的做法是你问一句，它答一句。agent 会自己动手，做一步，看一眼结果，再决定下一步，直到把事办完，或者卡住了回来问你。

（agent 有人译成“智能体”或“代理”，本站直接叫 agent。）

## 差在哪

拿聊天机器人修一个报错，大致是这样：你把报错贴给它，它告诉你敲什么命令；你去敲，冒出新的报错，再贴回去。来回跑腿的是你。

agent 能自己执行命令、读写文件、打开网页。命令敲完，它自己读输出，不对就换个办法。跑腿的活它自己包了，你等着看结果就行。

不过区分这两者，看的是做事的方式，跟产品叫什么名字无关。如今的 ChatGPT 这类聊天产品也会自己上网搜索。OpenAI 的帮助文档说，你的问题需要最新信息时，ChatGPT 可能会自己去搜。同一个 app，这一问凭记忆回答，算聊天机器人；下一问自己上网搜了、看完结果再答，就有了 agent 的样子。

Anthropic 的两位工程师在《Building effective agents》里说得很清楚：agent 是由大模型自己决定流程、自己决定用哪些工具的系统；执行时，它每一步都要从环境里拿到真实结果（原文叫 ground truth，比如命令的输出），用来判断进展到哪了。也就是说，下一步怎么走由它自己定，每走一步还得看真实结果。

## 什么时候要紧

事先说不清要几步的活儿：查一个不知道原因的毛病，把一批文件按同一个规矩改一遍，弄清楚一件事的来龙去脉。这些活儿聊天机器人也能出主意，可每一步都得你来执行、你来转述结果。

只是问个概念、改一段文字，聊天机器人就够了。上面那篇文章也劝人先找最简单的办法，用不着 agent 就别上。

## 怎么判断手里的工具算不算

问三个问题：

1. 它能不能动手：执行命令、改文件、上网，而不只是给你一段文字？
2. 它能不能看到自己动手的结果？
3. 结果不对时，它会不会自己换办法，而不是等你转述？

三个都是“能”，就是 agent。Claude Code、Codex 这类在终端里跑的工具属于这一类。

## 我们的一个例子

2026 年 12 月 29 日，我们让 agent（Claude Code，模型 Claude Opus 5.5）把一篇文章存进少数派的草稿箱。发稿脚本先建草稿，再开一个浏览器给预览页截图。

脚本报错了：找不到浏览器，让先运行 `playwright install`（Playwright 是用程序操作浏览器的工具）。接下来 agent 自己做了这些事：

1. 头一次它只看了报错的结尾，没看清，又跑了一遍。这一跑，草稿箱里多了一篇重复的草稿。
2. 看清报错后，它判断是浏览器没装，不是稿子的问题。
3. 它去少数派查了自己的草稿列表，发现两篇一样的，删掉一篇。
4. 装好浏览器，用剩下那篇草稿的编号重跑，截图成功。它看了一遍截图，排版没走样，才交去审核。
5. 最后它改了脚本：先打印草稿编号，再截图。下次截图再失败，编号也不会丢，就不会再多建一篇。

这中间没有人插手。换成聊天机器人，每一步都得有人敲命令、贴结果。不过也得注意，第 1 步是它自己闯的祸。agent 会犯错，所以交给它的事得有办法查。

## 不适合谁

- 只想问问题、改改文字的人：聊天机器人更省事，也更便宜。
- 不愿让程序碰自己电脑上的文件和账号的人：agent 要动手，就得给它权限。
- 结果没法检查的事：它说做完了，你得能验，见[「它说“做完了”，怎么查」](/zh/check-done/)。
