import { useState } from "react";

/** The same search, for an agent. The address is this server's own, so the command works as shown. */
export function ConnectAgent() {
  const command = `claude mcp add --transport http security-docs ${location.origin}/mcp`;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="connect" aria-labelledby="connect-title">
      <h2 id="connect-title">Let your agent look it up</h2>
      <div>
        <p>
          This page is one way in. The other is an MCP server with three tools: search the guidance, read a whole
          section, and list the guides. Run this once and Claude Code can check OWASP while it works on your code.
        </p>
        <pre>
          <code>{command}</code>
        </pre>
        <button type="button" className="action" aria-live="polite" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy the command"}
        </button>
      </div>
    </section>
  );
}
