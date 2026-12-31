---
title: "How to Build an Agent"
author: "Thorsten Ball"
url: https://ampcode.com/notes/how-to-build-an-agent
archive: https://web.archive.org/web/20261221212110/https://ampcode.com/notes/how-to-build-an-agent
language: en
published: 2025-04
topic: build
level: coder
kind: guide
added: 2026-12-31
summary: "Follow along from an empty file to a code-editing agent, and see how little is inside."
checked: 2026-12-31
---

In under 400 lines of Go, Thorsten Ball builds a code-editing agent starting from an empty file. By the end, there turns out to be no secret, or in Ball's words, it is "an LLM, a loop, and enough tokens". If you do not code, read up through the "A First Tool" section, where Ball explains a tool as a simple deal between you and the model: "in the following conversation, wink if you want me to raise my arm".

The code uses Claude 3.7 Sonnet, retired in February 2026, so swap in a current model before you run it. The agent edits files without asking, so give it a practice folder. The post is on the site of Amp, a product Ball's team builds.
