import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { loadConfig } from "../src/config.js";
import { createDeps } from "../src/runtime.js";
import type { Deps } from "../src/mcp/server.js";
import { DEFAULT_MODE } from "../src/search/search.js";
import type { Passage, SearchMode } from "../src/types.js";
import { rankOfFirst, summarise } from "./score.js";

/** "tuning" was used to choose the settings. "heldout" was not, so it is the fairer number. */
const SETS = ["tuning", "heldout"] as const;
const MODES: SearchMode[] = ["keyword", "vector", "combined"];

const Questions = z.array(
  z.object({ style: z.enum(["plain", "terms"]), question: z.string(), expected: z.array(z.string()).min(1) }),
);
type Question = z.infer<typeof Questions>[number];

/** The web page shows this file, and --check compares against it. */
export type EvalResults = Record<(typeof SETS)[number], Awaited<ReturnType<typeof report>>>;
const RESULTS_FILE = new URL("./results.json", import.meta.url);

const readJson = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8")) as unknown;
const shortId = (p: Pick<Passage, "guideId" | "sectionId">) => `${p.guideId.replace("_Cheat_Sheet", "")}#${p.sectionId}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** A typo in an expected section would count as a miss forever, so check them all first. */
function assertSectionsExist({ store }: Deps, questions: Question[]): void {
  const missing = questions.flatMap((q) => q.expected).filter((id) => {
    const [guide, section] = id.split("#");
    return !store.section(`${guide}_Cheat_Sheet`, section ?? "");
  });
  if (missing.length > 0) throw new Error(`Not in the index: ${missing.join(", ")}`);
}

async function rankAll({ search }: Deps, questions: Question[], mode: SearchMode) {
  const ranks: (number | null)[] = [];
  for (const { question, expected } of questions) {
    ranks.push(rankOfFirst(expected, (await search(question, { mode, limit: 10 })).map(shortId)));
  }
  return ranks;
}

/** Prints the comparison for one set. Returns what gets recorded: hits per search, and what the one in use missed. */
async function report(deps: Deps, name: string, questions: Question[]) {
  console.log(`\n${name}: ${questions.length} questions\n`);
  console.log("| Search | Right answer first | In the top 5 | Everyday wording | Exact terms | Mean reciprocal rank |\n| --- | --- | --- | --- | --- | --- |");
  const inTopFive = { keyword: 0, vector: 0, combined: 0 };
  let missed: string[] = [];
  for (const mode of MODES) {
    const ranks = await rankAll(deps, questions, mode);
    const isHit = (rank: number | null) => rank !== null && rank <= 5;
    const hitsFor = (style: Question["style"]) => {
      const ofStyle = ranks.filter((_, i) => questions[i]!.style === style);
      return `${ofStyle.filter(isHit).length} of ${ofStyle.length}`;
    };
    const { hitAt1, hitAt5, mrr } = summarise(ranks);
    const name = mode === DEFAULT_MODE ? `${mode} (used)` : mode;
    const cells = [name, percent(hitAt1), percent(hitAt5), hitsFor("plain"), hitsFor("terms"), mrr.toFixed(2)];
    console.log(`| ${cells.join(" | ")} |`);
    inTopFive[mode] = ranks.filter(isHit).length;
    if (mode === DEFAULT_MODE) missed = questions.filter((_, i) => !isHit(ranks[i]!)).map((q) => q.question);
  }
  if (missed.length > 0) console.log(`\nMissed by the search in use:\n${missed.map((q) => `- ${q}`).join("\n")}`);
  return { total: questions.length, inTopFive, missed };
}

const config = loadConfig();
const deps = await createDeps(config);
console.log(`Model: ${config.EMBEDDING_MODEL}`);

const results = {} as EvalResults;
for (const name of SETS) {
  const questions = Questions.parse(readJson(`./${name}.json`));
  assertSectionsExist(deps, questions);
  results[name] = await report(deps, name, questions);
}

if (process.argv.includes("--save")) {
  writeFileSync(RESULTS_FILE, `${JSON.stringify(results, null, 2)}\n`);
}
if (process.argv.includes("--check")) {
  const recorded = readJson("./results.json") as EvalResults;
  for (const name of SETS) {
    const [now, before] = [results[name].inTopFive[DEFAULT_MODE], recorded[name].inTopFive[DEFAULT_MODE]];
    // One question of slack: the same model rounds slightly differently on different processors.
    if (now >= before - 1) continue;
    console.error(`\n${name}: ${now} questions in the top five, the recorded result is ${before}`);
    process.exitCode = 1;
  }
}
