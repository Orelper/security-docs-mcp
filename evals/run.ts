import { readFileSync } from "node:fs";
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
const Baseline = z.object({ tuning: z.number(), heldout: z.number() });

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

/** Prints the comparison for one set and returns how many questions the shipped search gets in its top five. */
async function report(deps: Deps, name: string, questions: Question[]): Promise<number> {
  console.log(`\n${name}: ${questions.length} questions\n`);
  console.log("| Search | Right answer first | In the top 5 | Mean reciprocal rank |\n| --- | --- | --- | --- |");
  let hits = 0;
  const misses: string[] = [];
  for (const mode of MODES) {
    const ranks = await rankAll(deps, questions, mode);
    const { hitAt1, hitAt5, mrr } = summarise(ranks);
    console.log(`| ${mode}${mode === DEFAULT_MODE ? " (used)" : ""} | ${percent(hitAt1)} | ${percent(hitAt5)} | ${mrr.toFixed(2)} |`);
    if (mode !== DEFAULT_MODE) continue;
    hits = Math.round(hitAt5 * questions.length);
    ranks.forEach((rank, i) => {
      if (rank === null || rank > 5) misses.push(`- ${questions[i]!.question} (rank ${rank ?? "over 10"})`);
    });
  }
  if (misses.length > 0) console.log(`\nMissed by the search in use:\n${misses.join("\n")}`);
  return hits;
}

const config = loadConfig();
const deps = await createDeps(config);
const baseline = Baseline.parse(readJson("./baseline.json"));
console.log(`Model: ${config.EMBEDDING_MODEL}`);

for (const name of SETS) {
  const questions = Questions.parse(readJson(`./${name}.json`));
  assertSectionsExist(deps, questions);
  const hits = await report(deps, name, questions);
  // One question of slack: the same model rounds slightly differently on different processors.
  if (process.argv.includes("--check") && hits < baseline[name] - 1) {
    console.error(`\n${name}: ${hits} questions in the top five, recorded baseline is ${baseline[name]}`);
    process.exitCode = 1;
  }
}
