import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Passage } from "../../src/types";

const SITE = "https://cheatsheetseries.owasp.org/cheatsheets/";

/** The guides link to each other as "Other_Cheat_Sheet.md#part". Point those at the public pages. */
const toPublicUrl = (href: string) => {
  const url = new URL(href.replace(/\.md(?=#|$)/, ".html"), SITE);
  return ["https:", "http:"].includes(url.protocol) ? url.href : "";
};

/** react-markdown never renders raw HTML, so markup inside a guide shows up as text. */
export function PassageCard({ passage }: { passage: Passage }) {
  const { guideTitle, path, text, url } = passage;
  const section = path.at(-1) ?? "Overview";
  const parents = [guideTitle, ...path.slice(0, -1)];

  return (
    <li className="passage">
      <p className="passage-from">{parents.join(" › ")}</p>
      <h2>{section}</h2>
      <div className="passage-text">
        <Markdown remarkPlugins={[remarkGfm]} urlTransform={toPublicUrl} disallowedElements={["img"]}>
          {text}
        </Markdown>
      </div>
      <a className="source" href={url}>
        Read the full section on OWASP
      </a>
    </li>
  );
}
