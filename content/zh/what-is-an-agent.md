---
title: "什么是 agent：和聊天机器人差在哪"
summary: "聊天机器人是你问一句，它答一句。agent 是你给它一个目标，它自己动手，看了结果再走下一步，直到办完，或者卡住了来问你。"
topic: understand
picks:
  - heading: "先读这一篇"
    items: [willison-agent-definition]
  - heading: "不写代码，想看它能干什么"
    items: [mollick-claude-code-what-comes-next, yurenzhe-claude-code-assistant]
  - heading: "会写代码，想看里面是什么"
    items: [ball-how-to-build-an-agent]
  - heading: "正在想要不要用 agent"
    items: [anthropic-building-effective-agents]
checked: 2026-12-31
added: 2026-12-30
related: [context-window, check-done]
---

上面五篇我们都从头读过。时间不多，只读第一篇就行。

## 他们的说法不一样，听谁的

拿“会上网搜索的聊天机器人”来试试：

- 按 Willison 的说法，搜索就是一种“工具”（模型能调用的功能）。它为了回答你一轮轮地搜，算 agent。
- 按 Ball 写下的定义，agent 得能改动对话以外的东西，只搜不改就不算。不过那个程序刚会读文件、还不会改时，文中就已经叫它 agent 了，这条线别抠得太死。
- 按 Anthropic 的说法，要看搜什么、搜几次由谁决定。模型自己决定就算，代码事先写死就不算。

平时用 Willison 那句就够了：为了一个目标，反复使用工具。真要把文件和账号交给它时，记住它能改你的东西，并照 Mollick 的提醒做：先备份，给它一个专用文件夹，丢不起的东西别让它碰。
