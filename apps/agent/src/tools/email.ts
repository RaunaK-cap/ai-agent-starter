// A risky action, to show human approval. It is SIMULATED: nothing is ever sent.
// Swap the body of `run` for Resend / SendGrid / Gmail at a hackathon; the approval flow stays the same.

import { defineTool, z } from "./helpers";

export const sendEmail = defineTool({
  name: "send_email",
  description: "Send an email on the user's behalf (simulated in this starter). Only when the user clearly asked to send one.",
  parameters: z.object({
    to: z.string().describe("Recipient email address"),
    subject: z.string(),
    body: z.string().describe("Plain text body"),
  }),
  // The run pauses and the dashboard shows Approve / Reject with these exact arguments.
  needsApproval: true,
  run: async ({ to, subject }, { signal }) => {
    await new Promise((resolve) => setTimeout(resolve, 600)); // pretend to talk to an email API
    signal?.throwIfAborted();
    return { sent: true, simulated: true, to, subject, id: `sim_${crypto.randomUUID().slice(0, 8)}` };
  },
  mock: {
    when: /\be-?mail\b/i,
    input: (message) => ({
      to: message.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? "bob@example.com",
      subject: "Quick update",
      body: `Hi,\n\n${message.replace(/^.*?\bthat\b\s*/i, "").replace(/^./, (c) => c.toUpperCase())}.\n\nThanks!`,
    }),
  },
});
