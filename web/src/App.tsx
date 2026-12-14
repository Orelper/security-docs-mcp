import { useEffect, useState, type FormEvent } from "react";
import { ConnectAgent } from "./ConnectAgent";
import { PassageCard } from "./PassageCard";
import { useSearch, type SearchState } from "./useSearch";

const EXAMPLES = [
  "How do I verify that a webhook is genuine?",
  "Is it OK to keep a login token in localStorage?",
  "Which algorithm should I use for passwords?",
];

export function App() {
  const { state, search } = useSearch();
  const [question, setQuestion] = useState("");

  // Follows the address bar too: a shared link or the back button fills the box.
  useEffect(() => setQuestion("question" in state ? state.question : ""), [state]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    search(question.trim());
  };

  return (
    <>
      <header>
        <h1>What does OWASP say?</h1>
        <p>Ask a security question. You get passages from the OWASP Cheat Sheets, each with its source.</p>
        <form role="search" onSubmit={submit}>
          <label htmlFor="question">Your question</label>
          <div className="ask">
            <input
              id="question"
              type="search"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              minLength={3}
              maxLength={300}
              required
              autoComplete="off"
            />
            <button type="submit">Search</button>
          </div>
        </form>
      </header>

      <main aria-live="polite" aria-busy={state.status === "loading"}>
        <Results state={state} onExample={search} />
      </main>

      <ConnectAgent />
      <footer>
        <p>
          Not an OWASP project. The text comes from the{" "}
          <a href="https://cheatsheetseries.owasp.org/">OWASP Cheat Sheet Series</a>, used under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> and split into passages.
        </p>
      </footer>
    </>
  );
}

function Results({ state, onExample }: { state: SearchState; onExample: (question: string) => void }) {
  switch (state.status) {
    case "idle":
      return (
        <ul className="examples" aria-label="Example questions">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button type="button" onClick={() => onExample(example)}>
                {example}
              </button>
            </li>
          ))}
        </ul>
      );
    case "loading":
      return <p className="status">Searching…</p>;
    case "error":
      return (
        <p className="status error" role="alert">
          {state.message}
        </p>
      );
    case "done":
      return (
        <>
          <p className="status">The closest passages, best first. They may not answer the question fully.</p>
          <ol className="passages">
            {state.results.map((passage) => (
              <PassageCard key={passage.url} passage={passage} />
            ))}
          </ol>
        </>
      );
  }
}
