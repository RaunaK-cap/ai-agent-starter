// The tool registry: which agent gets which tools.
//
// Add a tool in 3 steps:
//   1. Create src/tools/my-tool.ts with defineTool({...})   (copy calculator.ts)
//   2. Import it here
//   3. Add it to the list of the agent that should use it
//
// Give each agent only the tools it needs: fewer tools = better choices and cheaper prompts.

import { calculator } from "./calculator";
import { currentTime } from "./time";
import { fetchUrl } from "./web";
import { searchKnowledge } from "./knowledge";
import { recall, remember } from "./memory";
import { sendEmail } from "./email";

export const assistantTools = [calculator, currentTime, remember, recall, sendEmail];

export const researcherTools = [searchKnowledge, fetchUrl, currentTime];

export const writerTools = [currentTime];

// Every tool, for docs and the dashboard.
export const allTools = [calculator, currentTime, fetchUrl, searchKnowledge, remember, recall, sendEmail];
