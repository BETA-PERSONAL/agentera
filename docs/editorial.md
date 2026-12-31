# Editorial rules

Agentera picks before it writes. For most questions somebody has already written a good answer. Our work is to find it, read it in full, say who should read it and what to watch out for, and send the reader there. We write an entry of our own only when nobody answers the question well, or when we have our own test or measurement to report.

## Choosing a topic

People and other agents come back for quality, and quality starts with the choice of topic.

There is no publishing schedule and no quota. One entry a month that people come back to beats one a day. An entry is started only when all three hold, and its pull request says how:

1. People really ask it: link at least one public question, or name who asked us.
2. We can add something the first page of search results does not have. Usually that is the choice itself: the few articles worth the reader's time among many that are not. For an entry of our own it is a test, a failure, a number, a clearer explanation. Read those results first.
3. It will still be useful in a year, or we commit to rechecking it. News with a short life belongs in "what is worth trying", not in an entry.

`docs/outline.md` is a list of candidates, not a promise. Drop what fails; add what readers ask. Where a page belongs and how pages and picks are ordered: [organisation.md](organisation.md).

## No fixed shape

A page takes the shape of what it has to say. One starts with something that happened, another with a number or somebody's sentence; one is three paragraphs long, another needs a table. Pages that all have the same parts in the same order read like filled-in forms, however good each one is.

So the lists below say what the reader must not miss. They are for the reviewer to check, not headings to fill in or an order to follow. Something that has nothing to say is left out. Only the small line of facts (author, date, sources, the day we checked) looks the same everywhere, because people look things up in it.

Before a page goes out, read it next to the last three. If two of them open, turn or end the same way, change one.

## A page of picks

One question a newcomer really asks. The reader must not miss:

- the answer, early enough that a reader in a hurry can stop there;
- three to five picks, seven at most, and which one to read if the reader reads only one;
- where the picks disagree, if they do, and what we advise.

### Choosing a pick

- Read it from beginning to end. Nothing is recommended from its title, its abstract or somebody else's summary.
- Prefer the author who did the thing over the one who reports it. Link the original, not a repost; when we found it through somebody's newsletter or list, name them.
- Leave out an article that sells its own product as the answer, repeats others, or has code or steps that do not do what it says. Fewer than three good picks is fine; padding is not.
- For Chinese readers a good English article with a Chinese note is welcome. Link a translation if there is a faithful one, and say what it lacks.
- Work by somebody we know meets the same bar as anybody's. If we have an interest in the work or its product, the pick says so.

### The note on a pick

A paragraph or two, the way a friend who has read the article would tell you about it. Somewhere in it the reader learns:

- what it is, and something the title does not tell; the section to read, if one part is enough;
- what is outdated, one-sided or wrong, and what the author has at stake. Say it where it comes up, not as a closing warning. If there is nothing to warn about, do not look for something.

A note is a judgement, not only a summary: if it could be written without reading the article, it is not finished. The `summary` in the front matter is one line for lists: what the reader gets from the article.

### Other people's work

- The note is in our own words. Quote a sentence or two at most, marked as a quotation and named; the same holds in search results.
- Never publish the full text, a long excerpt, or our own translation of an article, unless its licence or its author allows exactly that, on pages with advertising too.
- No article text is committed to this repository.
- An author who does not want to be listed is removed on request.

## An entry of our own

One question a newcomer really asks. The reader must not miss the answer, what to do about it, and where our advice stops being true. Where these go, and whether they get a heading, follows from the material.

Related entries go only in `related` in the front matter; the site renders the list. To link to an entry inside the text, write `/zh/<file-name>/` or `/en/<file-name>/`.

Nothing of our own goes out untried. If we have not done it ourselves, we do not publish it as our advice. An explanation with nothing to try (what an agent is) shows one real example of ours instead. Include a version or date in the text only when the reader needs it.

