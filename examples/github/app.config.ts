import type { AppConfig } from "../../app.config";

export const appConfig: AppConfig = {
  name: "Repo Scout",
  description: "Ask about any public GitHub repository.",
  accent: "#1f2937",
  logo: "⌘",
  greeting: "Which repo should we look at?",
  placeholder: "owner/name, e.g. vercel/next.js",
  suggestions: [
    "How popular is facebook/react?",
    "Show open issues in openai/openai-agents-js",
    "Open an issue in my-org/my-app titled Fix the login button",
  ],
};
