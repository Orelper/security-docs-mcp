import { useCallback, useEffect, useRef, useState } from "react";
import type { Passage } from "../../src/types";

export type SearchState =
  | { status: "loading"; results: Passage[] }
  | { status: "done"; results: Passage[] }
  | { status: "error"; message: string };

const topicInUrl = () => new URLSearchParams(location.search).get("q");

/** Runs searches and keeps the topic in the address bar, so a result can be shared or reloaded. */
export function useSearch(firstTopic: string) {
  const [topic, setTopic] = useState(() => topicInUrl() ?? firstTopic);
  const [state, setState] = useState<SearchState>({ status: "loading", results: [] });
  const request = useRef<AbortController>(undefined);

  const run = useCallback(async (next: string) => {
    request.current?.abort();
    const current = new AbortController();
    request.current = current;
    setTopic(next);
    setState((shown) => ({ status: "loading", results: "results" in shown ? shown.results : [] }));
    try {
      setState({ status: "done", results: await fetchPassages(next, current.signal) });
    } catch (error) {
      if (current.signal.aborted) return;
      setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }, []);

  const search = useCallback(
    (next: string) => {
      history.pushState(null, "", `?${new URLSearchParams({ q: next })}`);
      void run(next);
    },
    [run],
  );

  useEffect(() => {
    const followUrl = () => void run(topicInUrl() ?? firstTopic);
    followUrl();
    addEventListener("popstate", followUrl);
    return () => removeEventListener("popstate", followUrl);
  }, [run, firstTopic]);

  return { topic, state, search };
}

async function fetchPassages(query: string, signal: AbortSignal): Promise<Passage[]> {
  const response = await fetch(`/api/search?${new URLSearchParams({ query })}`, { signal }).catch(() => {
    throw new Error("The server did not answer. Check your connection and try again.");
  });
  const body = (await response.json().catch(() => ({}))) as { results?: Passage[]; error?: string };
  if (!response.ok || !body.results) throw new Error(body.error ?? "The search failed. Try again in a moment.");
  return body.results;
}
