import type { AppConfig } from "../../app.config";

export const appConfig: AppConfig = {
  name: "Day Planner",
  description: "A tiny personal assistant for your to-do list.",
  accent: "#c2410c",
  logo: "☀",
  greeting: "What's on your plate today?",
  placeholder: "Add a task, plan your day…",
  suggestions: [
    "Add a task: finish the demo slides by 4pm",
    "What are my tasks?",
    "Mark task 1 as done",
    "Email me@example.com my task list",
  ],
};
