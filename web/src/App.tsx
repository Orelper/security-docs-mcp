import { Accuracy } from "./Accuracy";
import { Answers } from "./Answers";
import { Ask } from "./Ask";
import { ConnectAgent } from "./ConnectAgent";
import { useSearch } from "./useSearch";

const EXAMPLES = ["webhook signatures", "login tokens in localStorage", "storing passwords", "prompt injection"];

export function App() {
  const { topic, state, search } = useSearch(EXAMPLES[0]!);

  const askFromBelow = (question: string) => {
    search(question);
    scrollTo({ top: 0 });
  };

  return (
    <>
      <main>
        {/* A new key refills the box when the topic changes from outside: an example, a link, the back button. */}
        <Ask key={topic} topic={topic} examples={EXAMPLES.filter((example) => example !== topic)} onAsk={search} />
        <Answers state={state} onRetry={() => search(topic)} />
        <Accuracy onAsk={askFromBelow} />
        <ConnectAgent />
      </main>
      <footer>
        <p className="built-by">
          Built by <a href="https://orelperez.com">Orel Perez</a>
        </p>
        <p>
          Not an OWASP project. The passages come from the{" "}
          <a href="https://cheatsheetseries.owasp.org/">OWASP Cheat Sheet Series</a> and are shared under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
        </p>
      </footer>
    </>
  );
}
