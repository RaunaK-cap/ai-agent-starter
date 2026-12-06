// The list of tools the agent can use.
//
// Add a tool in 3 steps:
//   1. Create src/tools/my-tool.ts with defineTool({...})   (copy calculator.ts)
//   2. Import it here
//   3. Add it to the list below

import { calculator } from "./calculator";
import { currentTime } from "./time";
import { fetchUrl } from "./web";
import { sendEmail } from "./email";

export const tools = [calculator, currentTime, fetchUrl, sendEmail];
