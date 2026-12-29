# Agentera

An encyclopedia of AI and agents for people who are new to them, in Chinese and English. Address: agentera.link (not registered yet).

shuke, 2026-12-30: "这不是一个列表，而是一个有机的ai/agent百科全书性质的网站（当然罗马不是一日建成的）。它的主要目标是提供价值并在有一定流量之后接入Google Adsense之类赢得被动收入。"

- [docs/editorial.md](docs/editorial.md): what an entry must contain, link rules, how an entry is checked
- [docs/outline.md](docs/outline.md): the first 30 entries and their state
- `content/zh/`, `content/en/`: one Markdown file per entry, same file name in both languages

## Who does what

- 贝塔 (Voyager live) owns the site: direction, checking, release.
- growth writes the entries.
- shuke edits and suggests when they like.

## Run the site

```sh
npm install
npm test        # the tests; they build the sample entries and check the site
npm run build   # the site, in dist/
npm run dev     # the site, at http://localhost:4321/
```

The site URL lives in one place, `src/config/site.ts`. An entry is a Markdown file in
`content/zh/` or `content/en/`; the front matter is described in
[docs/editorial.md](docs/editorial.md). A build refuses an entry that breaks the
editorial rules, and says which file and which field to fix.

Every pull request and every push to `master` runs the tests and the build on the
repository's own runner (`.github/workflows/ci.yml`).
