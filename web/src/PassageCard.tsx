import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Passage } from "../../src/types";

const SITE = "https://cheatsheetseries.owasp.org/cheatsheets/";

/** The guides link to each other as "Other_Cheat_Sheet.md#part". Point those at the public pages. */
const toPublicUrl = (href: string) => {
  const url = new URL(href.replace(/\.md(?=#|$)/, ".html"), SITE);
  return ["https:", "http:"].includes(url.protocol) ? url.href : "";
};

/** GitHub's "[!WARNING]" marks are not standard Markdown. Turn them into a bold word. */
const readable = (markdown: string) =>
  markdown.replace(/\[!(\w)(\w*)\]\s*/g, (_, first: string, rest: string) => `**${first}${rest.toLowerCase()}:** `);

/** react-markdown never renders raw HTML, so markup inside a guide shows up as text. */
export function PassageCard({ passage }: { passage: Passage }) {
  const { path, text, url } = passage;
  const guide = passage.guideTitle.replace(/ Cheat ?Sheet$/, "");
  const section = path.at(-1) ?? guide;

  return (
    <li className="passage">
      <div className="passage-source">
        <h3>{section}</h3>
        <p>{path.length > 0 ? `From the ${guide} guide` : "From the start of the guide"}</p>
        <a href={url}>Open it at OWASP</a>
      </div>
      <div className="passage-text">
        <Markdown remarkPlugins={[remarkGfm]} urlTransform={toPublicUrl} disallowedElements={["img"]}>
          {readable(text)}
        </Markdown>
      </div>
    </li>
  );
}
