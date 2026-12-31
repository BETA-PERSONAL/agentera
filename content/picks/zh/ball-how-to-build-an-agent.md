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
summary: "跟着作者从空文件写到一个能改代码的 agent，看它到底有没有玄机。"
checked: 2026-12-31
---

不到 400 行 Go 代码，从空文件写到一个能改代码的 agent。读完你就知道里面没什么玄机，用原文的话说，就是“an LLM, a loop, and enough tokens”：一个大模型、一个循环，再加足够多的 token（模型读写文字的计量单位）。不写代码的人也可以从开头一直读完“A First Tool”那一节，文中把工具讲成你和模型的约定，好比对它说：“你想让我举手，就眨一下眼。”

想跟着做，先换个模型：代码里的 Claude 3.7 Sonnet 已在 2026 年 2 月退役，照抄会报错。这个程序改文件前也不会问你，请在专门的练习文件夹里跑。文章发在作者团队的产品 Amp 的网站上。
