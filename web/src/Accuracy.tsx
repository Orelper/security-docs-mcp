import results from "../../evals/results.json";

const { tuning, heldout } = results;
const total = tuning.total + heldout.total;
const hits = (search: keyof typeof tuning.inTopFive) => tuning.inTopFive[search] + heldout.inTopFive[search];

const SEARCHES = [
  { name: "By meaning, used here", hits: hits("vector") },
  { name: "By exact words", hits: hits("keyword") },
  { name: "Both together", hits: hits("combined") },
].sort((a, b) => b.hits - a.hits);

/** The recorded eval results, misses included. Each miss can be tried on the spot. */
export function Accuracy({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <section className="accuracy" aria-labelledby="accuracy-title">
      <div className="accuracy-claim">
        <h2 id="accuracy-title">
          Right {hits("vector")} times out of {total}
        </h2>
        <p>
          Each of {total} questions was paired with the sections that answer it before the search was tuned. This is how
          often one of them comes back in the first five results. Searching by meaning did best, so that is what runs
          here.
        </p>
        <p>
          The count is kinder than real use, because {tuning.total} of the questions were used to choose. On the{" "}
          {heldout.total} kept aside it got {heldout.inTopFive.vector}, and searching by exact words got{" "}
          {heldout.inTopFive.keyword}.
        </p>
        <dl>
          {SEARCHES.map((search) => (
            <div key={search.name}>
              <dt>{search.name}</dt>
              <dd>
                <span className="bar" aria-hidden="true">
                  <span style={{ width: `${(100 * search.hits) / total}%` }} />
                </span>
                {search.hits}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="misses">
        <h3>The ones it gets wrong</h3>
        <ul>
          {[...tuning.missed, ...heldout.missed].map((question) => (
            <li key={question}>
              <button type="button" onClick={() => onAsk(question)}>
                {question}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
