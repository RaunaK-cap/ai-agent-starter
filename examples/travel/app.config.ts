import type { AppConfig } from "../../app.config";

export const appConfig: AppConfig = {
  name: "Trip Planner",
  description: "Plan a trip: weather, places and currency.",
  accent: "#0f766e",
  logo: "✈",
  greeting: "Where are you going?",
  placeholder: "A city, a country, a budget…",
  suggestions: [
    "What's the weather in Tokyo for my trip?",
    "Tell me about Japan before I visit",
    "Convert 500 USD to JPY",
  ],
};
