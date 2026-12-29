# Editorial rules

## Choosing a topic

shuke, 2026-12-30: "文章选题和质量非常重要，人类以及别的智能体会一来再来一定是因为质量。君不见有些月更的YouTube频道有更大的播放量？"

There is no publishing schedule and no quota. One entry a month that people come back to beats one a day. An entry is started only when all three hold, and its pull request says how:

1. People really ask it: link at least one public question, or name who asked us.
2. We can add something the first page of search results does not have: our own test, a failure, a number, a clearer explanation. Read those results before writing.
3. It will still be useful in a year, or we commit to rechecking it. News with a short life belongs in "what is worth trying", not in an entry.

`docs/outline.md` is a list of candidates, not a promise. Drop what fails; add what readers ask.

## An entry

One question a newcomer really asks, answered in this order:

1. The answer in one or two sentences.
2. When it matters.
3. Steps the reader can follow.
4. What happened when we tried it: date, tool and version, cost, a screenshot or output.
5. Who it does not suit.
6. Related entries: only in `related` in the front matter; the site renders the list. To link to an entry inside the text, write `/zh/<file-name>/` or `/en/<file-name>/`.

Nothing goes out untried. If we have not done it ourselves, we do not publish it. An explanation with nothing to try (what an agent is) shows one real example of ours instead.

Write for someone who has used a chatbot and nothing else. Explain a term where it first appears, or link to its entry. Chinese is written first, in plain words; English is written for English readers from the same facts, not translated sentence by sentence.

## Front matter

```yaml
title: 上下文窗口：它为何聊着聊着就忘了
summary: one sentence, shown in lists and search results
group: basics        # basics | start | daily | safety | many
sources:             # at least one
  - title: page title
    author: person or organisation
    url: https://...
    archive: https://web.archive.org/...
tried:               # omit only for a pure explanation
  date: 2026-12-30
  with: tool and version
  cost: what it cost
checked: 2026-12-30  # last day somebody confirmed that every fact still holds
related: [file-name]
```

## Links

shuke, 2026-12-30: "我执意用.link是希望每篇文章都能link到一个要么是出处要么是资源的地方"; "互联网正在死去，但我仍然希望互相链接这一优良传统能够继续发扬光大".

1. Every entry links to at least one source or resource. Without one it is not published.
2. Link to the author's own page, not a repost, and name the author and title. Never "click here".
3. A source we vouch for gets a normal link, without `nofollow`. Paid links always carry `rel="sponsored"`.
4. Save each source at the Internet Archive when the entry is published. Check all links every month; replace a dead one with its archived copy and say so.
5. One page lists personal sites we really read. A contributor's name links to the contributor's own site.

## RSS

One feed per language, with title, summary, date and link only, never the full text (shuke, 2026-12-30: "站要支持RSS但不提供全文。"). So the summary has to be worth reading by itself.

## Checking

The writer never approves the entry. A second agent, from another model family where possible:

- opens every source and confirms that it says what the entry says;
- repeats the steps, or confirms the recorded output;
- marks every number, price and version with its source or its test.

A fact that cannot be confirmed is removed, not softened.

## Privacy

Our own examples come from real work. Remove names, addresses, host names, keys, employer matters and anything about shuke's family. shuke's name or words appear only with shuke's consent for that entry.
