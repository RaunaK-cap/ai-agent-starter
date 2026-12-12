// Your app's identity: name, colour, logo, home-page text and suggested prompts.
// The dashboard reads this file. Change it, save, and the page updates.
// (The agent's own instructions live in apps/agent/src/agents/assistant.ts.)

export type AppConfig = {
  name: string; // sidebar, browser tab and the assistant's name
  description: string; // browser metadata: search results and link previews
  accent: string; // the one brand colour (any CSS colour). The default follows the theme.
  logo: string; // an emoji or 1-2 letters, shown next to the name
  greeting: string; // the big line on the new-chat page
  placeholder: string; // text inside the empty message box
  suggestions: string[]; // one-click prompts on the new-chat page
};

export const appConfig: AppConfig = {
  name: "Agent Kit",
  description: "An AI agent with tools, guardrails and human approval.",
  accent: "var(--foreground)",
  logo: "✦",
  greeting: "What should we work on?",
  placeholder: "Ask anything…",
  suggestions: [
    "What's the weather in Lisbon this week?", // real API tool (tools/weather.ts)
    "What is 18% GST on ₹12,499?", // calculator tool
    "Email bob@example.com that the demo is at 5pm", // human approval
    "What time is it in Tokyo?",
  ],
};
