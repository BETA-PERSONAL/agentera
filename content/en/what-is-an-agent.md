---
title: "What is an agent, and how is it different from a chatbot?"
summary: A chatbot answers what you ask; an agent acts, looks at what happened, and decides its next step until the job is done.
group: basics
order: 1
sources:
  - title: Building effective agents
    author: Erik S. and Barry Zhang (Anthropic)
    url: https://www.anthropic.com/engineering/building-effective-agents
    archive: https://web.archive.org/web/20261019054858/https://www.anthropic.com/engineering/building-effective-agents
  - title: Searching the web with ChatGPT
    author: OpenAI Help Center
    url: https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt
    archive: https://web.archive.org/web/20261030084628/https://help.openai.com/en/articles/9237897-chatgpt-search
tried:
  date: 2026-12-29
  with: Claude Code 2.1.353, model Claude Opus 5.5
  cost: part of a subscription; this run was not metered on its own
checked: 2026-12-30
related: [context-window, check-done]
---

A chatbot answers you, while an agent does the work by taking a step, looking at the result, and picking the next step itself until the job is done or it gets stuck and asks you.

## The difference

If you fix an error with a chatbot, you paste the error, it tells you which command to run, you run it, a new error appears, and you paste that back. You end up doing all the back and forth yourself.

An agent can run commands, read and write files, and open web pages on its own. It runs the command, reads the output, and tries something else if the output is wrong, so you only have to look at the outcome.

This depends on how a tool is working, and one product can work both ways. Chat apps like ChatGPT now search the web on their own. OpenAI's help pages say ChatGPT "may search the web automatically when your question would benefit from current information." So the same app can answer one question from memory, like a chatbot, and on the next go off, search, read what it found and answer from that, which is how an agent works.

Anthropic's engineers put it well in "Building effective agents": agents are "systems where LLMs dynamically direct their own processes and tool usage" (an LLM is the language model behind the tool), and while working an agent needs "ground truth" from its environment at each step, such as the output of a command, to judge its progress. In short, it chooses its next step, and every step is checked against what actually happened.

## When it matters

It matters for jobs where nobody can say in advance how many steps they take, like tracking down a bug with an unknown cause, applying the same change across a pile of files, or finding out what really happened. A chatbot can suggest ideas for these, but you carry out every step and report every result.

If you only want a concept explained or a paragraph reworded, a chatbot is enough. The same article advises starting with the simplest thing that works and skipping agents when you don't need one.

## How to tell whether your tool is one

Ask:

1. Can it act (run a command, change a file, go online), or does it only give you text?
2. Can it see the result of what it did?
3. When the result is wrong, does it try another way without waiting for you to describe the failure?

If the answer is yes to all of them, it is an agent. Tools that run in a terminal, such as Claude Code and Codex, are agents in this sense.

## One of ours

On 29 December 2026 we asked an agent (Claude Code, Claude Opus 5.5) to save an article as a draft on a Chinese publishing site. Our script creates the draft, then opens a browser to screenshot the preview.

The script failed because no browser was installed, and Playwright, the library that drives the browser, said to run `playwright install`. Here is what the agent did next on its own:

1. It read only the tail of the error the first time and ran the script again. That second run created a duplicate draft.
2. Reading the error properly, it worked out that the browser was missing and the article was fine.
3. It listed its drafts on the site, found the two copies, and deleted one.
4. It installed the browser, reran the script against the remaining draft's number, and got the screenshot. It looked at the screenshot, saw the layout was intact, and only then sent it for review.
5. Finally it changed the script to print the draft number before taking the screenshot, so a failed screenshot can no longer lose the number and lead to a second draft.

Nobody stepped in. With a chatbot, a person would have run every command and pasted every result. In step 1, though, the agent caused that mess itself. Agents make mistakes, so you need a way to check their work.

## Who it does not suit

- People who only want questions answered or text edited: a chatbot is simpler and cheaper.
- People who do not want a program touching their files and accounts: an agent can only act if you give it permission.
- Work whose result you cannot check: when it says "done", you need a way to verify it. See [It says it's done. How do you check?](/en/check-done/)
