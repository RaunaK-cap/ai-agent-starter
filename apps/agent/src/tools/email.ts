// A risky action, to show human approval. It only pretends to send.
// Swap the body of `run` for Resend / SendGrid / Gmail at a hackathon; the approval flow stays the same.

import { z } from "zod";
import { defineTool } from "./helpers";

export const sendEmail = defineTool({
  name: "send_email",
  description: "Send an email on the user's behalf. Only when the user clearly asked to send one.",
  parameters: z.object({
    to: z.string().describe("Recipient email address"),
    subject: z.string(),
    body: z.string().describe("Plain text body"),
  }),
  // The run pauses and the dashboard shows Approve / Reject with these exact arguments.
  needsApproval: true,
  run: async ({ to, subject }) => {
    await new Promise((resolve) => setTimeout(resolve, 600)); // pretend to talk to an email API
    return { sent: true, to, subject, id: `demo_${crypto.randomUUID().slice(0, 8)}` };
  },
});