Write for someone who has used a chatbot and nothing else. Explain a term where it first appears, or link to its entry. Chinese is written first, in plain words; English is written for English readers from the same facts, not translated sentence by sentence.

## Front matter

An entry:

```yaml
title: 上下文窗口：它为何聊着聊着就忘了
summary: one sentence, shown in lists and search results
topic: understand    # one of the twelve topics of content/topics.json
sources:             # at least one, unless the entry has picks
  - title: page title
    author: person or organisation
    url: https://...
    archive: https://web.archive.org/...
picks:               # the works the entry recommends, in groups
  - heading: the group of picks
    items: [file-name-of-a-pick]
checked: 2026-12-30  # last day somebody confirmed that every fact still holds
added: 2026-12-30    # the day the entry was added to the site
related: [file-name]
```

An entry needs at least one source or at least one pick. A group of picks
with nothing in it recommends nothing, so it does not count as a pick of the
entry. A pick of an entry is a file of `content/picks/<language>/<file-name>.md`:

```yaml
title: the title of the work
author: person or organisation
url: https://...      # the work itself
archive: https://web.archive.org/...
language: en          # zh | en — the language of the work, not of the note
published: 2026-12   # the month the work was published
topic: understand    # one of the twelve topics of content/topics.json
level: user          # anyone | user | coder — the reader the note is written for
kind: guide          # explainer | guide | case | test | opinion | reference
summary: one line for lists, what the reader gets from the work
checked: 2026-12-30  # last day somebody confirmed that every fact still holds
added: 2026-12-30    # the day the pick was added to the site
minutes: 18          # optional, how long the work takes to read
translation:         # optional, a faithful translation of the work
  by: the translator
  url: https://...
stake: our own interest in the work, shown to the reader   # optional
```

The folder of a pick is the language of the note: the reader of that language.
The `language` field is the language of the work itself; the two are
independent, and a Chinese note on an English work is the ordinary case. The
same file name in both folders is the same work, with a note for each
audience.

The fields without `optional` are required, and so is the note itself. The
build refuses a pick that misses one, a pick whose language or month is
written wrongly, an entry that names a pick that does not exist in its own
language, the same pick twice in one entry, and an entry with neither
sources nor picks. Every refusal names the file and the field.

The build refuses, too:

- a page or a pick of a topic that is not one of the twelve, a pick of a
  `level` or a `kind` that is not one we know;
- a page or a pick without the day it was added;
- a page that names more than seven picks;
- a topic that puts more than five pages in front, or a "start here" page
  that is not a page of that topic;
- the same address twice in one language;
- an entry named `topic`, because the topic pages have that name.

The topics themselves are written down in `content/topics.json`: the name of
each topic in both languages, one line that says what it holds, and the
pages it puts in front. The build reads that file, and a broken one stops
the build.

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

The writer never approves the page. A second agent, from another model family where possible:

- reads every pick in full and confirms that the note is true and fair to the author;
- opens every source and confirms that it says what the entry says;
- repeats the steps, or confirms the recorded output;
- marks every number, price and version with its source or its test;
- reads it next to the last three pages and says where they open, turn or end the same way;
- reads it once as a newcomer, for the reasoning only: each claim follows from the one before, and a number that would puzzle the reader comes with the fact that explains it.

A fact that cannot be confirmed is removed, not softened.

### Monthly recheck

Picks: a machine opens each original once a month. If it has changed, read it again and correct the note; if it is gone, link the archived copy and say so.

Facts that change without notice: open the source, update the entry and its `checked` date, or note that nothing changed.

| Entry | What to recheck | Source |
|---|---|---|
| tokens-and-quota | Opus prices per MTok and the cache-read multiplier by model; the default cache lifetime per billing type; whether Anthropic now publishes how cache reads count against a subscription quota | Pricing page, Claude Code prompt-caching docs, the two Help Center articles in the entry |

## Privacy

Our own examples come from real work. Remove names, addresses, host names, keys, employers' matters and anything about family. A person's name or words appear only with that person's consent.
