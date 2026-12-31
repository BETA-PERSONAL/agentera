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
worth: "Even if you do not code, you can read up through the \"A First Tool\" section. Ball explains a tool as a simple deal between you and the model: \"in the following conversation, wink if you want me to raise my arm\"."
watch: "The code uses Claude 3.7 Sonnet, retired in February 2026, so it fails until you swap in a current model. The agent edits files without asking, so run it in a practice folder. The post is on the site of Amp, a product Ball's team builds."
checked: 2026-12-31
---

In under 400 lines of Go, Thorsten Ball builds a code-editing agent starting from an empty file. By the end, there turns out to be no secret, or in Ball's words, it is "an LLM, a loop, and enough tokens".
