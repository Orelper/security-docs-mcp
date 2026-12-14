import { useState, type FormEvent, type KeyboardEvent } from "react";

interface Props {
  topic: string;
  examples: string[];
  onAsk: (topic: string) => void;
}

/** Past this length the topic no longer fits beside a headline, so it is set smaller. */
const LONG = 26;

/** The page's headline, with the question box standing where its last word would be. */
export function Ask({ topic, examples, onAsk }: Props) {
  const [draft, setDraft] = useState(topic);
  const [shownTopic, setShownTopic] = useState(topic);

  // The topic can change from outside: an example, a shared link, the back button. Refill the box then, and
  // only then, without remounting it, so someone searching by keyboard keeps their place.
  if (shownTopic !== topic) {
    setShownTopic(topic);
    setDraft(topic);
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onAsk(draft.trim());
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <form className="ask" role="search" onSubmit={submit}>
      <h1>
        <label htmlFor="topic">What does OWASP say about</label>
      </h1>
      <textarea
        id="topic"
        name="q"
        className={draft.length > LONG ? "long" : undefined}
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value.replace(/\n/g, " "))}
        onKeyDown={submitOnEnter}
        minLength={3}
        maxLength={300}
        required
        autoComplete="off"
        spellCheck={false}
      />
      <div className="ask-more">
        <p>
          Type a topic or a whole question. You get real passages from the OWASP Cheat Sheets, each with a link to
          where it came from.
        </p>
        <button type="submit" className="action">
          Look it up
        </button>
      </div>
      <ul className="examples" aria-label="Other things to look up">
        {examples.map((example) => (
          <li key={example}>
            <button type="button" onClick={() => onAsk(example)}>
              {example}
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}
