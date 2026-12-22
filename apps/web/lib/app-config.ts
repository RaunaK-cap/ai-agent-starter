// The app config the dashboard shows: your app.config.ts, or a practice example's
// when the backend runs one (EXAMPLE=travel in the root .env).

import { appConfig as starter } from "../../../app.config";
import { appConfig as travel } from "../../../examples/travel/app.config";
import { appConfig as github } from "../../../examples/github/app.config";
import { appConfig as productivity } from "../../../examples/productivity/app.config";

const examples = { travel, github, productivity };

export const appConfig = examples[process.env.EXAMPLE as keyof typeof examples] ?? starter;

// The Shark theme has its own big line on the new-chat page.
export const sharkGreeting = "what’s on your mind?";
