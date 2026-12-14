import { useCallback, useEffect, useRef, useState } from "react";
import type { Passage } from "../../src/types";

export type SearchState =
  | { status: "idle" }
  | { status: "loading"; question: string }
  | { status: "error"; question: string; message: string }
  | { status: "done"; question: string; results: Passage[] };

const questionInUrl = () => new URLSearchParams(location.search).get("q") ?? "";

/** Runs searches and keeps the question in the address bar, so a result can be shared or reloaded. */
export function useSearch() {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const request = useRef<AbortController>(undefined);

  const run = useCallback(async (question: string) => {
    request.current?.abort();
    if (!question) return setState({ status: "idle" });

    const current = new AbortController();
    request.current = current;
    setState({ status: "loading", question });
    try {
      const results = await fetchPassages(question, current.signal);
      setState({ status: "done", question, results });
    } catch (error) {
      if (current.signal.aborted) return;
      setState({ status: "error", question, message: error instanceof Error ? error.message : String(error) });
    }
  }, []);

  const search = useCallback(
    (question: string) => {
      history.pushState(null, "", `?${new URLSearchParams({ q: question })}`);
      void run(question);
    },
    [run],
  );

  useEffect(() => {
    const followUrl = () => void run(questionInUrl());
    followUrl();
    addEventListener("popstate", followUrl);
    return () => removeEventListener("popstate", followUrl);
  }, [run]);

  return { state, search };
}

async function fetchPassages(question: string, signal: AbortSignal): Promise<Passage[]> {
  const response = await fetch(`/api/search?${new URLSearchParams({ query: question })}`, { signal }).catch(() => {
    throw new Error("The server did not answer. Check your connection and try again.");
  });
  const body = (await response.json().catch(() => ({}))) as { results?: Passage[]; error?: string };
  if (!response.ok || !body.results) throw new Error(body.error ?? "The search failed. Try again in a moment.");
  return body.results;
}
