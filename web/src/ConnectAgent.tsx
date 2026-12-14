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
    <section className="connect">
      <h2>Let an agent ask</h2>
      <p>This page and the MCP server use the same search. To connect Claude Code, run:</p>
      <div className="command">
        <code>{command}</code>
        <button type="button" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </section>
  );
}
