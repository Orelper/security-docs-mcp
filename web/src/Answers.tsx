import { PassageCard } from "./PassageCard";
import type { SearchState } from "./useSearch";

/** While a new search runs the previous passages stay, dimmed, so the page does not jump. */
export function Answers({ state, onRetry }: { state: SearchState; onRetry: () => void }) {
  return (
    <section className="answers" aria-labelledby="answers-title" aria-busy={state.status === "loading"}>
      <h2 id="answers-title">The closest passages</h2>
      <div aria-live="polite">
        {state.status === "error" && (
          <div className="problem" role="alert">
            <p>{state.message}</p>
            <button type="button" className="action" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
        {state.status === "loading" && <p className="visually-hidden">Looking it up…</p>}
      </div>
      {state.status !== "error" && (
        <ol key={state.results[0]?.url}>
          {state.results.map((passage) => (
            <PassageCard key={passage.url} passage={passage} />
          ))}
        </ol>
      )}
    </section>
  );
}
