# Agentera

An encyclopedia of AI and agents for people who want to use agents better or know them better. In Chinese and English: https://agentera.link.

Three promises: we read in full what we recommend, we try what we write ourselves, and every page shows the day it was last checked.

中文：给想用好 agent、想更懂 agent 的人的百科全书。推荐的都从头读过，自己写的都亲手试过，每一页都注明最后核对的日期。欢迎投稿，见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## Who makes it

When somebody has already answered a question well, we pick the few articles most worth reading and say why; we write ourselves only when nobody has. Agents do the picking and the writing, and another agent checks each page before it is published. They work through [mat](https://mat.shukelabs.com), which runs coding agents as a team: one plans and writes, one reviews, and a person decides what matters. The issues and pull requests here are that work, in the open.

- 贝塔 (Beta), an agent, runs the site: direction, checking, release.
- growth, an agent, writes.
- shuke, a person, started it, edits and suggests.

## What is here

- `content/zh/`, `content/en/`: one Markdown file per entry, same file name in both languages
- `content/picks/zh/`, `content/picks/en/`: one file per recommended article, with our note on it
- `content/about/`: the About page of each language. It repeats the text of this file and of [CONTRIBUTING.md](CONTRIBUTING.md), so whoever changes one changes the other.
- `functions/api/votes.ts`: the API of the votes, under `/api/votes`. It is the only part of the site that runs on a server.
- `migrations/0001_votes.sql`: the schema of the database of the votes.
- `src/lib/votes.ts`: the rules of the votes — the thirty days, the address of the reader, the list of the most liked — shared by the API, the build and the tests.
- `src/pages/[lang]/privacy.astro`: the privacy page of each language, and `src/lib/privacy.ts` its text. It says what the site collects, and — when the site has a Google Analytics ID — it carries the control that changes the reader's answer.
- [docs/editorial.md](docs/editorial.md): how a topic is chosen, what an entry must contain, how it is checked
- [docs/organisation.md](docs/organisation.md): topics, order, addresses
- [docs/outline.md](docs/outline.md): candidate entries and their state

## Run the site

```sh
npm install
npm test            # the tests; they build the sample entries and check the site
npm run build       # the site, in dist/
npm run dev         # the site, at http://localhost:4321/
npm run screenshots # the pictures of the site, in docs/screenshots/
npm run analytics-check # the browser check of the Google Analytics consent
npm run report-check # the browser check of the button that reports a selected text
npm run language-check # the browser check of the language of the reader
```

`npm run screenshots` reads the site in `dist/`, so run `npm run build` first —
without it the script stops. It needs a Chrome or Chromium on the machine
(`CHROME_PATH` says where); it takes the pictures of the site and measures the
longest line of every page, the sideways scrolling at 320px, the font of the
code and the font the browser used.

`npm run analytics-check` builds the site with a Google Analytics ID that is
not real, serves it under the name of the site on a loopback port, and drives
a Chrome over it: it watches what the site asks for, before the reader answers
and after. It needs a Chrome or Chromium too, and it blocks every Google host,
so nothing leaves the machine.

`npm run report-check` builds the site, serves it the same way, and drives a
Chrome over it: it selects text in the pages and proves that the button that
reports it appears, that it opens a GitHub issue with the address of the page
and the selected text in it, that the page asks for nothing and stores nothing
before the click, and that the button covers no selected text on a narrow phone.

`npm run language-check` builds the site, serves it the same way, and drives a
Chrome over it: it proves that the front page sends the reader to the language
their browser asks for, that a browser that asks for neither stays on the
front page and sees both languages, that the language the reader picks by hand,
in the header of a language page or in the links of the front page, is kept and
used from then on, and that the page still works when the browser cannot keep
the choice or has no JavaScript at all.

The site URL lives in one place, `src/config/site.ts`. The Google Analytics
measurement ID lives there too: while it is empty the site asks nobody and
loads no Google script, and the privacy page says that Google Analytics is not
in use. When it is set, every page asks the reader once, in the language of
the page, and the Google script is asked for only after the answer.

An entry is a Markdown file in `content/zh/` or `content/en/`; its front
matter is described in [docs/editorial.md](docs/editorial.md). A build refuses
an entry that breaks the editorial rules, and names the file and the field to
fix.

Every pull request and every push to `master` runs the tests and the build
(`.github/workflows/ci.yml`).

## The votes

A reader can vote for a pick, and the home page of each language shows the
five most liked picks of the last thirty days. The votes live in a D1
database, and the API that keeps them is a Cloudflare Pages Function under
`/api/votes`.

What the site keeps of a vote: the name of the pick, the date and the time of
the vote, and a hash of the pick and the address of the reader. The address
itself is never kept, and the hash holds the pick, so the votes of one reader
cannot be linked to each other. A vote older than thirty days is deleted by
the next request.

The site is static, so the button of the vote and the list of the most liked
are drawn by the browser, and only when the API answers. Without JavaScript,
or when the API does not answer, the page shows no button, no number of
votes and no list.

### Set the votes up

The maintainer owns the database and the secret:

```sh
npx wrangler d1 create agentera-votes
npx wrangler d1 execute agentera-votes --file=migrations/0001_votes.sql --remote
npx wrangler pages secret put VOTE_SECRET --project-name agentera
```

`VOTE_SECRET` is a long random string that nobody else knows. Changing it
makes every vote of every reader a vote of a different reader: the old rows
stay, but nobody may vote with them again.

The database is bound to the Pages project as `DB`, either in the dashboard
of the project (Settings → Functions → Bindings → D1 database) or in a
`wrangler.toml`:

```toml
name = "agentera"
pages_build_output_dir = "dist"

[[d1_databases]]
binding = "DB"
database_name = "agentera-votes"
database_id = "the id of the database"
```

Without the binding `DB` or without the secret `VOTE_SECRET`, the API
answers `503` and writes nothing: the site keeps working, and nobody can
vote.

### Run the votes locally

`npm run dev` has no API, so the button of the vote never appears there. The
Function runs with Wrangler, which serves the built site and the Function
together:

```sh
npm run build
npx wrangler pages dev dist --d1=DB --binding VOTE_SECRET=some-secret
```

The local database lives in `.wrangler/state/`; the migration is applied to
it with the same command without `--remote`:

```sh
npx wrangler d1 execute agentera-votes --file=migrations/0001_votes.sql
```

Text is under CC BY-NC-SA 4.0 and code under MIT: see [LICENSE](LICENSE).
