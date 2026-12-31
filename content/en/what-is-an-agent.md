---
title: "What is an agent, and how is it different from a chatbot?"
summary: "With a chatbot, you ask a question and get one answer back. With an agent, you give it a goal, and it takes actions on its own, checks the results, and keeps going until the job is done or it gets stuck and asks you."
topic: understand
picks:
  - heading: "Read this one first"
    items: [willison-agent-definition]
  - heading: "You do not write code and want to see what it can do"
    items: [mollick-claude-code-what-comes-next]
  - heading: "You write code and want to see inside"
    items: [ball-how-to-build-an-agent]
  - heading: "You wonder whether you need an agent"
    items: [anthropic-building-effective-agents]
checked: 2026-12-31
added: 2026-12-30
related: [context-window, check-done]
---

We read all four from start to finish. If you have time for only one, read Willison.

## The definitions differ. Which should you use?

Try each definition on a chatbot that searches the web:

- By Willison's definition, search is a "tool" (something the model can use), so a bot that searches again and again to answer you is an agent.
- Ball's stated definition requires the ability to change something outside the conversation, so a bot that only searches does not count. Yet Ball already calls the program a "tool-using agent" when all it can do is read a file, so do not hold that line too strictly.
- By Anthropic's definition, it depends on who decides what to search and how many times. If the model decides, it counts; if the code fixed it in advance, it does not.

For everyday talk, Willison's line is enough: tools in a loop to achieve a goal. Before you hand an agent your files or accounts, remember that it can change them, and follow Mollick's advice: "make backups, use a dedicated folder, and don't give it access to anything you can't afford to lose."
