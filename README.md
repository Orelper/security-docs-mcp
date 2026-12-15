# security-docs-mcp

[![CI](https://github.com/Orelper/security-docs-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Orelper/security-docs-mcp/actions/workflows/ci.yml)

**Live: [security-docs.orelperez.com](https://security-docs.orelperez.com)**

Ask a security question, get the passages of the [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org/) that answer it, each with a link to its source. It works as an MCP server for coding agents and as a web page for people.

![Typing a topic into the page's headline and reading the passages it finds](docs/images/demo.gif)

There is no retrieval framework here: every step is plain TypeScript, and a set of test questions shows how often the search is right. It needs no API key. This is an unofficial project, not affiliated with OWASP.

## Run it

With Docker:

```bash
docker build -t security-docs-mcp .
docker run -p 3000:3000 security-docs-mcp
```

Or with Node.js 22.9 or later:

```bash
npm ci
npm run build
npm run build:index   # downloads the guides and a 34 MB model, takes a few minutes
npm start
```

Then open http://localhost:3000.

To connect Claude Code to the running server (or to the live one, at `https://security-docs.orelperez.com/mcp`):

```bash
claude mcp add --transport http security-docs http://localhost:3000/mcp
```

Or let it start the server itself over stdio, from this folder:

```bash
claude mcp add security-docs --env DATA_DIR="$PWD/data" -- node "$PWD/dist/server/bin/stdio.js"
```

| Tool | What it does |
| --- | --- |
| `search_guidance` | Finds passages for a question or topic |
| `read_section` | Returns a whole section and the ids of its subsections |
| `list_guides` | Lists the guides, optionally filtered by title |

When an agent asks for a section that does not exist, the error names the closest ids, so it can correct itself.

## How it works

**Building the index.** The guides are downloaded at a pinned commit and split at their headings. Long sections are split again between paragraphs, never inside a code block. Each piece is embedded together with its guide title and headings, because "Prevention" alone says nothing. Text, word index and vectors go into one SQLite file: 4,367 passages from 141 guides.

**Answering.** The question is embedded by the same model, and [sqlite-vec](https://github.com/asg017/sqlite-vec) returns the nearest passages. Only the best passage of each section is kept. The page and the MCP tools call the same function.

```
src/ingest    download, split, build the index
src/embed     text in, vector out (local model)
src/store     all of the SQL
src/search    the search, and the rank fusion it is compared with
src/mcp       the three tools
src/http      JSON API, MCP over HTTP, rate limit
web           the page (React)
evals         the questions, the scoring and the recorded results
```

The design was written first, in [docs/design.md](docs/design.md), and the code was written with Claude Code.

## How often it is right

Each question is paired with the sections that answer it. A hit means one of them is in the first five results.

| Search | 30 tuning questions | 15 held-out questions | All 45 |
| --- | --- | --- | --- |
| By meaning (used) | 27 | 9 | 36 |
| By exact words (BM25) | 22 | 11 | 33 |
| Both, combined by rank | 24 | 11 | 35 |

The design expected the combined search to win clearly. It did not. Search by meaning led on the tuning questions, most of all on the ones in everyday wording (17 of 20, against 12 for exact words). On the held-out questions, written before tuning and kept out of it, the order turned around. With numbers this small the two are level, so the simpler one runs.

The held-out column is the one to trust: about six in ten on questions the search was not tuned on. On GitHub's Linux runners the same model scores 10 there instead of 9: it rounds slightly differently on another processor, which is why the CI check allows one question of slack.

```bash
npm run eval         # print the comparison and the misses
npm run eval:check   # fail if a set loses more than one question, as CI does
```

## Limits

- It always returns something, even for a question the guides do not cover. The tools tell agents to say so when the passages do not answer.
- 45 questions are enough to catch a bad change, not to prove a small improvement.
- Other sections may also answer a question without being listed, so some misses are stricter than they should be.
- English only, and the guides are as old as the pinned commit.
- The rate limit lives in memory, so it covers one server process.

## Development

```bash
npm run dev       # server on :3000, restarts on changes
npm run dev:web   # page on :5173
npm test          # unit tests, with a fake model
npm run lint && npm run typecheck
```

Settings are listed in [.env.example](.env.example). Copy it to `.env` to change them.

The live server runs on Fly.io from the same Docker image, with the settings in [fly.toml](fly.toml).

## License

The code is [MIT](LICENSE). The guides are CC BY-SA 4.0 and are not stored here; see [NOTICE.md](NOTICE.md).
