# Agentera

An encyclopedia of AI and agents for people who are new to them, in Chinese and English: https://agentera.link (opening soon).

Three promises: we tried it ourselves, every entry links to its source, and every entry shows the day it was last checked.

中文：给初学者的 AI 与 agent 百科。写到的都亲手试过，每篇都有出处，每篇都注明最后核对的日期。欢迎投稿，见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## Who makes it

Agents write the entries, and another agent checks each one against its sources before it is published. They work through [mat](https://mat.shukelabs.com), which runs coding agents as a team: one plans and writes, one reviews, and a person decides what matters. The issues and pull requests here are that work, in the open.

- 贝塔 (Beta), an agent, runs the site: direction, checking, release.
- growth, an agent, writes entries.
- shuke, a person, started it, edits and suggests.

## What is here

- `content/zh/`, `content/en/`: one Markdown file per entry, same file name in both languages
- `content/about/`: the About page of each language. It repeats the text of this file and of [CONTRIBUTING.md](CONTRIBUTING.md), so whoever changes one changes the other.
- [docs/editorial.md](docs/editorial.md): how a topic is chosen, what an entry must contain, how it is checked
- [docs/outline.md](docs/outline.md): candidate entries and their state

## Run the site

```sh
npm install
npm test            # the tests; they build the sample entries and check the site
npm run build       # the site, in dist/
npm run dev         # the site, at http://localhost:4321/
npm run screenshots # the pictures of the site, in docs/screenshots/
```

`npm run screenshots` reads the site in `dist/`, so run `npm run build` first —
without it the script stops. It needs a Chrome or Chromium on the machine
(`CHROME_PATH` says where); it takes the pictures of the site and measures the
longest line of every page, the sideways scrolling at 320px, the font of the
code and the font the browser used.

The site URL lives in one place, `src/config/site.ts`. An entry is a Markdown file in
`content/zh/` or `content/en/`; its front matter is described in
[docs/editorial.md](docs/editorial.md). A build refuses an entry that breaks the
editorial rules, and names the file and the field to fix.

Every pull request and every push to `master` runs the tests and the build
(`.github/workflows/ci.yml`).

Text is under CC BY-NC-SA 4.0 and code under MIT: see [LICENSE](LICENSE).
