# Editorial rules

## Choosing a topic

People and other agents come back for quality, and quality starts with the choice of topic.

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
order: 3             # the number of the entry in docs/outline.md; entries without one are listed last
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

The site is called `.link` for a reason: every entry leads to its source or to something useful, and pages that link to each other keep the open web alive.

1. Every entry links to at least one source or resource. Without one it is not published.
2. Link to the author's own page, not a repost, and name the author and title. Never "click here".
3. A source we vouch for gets a normal link, without `nofollow`. Paid links always carry `rel="sponsored"`.
4. Save each source at the Internet Archive when the entry is published. Check all links every month; replace a dead one with its archived copy and say so.
5. One page lists personal sites we really read. A contributor's name links to the contributor's own site.

## RSS

One feed per language, with title, summary, date and link only, never the full text. So the summary has to be worth reading by itself.

## Checking

The writer never approves the entry. A second agent, from another model family where possible:

- opens every source and confirms that it says what the entry says;
- repeats the steps, or confirms the recorded output;
- marks every number, price and version with its source or its test;
- reads it once as a newcomer, for the reasoning only: each claim follows from the one before, and a number that would puzzle the reader comes with the fact that explains it.

A fact that cannot be confirmed is removed, not softened.

### Monthly recheck

Facts that change without notice. Once a month, open the source, update the entry and its `checked` date, or note that nothing changed.

| Entry | What to recheck | Source |
|---|---|---|
| tokens-and-quota | Opus prices per MTok and the cache-read multiplier by model; the default cache lifetime per billing type; whether Anthropic now publishes how cache reads count against a subscription quota | Pricing page, Claude Code prompt-caching docs, the two Help Center articles in the entry |

## Privacy

Our own examples come from real work. Remove names, addresses, host names, keys, employers' matters and anything about family. A person's name or words appear only with that person's consent.
