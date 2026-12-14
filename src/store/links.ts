/**
 * The guides link to each other as "Other_Cheat_Sheet.md#part" and to themselves as "#part". Outside their folder
 * those lead nowhere, so make every relative link point at the public page.
 */
export function absoluteLinks(markdown: string, pageUrl: string): string {
  return markdown.replace(/\]\((?![a-z][a-z0-9+.-]*:)([^)\s]+)/gi, (link, href: string) => {
    const page = href.replace(/\.md(?=#|$)/, ".html");
    return URL.canParse(page, pageUrl) ? `](${new URL(page, pageUrl).href}` : link;
  });
}
