// A real API integration: weather from Open-Meteo (free, no API key).
// The pattern for any API: build the URL, fetch with `signal`, check the status,
// and return only the fields the model needs. Small results = fewer tokens = faster answers.

import { defineTool, fetchJson, z } from "./helpers";

export const getWeather = defineTool({
  name: "get_weather",
  description: "Current weather and a 3-day forecast for a city.",
  parameters: z.object({
    city: z.string().describe("City name, e.g. Lisbon or San Francisco"),
  }),
  run: async ({ city }, { signal }) => {
    // 1. City name -> coordinates.
    const places = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`, { signal });
    const place = places.results?.[0];
    if (!place) throw new Error(`No city called "${city}" was found`);

    // 2. Coordinates -> forecast.
    const params = "current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=3&timezone=auto";
    const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&${params}`, { signal });

    return {
      city: place.name,
      country: place.country,
      now: { temperature: data.current.temperature_2m, condition: describe(data.current.weather_code), wind: data.current.wind_speed_10m },
      days: data.daily.time.map((date: string, i: number) => ({
        date,
        min: data.daily.temperature_2m_min[i],
        max: data.daily.temperature_2m_max[i],
        condition: describe(data.daily.weather_code[i]),
      })),
      units: { temperature: "°C", wind: "km/h" },
    };
  },
  mock: {
    when: /weather|forecast|\brain\b|temperature/i,
    input: (message) => ({ city: message.match(/\b(?:in|for|at)\s+([A-Z][\w-]*(?:\s[A-Z][\w-]*)*)/)?.[1] ?? "Lisbon" }),
    output: ({ city }) => ({
      city,
      country: "Sample country",
      now: { temperature: 21, condition: "Partly cloudy", wind: 12 },
      days: [
        { date: "Day 1", min: 16, max: 23, condition: "Partly cloudy" },
        { date: "Day 2", min: 15, max: 21, condition: "Rain" },
        { date: "Day 3", min: 17, max: 25, condition: "Clear" },
      ],
      units: { temperature: "°C", wind: "km/h" },
    }),
  },
});

// Open-Meteo sends WMO weather codes: https://open-meteo.com/en/docs
function describe(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  return "Thunderstorm";
}
