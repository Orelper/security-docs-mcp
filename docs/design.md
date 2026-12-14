# Design: security-docs-mcp

Status: draft, waiting for Orel's approval. Nothing is built yet.

## What it is and why

An MCP server that answers "what does OWASP say about this?" A coding agent (or a person, through a
small web page) asks a security question and gets back the matching passages from the OWASP Cheat
Sheet Series, each with a link to the exact section it came from.

It is a portfolio project. Orel's other work is private, so this one has to show, in public code,
that he can build retrieval, expose it over MCP, and measure whether it works.

**Success looks like this:** a reviewer opens the live page, or runs it with one command, and sees a measured hit rate. Orel can explain every file in an interview.

## Goals

- Three MCP tools with Zod-validated inputs and outputs.
- Search that combines keywords and meaning, over one SQLite file.
- An eval script that compares keyword, vector and combined search on the same questions.
- One server process that serves MCP, the JSON API and the React page.
- Tests, GitHub Actions, a Dockerfile, `.env.example`, and a README that states the limits.

## Non-goals

- No generated answers on the page. It shows passages and sources. When an agent is connected over
  MCP, the agent writes the answer.
- No accounts, no saved history, no document uploads, no admin screen.
- No second document set. The corpus is OWASP only.

## What would make it a failure

- Code Orel cannot explain, or a framework (LangChain and similar) hiding the part being shown.
- Eval numbers that look good because the questions copy the headings.
- A README that claims more than the evals show.

## Constraints

- No API key is needed to run, test or evaluate it. Embeddings come from a local model.
- No secrets in the repository. No company code, data or names.
- Files stay under 300 lines and functions under about 40.
- The documents are CC BY-SA 4.0. They are downloaded at build time from a pinned commit, not
  committed. The README, the page and every result credit OWASP and link to the source. The project
  is described as unofficial.

## Facts checked on 14 Dec 2026

- The corpus is 144 Markdown guides, about 2.7 MB, with 3,433 headed sections. Half of the sections
  are under 550 characters; 464 are over 1,500; the longest is 13,383.
- Public pages use predictable anchors, for example
  `cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#api-keys`.
- Two candidate models, quantized, used 211 MB (`all-MiniLM-L6-v2`) and 231 MB
  (`bge-small-en-v1.5`) of memory on a Mac. Both produce 384 numbers per passage.
- The current MCP TypeScript SDK is v2 (`@modelcontextprotocol/server`), which supports stdio and
  Streamable HTTP and takes Zod schemas.

## Approaches considered

1. **One server for everything.** One process and one Docker image. Simple to run and explain. On a
   free host that sleeps, the first visitor waits. **Orel chose this.**
2. **Static page plus a separate API server.** The page opens at once, at the cost of two deployments
   and cross-origin setup.
3. **Everything in the browser.** Always available, but each visitor downloads a 23-34 MB model and
   the demo would not exercise the server it is meant to show.

## Live address

Orel wants a live server on a subdomain of orelperez.com. The portfolio itself stays on Vercel; only a
new DNS record points the subdomain at the server.

- The server runs the same Docker image that anyone can build locally.
- It stays awake. A host that sleeps would greet a reviewer with a blank page for a minute or more.
- It is public and needs no key, so the only abuse to guard against is load: inputs are capped and
  requests are limited per address.
- The README also carries a short recording, so the project still shows well if the server is down.

Deploying, adding the DNS record and any payment are Orel's to approve, each one separately.

## How it works

**Building the index** (once, at build time)

1. Download the guides at a pinned commit.
2. Split each guide at its headings. Split long sections at paragraph breaks, never inside a code
   block. Merge heading-only sections into the next one. Skip reference lists.
3. Put the guide title and heading path in front of each passage before embedding it, because
   "Prevention" alone means nothing.
4. Store the text, a keyword index (SQLite FTS5) and the vectors (`sqlite-vec`) in one file.

**Answering a search**

1. Run the keyword search and the vector search, 20 results each.
2. Combine the two lists by rank (reciprocal rank fusion). Ranks are used because the two scores are
   on different scales.
3. Return the top results with guide, section, text and link.

## MCP tools

| Tool | Input | Output |
| --- | --- | --- |
| `search_guidance` | `query` (3-300 characters), `limit` (1-10, default 5) | passages: guide, section, text, URL |
| `read_section` | `guide`, `section` (ids returned by search) | the full section text and its URL |
| `list_guides` | optional `contains` filter | guide ids, titles and URLs |

An unknown guide or section returns a tool error that names the closest matches, so an agent can
correct itself.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/ingest/` | download the guides, split them, build the index |
| `src/embed/` | one function: text in, vector out |
| `src/store/` | every SQL statement, and nothing else |
| `src/search/` | rank fusion, and the search the other layers call |
| `src/mcp/` | the three tools |
| `src/http/` | JSON API, MCP over HTTP, static page, health check |
| `src/config.ts` | environment variables, validated once |
| `web/` | the React page (Vite) |
| `evals/` | the questions and the script that scores them |

The MCP tools and the JSON API both call `src/search`, so the page and an agent get the same results.

## The page

One screen: a question box, three example questions, and the results. Each result shows the guide,
the section, the passage and a link to OWASP. It has loading, empty and error states, works with a
keyboard, and works on a phone.

## Evals

- 20 questions in `evals/questions.json`, each with the guide and section that should be found. A
  question may accept more than one section when the guides repeat each other.
- Questions are phrased the way a developer asks, without copying the heading. Claude drafts them and
  Orel checks every one against the source.
- The script prints, for keyword, vector and combined search: how often a right section is first, how
  often it is in the top five, and the mean reciprocal rank.
- The questions are fixed before any tuning. If combined search does not beat the simpler options,
  the simplest one ships and the README says so.
- CI runs the script and fails if the top-five rate falls below the recorded result.

## Tests

- Splitting: headings, long sections, code blocks, heading-only sections, anchors.
- Rank fusion: known lists in, known order out.
- Store: a small index built from fixture documents written for this project.
- MCP tools: called through a real MCP client in memory, including bad input.
- HTTP: search, input limits and the health check.

Unit tests use a fake embedder, so they run without downloading the model.

## Safety

- Every input is validated and capped on the server. Keyword queries are escaped for FTS5.
- The index is opened read-only while serving.
- The HTTP server checks the Host header and limits requests per address.

## Left to the builder

Passage size, the choice between the two models (settled by the evals), visual details of the page,
and Hono as the HTTP layer.

## Later, only if Orel decides

- Reusing the search and eval approach in the grocery project.
