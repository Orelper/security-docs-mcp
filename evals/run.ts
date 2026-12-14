import { readFileSync } from "node:fs";
import { z } from "zod";
import { loadConfig } from "../src/config.js";
import { createDeps } from "../src/runtime.js";
import type { Deps } from "../src/mcp/server.js";
import type { Passage, SearchMode } from "../src/types.js";
import { rankOfFirst, summarise } from "./score.js";

const MODES: SearchMode[] = ["keyword", "vector", "combined"];
const Questions = z.array(
  z.object({ style: z.enum(["plain", "terms"]), question: z.string(), expected: z.array(z.string()).min(1) }),
);

const readJson = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8")) as unknown;
const shortId = (p: Pick<Passage, "guideId" | "sectionId">) => `${p.guideId.replace("_Cheat_Sheet", "")}#${p.sectionId}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** A typo in an expected section would count as a miss forever, so check them all first. */
function assertSectionsExist({ store }: Deps, sections: string[]): void {
  const missing = sections.filter((id) => {
    const [guide, section] = id.split("#");
    return !store.section(`${guide}_Cheat_Sheet`, section ?? "");
  });
  if (missing.length > 0) throw new Error(`Not in the index: ${missing.join(", ")}`);
}

const set = process.argv[2] === "heldout" ? "heldout" : "tuning";
const config = loadConfig();
const deps = await createDeps(config);
const questions = Questions.parse(readJson(`./${set}.json`));
assertSectionsExist(deps, questions.flatMap((q) => q.expected));

console.log(`${questions.length} ${set} questions, ${config.EMBEDDING_MODEL}\n`);
console.log("| Search | Right answer first | Right answer in top 5 | Mean reciprocal rank |");
console.log("| --- | --- | --- | --- |");

const misses: string[] = [];
for (const mode of MODES) {
  const ranks = [];
  for (const { question, expected } of questions) {
    const rank = rankOfFirst(expected, (await deps.search(question, { mode, limit: 10 })).map(shortId));
    if (rank === null || rank > 5) misses.push(`${mode.padEnd(8)} rank ${rank ?? ">10"}  ${question}`);
    ranks.push(rank);
  }
  const { hitAt1, hitAt5, mrr } = summarise(ranks);
  console.log(`| ${mode} | ${percent(hitAt1)} | ${percent(hitAt5)} | ${mrr.toFixed(2)} |`);
}
console.log(`\nNot in the top 5:\n${misses.join("\n")}`);
