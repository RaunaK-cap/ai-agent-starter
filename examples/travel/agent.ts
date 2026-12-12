// Practice example: a trip planner. Three real, free APIs (no keys):
// weather (reused from the starter), Wikipedia summaries, and currency rates.
// Run it: EXAMPLE=travel bun run dev

import { defineTool, fetchJson, z } from "../../apps/agent/src/tools/helpers";
import { getWeather } from "../../apps/agent/src/tools/weather";

const placeInfo = defineTool({
  name: "place_info",
  description: "A short encyclopedia summary of a country, city or landmark, from Wikipedia.",
  parameters: z.object({ place: z.string().describe("e.g. Japan, Kyoto or Eiffel Tower") }),
  run: async ({ place }, { signal }) => {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(place)}`;
    const data = await fetchJson(url, { signal, headers: { "User-Agent": "adk-starter/1.0" } });
    return { place: data.title, summary: data.extract, url: data.content_urls?.desktop?.page };
  },
  mock: {
    when: /about|visit/i,
    input: (message) => ({ place: message.match(/\b(?:about|visit)\s+([A-Z]\w+)/)?.[1] ?? "Japan" }),
    output: ({ place }) => ({ place, summary: `Sample summary of ${place}. The real tool reads it from Wikipedia.`, url: "https://en.wikipedia.org" }),
  },
});

const convertCurrency = defineTool({
  name: "convert_currency",
  description: "Convert money between currencies at today's rate.",
  parameters: z.object({
    amount: z.number(),
    from: z.string().describe("3-letter code, e.g. USD"),
    to: z.string().describe("3-letter code, e.g. EUR"),
  }),
  run: async ({ amount, from, to }, { signal }) => {
    const data = await fetchJson(`https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`, { signal });
    const rate = data.rates[to.toUpperCase()];
    return { amount, from, to, rate, converted: Math.round(amount * rate * 100) / 100, date: data.date };
  },
  mock: {
    when: /convert|\bin [A-Z]{3}\b|[A-Z]{3} to [A-Z]{3}/,
    input: (message) => {
      const [, amount = "100", from = "USD", to = "EUR"] = message.match(/([\d.]+)\s*([A-Z]{3})\s*(?:to|in)\s*([A-Z]{3})/) ?? [];
      return { amount: Number(amount), from, to };
    },
    output: ({ amount, from, to }) => ({ amount, from, to, rate: 1.5, converted: amount * 1.5, date: "sample" }),
  },
});

export const instructions = `You are a friendly trip planner.
Use get_weather for weather, place_info for facts about a place, and convert_currency for money.
Keep answers short: a few bullet points a traveller can act on.`;

export const tools = [getWeather, placeInfo, convertCurrency];
