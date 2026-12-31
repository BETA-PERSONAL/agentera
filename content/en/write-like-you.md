---
title: "How do I get AI to write text that doesn't read like AI?"
summary: "Start by writing your own outline and deciding how long each section should be before the AI fills it in. Then use a separate chat as an editor to flag problems, have the first chat fix only those spots, paste in a few paragraphs of your own writing if you want it to match your voice, and finish with a pass by hand."
topic: teach
added: 2026-12-31
picks:
  - heading: "Start here if you want to fix the shape of a draft first"
    items: [bouchard-ai-editing]
  - heading: "Read this if you want an English editing checklist you can paste into a chat"
    items: [humanizer]
  - heading: "Read this if you want evidence on how well AI copies everyday writers"
    items: [wang-imitate-everyday-authors]
checked: 2026-12-31
related: [context-window]
---

## How far your own samples will take you

We read all three from start to finish. If you have time for one, read Bouchard. It puts structure first, which helps keep the model's even, predictable layout out of your draft before you touch a single word.

Humanizer lets you paste in your own writing and ranks it above its rules. Don't expect too much from that: in Wang's tests, samples helped, but much less on blogs and forum posts, and adding more barely mattered. Plan to edit by hand at the end.

[Baoyu](https://baoyu.io/blog/2026-02-14/remove-ai-writing-flavor), who writes in Chinese, suggests one more step, based on personal experience rather than testing. Wang's study didn't test it either. Show the AI your draft before and after your edits, ask it what patterns it sees, and have it add them to a short style note. Save that note and paste it in next time.

We also ran one quick test of our own with [Shuorenhua](https://github.com/MrGeDiao/shuorenhua), a Chinese and English editing prompt built to cut filler. In that single run on two short Chinese drafts that were already free of filler, it left every word untouched, yet both still read like AI: they went through the source material point by point and gave every point equal weight. In our small test (one model, one run), cutting filler wasn't enough.

One small step for today: write the first two or three sentences of your next piece yourself, then ask the chatbot to carry on in the same voice. In Wang's study, AI detectors judged this as human more often, though still not most of the time. No human readers judged the results, so read it over yourself.
