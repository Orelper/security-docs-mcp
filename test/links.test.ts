import { expect, it } from "vitest";
import { absoluteLinks } from "../src/store/links.js";

const PAGE = "https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Guide.html";

it.each([
  ["[a](Other_Guide.md#part)", "[a](https://cheatsheetseries.owasp.org/cheatsheets/Other_Guide.html#part)"],
  ["[a](#replay)", `[a](${PAGE}#replay)`],
  ["![d](../assets/flow.png)", "![d](https://cheatsheetseries.owasp.org/assets/flow.png)"],
  ["[a](https://example.com/x.md)", "[a](https://example.com/x.md)"],
  ["[a](javascript:alert(1))", "[a](javascript:alert(1))"],
])("%s", (before, after) => expect(absoluteLinks(before, PAGE)).toBe(after));
