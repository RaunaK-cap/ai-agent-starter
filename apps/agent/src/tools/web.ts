// Read a web page. Shows a tool INPUT guardrail: blockPrivateUrls stops the model from
// fetching localhost or internal IPs (an attack called SSRF) before the tool even runs.

import { defineTool, z } from "./helpers";
import { blockPrivateUrls, redactSecretsInOutput } from "../guardrails/tool";

const MAX_CHARS = 8000; // keep tool results small: every character costs tokens

export const fetchUrl = defineTool({
  name: "fetch_url",
  description: "Download a public web page and return its readable text. Use it to read a link the user gave or to check facts.",
  parameters: z.object({
    url: z.string().describe("Full http(s) URL"),
  }),
  inputGuardrails: [blockPrivateUrls],
  outputGuardrails: [redactSecretsInOutput],
  run: async ({ url }, { signal }) => {
    const response = await fetch(url, { headers: { "User-Agent": "adk-agent/1.0" }, signal });
    if (!response.ok) throw new Error(`The page answered HTTP ${response.status}`);
    const html = await response.text();
    const text = htmlToText(html);
    return { url, title: html.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim(), text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS };
  },
  mock: {
    when: /https?:\/\//i,
    input: (message) => ({ url: message.match(/https?:\/\/\S+/i)![0] }),
    output: ({ url }) => ({ url, title: "Sample page", text: "This is sample text standing in for the real page in mock mode.", truncated: false }),
  },
});

function htmlToText(html: string) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
