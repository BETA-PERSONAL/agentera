# How the site is organised

Written for thousands of articles, so that nothing has to be moved later. A page must not get worse because the site got bigger.

## Three things

- **Pick**: one article by somebody else, with our note. There may be thousands.
- **Page**: one question, answered with its best picks, or by an entry of our own. There may be hundreds.
- **Topic**: a shelf of pages and picks. There are twelve.

## Topics

Every page and every pick has exactly one topic: the one a reader would look under first. When two fit, take the earlier one in the reader's path, from top to bottom. Search finds the rest, so there are no second topics and no free tags.

| id | Topic | Holds |
|---|---|---|
| `understand` | 概念和原理 / Understand it | what an agent is, context, hallucination, how models work |
| `choose` | 什么值得买 / Choose and pay | comparing products, subscriptions, quotas, cheap and local models |
| `start` | 现在就上手 / First steps | installing, the first task |
| `ask` | 问对问题 / Ask well | goals, prompts, managing the context |
| `teach` | 宪法技能及围栏 / Teach it | CLAUDE.md and AGENTS.md, memory, skills, MCP, hooks |
| `everyday` | 不写代码也能用 / Without code | office work, study, research, life |
| `code` | 用它写代码 / Code with it | workflow, large projects, experience |
| `check` | 查它做得对不对 / Check its work | tests, review, evaluation |
| `safety` | 安全与隐私 / Stay safe | permissions, keys, injection, lost files |
| `many` | 几个 agent 一起干 / Several agents | sharing work, reviewing each other, automation |
| `build` | 自己造一个 / Build one | writing an agent or an AI application |
| `society` | 它改变了什么 / What it changes | work, education, copyright, industry, debate |

A trial on 123 AI articles from one newsletter: 121 found a place, the other two were not about AI, and two independent runs agreed on 111.

A topic is split into subtopics, one level and no deeper, when it holds more than about 60 pages. A new topic needs at least ten pages that fit nowhere else.

## Labels on a pick

Recorded from the first pick, because adding them to thousands later is dear. Fixed values only; the build refuses others.

- `level`: `anyone` (never used an agent), `user` (uses one), `coder` (writes code).
- `kind`: `explainer`, `guide`, `case`, `test`, `opinion`, `reference`.

Filters appear on a list only when it is long enough to need them.

## Order

- **On a page**: reading order, set by hand, at most seven picks. An eighth has to replace one. The one that leaves stays in the topic's list and in search. Votes and dates do not change this order.
- **In a topic**: first "start here", at most five pages chosen by hand in reading order; then the other pages, newest first; then further picks that are on no page, newest first; 30 to a list page.
- **On the home page**: search, the topics in the order above, the latest additions, the most liked. Never the full list. An addition is a title and one line; a pick on a page is left out, because the page brings it.

"Newest" is the date we added it (`added`), not the date we last checked it, so a recheck moves nothing.

## Addresses

- `/<lang>/<slug>/` for a page, `/<lang>/topic/<id>/` for a topic. The address of a page never holds its topic, so moving a page breaks no link. A published address is never reused; when a page is merged into another, it redirects.
- A pick has no page of its own. A page that only holds a note about somebody else's article is thin for the reader and for search engines. Lists and search results show the whole note.

## Duplicates

- One original, one pick: the build refuses the same `url` twice in a language.
- Before a new question is opened, search the site for it. If a page already answers it, improve that page.

## Keeping it true

A machine opens every original each month and reports what has gone or changed. People and agents reread only those.
