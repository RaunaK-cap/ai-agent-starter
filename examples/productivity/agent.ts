// Practice example: a to-do assistant. Tasks live in memory (gone when the server restarts),
// so there is nothing to set up. Reuses the starter's time and (simulated) email tools.
// Run it: EXAMPLE=productivity bun run dev

import { defineTool, z } from "../../apps/agent/src/tools/helpers";
import { currentTime } from "../../apps/agent/src/tools/time";
import { sendEmail } from "../../apps/agent/src/tools/email";

type Task = { id: number; title: string; due: string | null; done: boolean };
const tasks: Task[] = [];

const addTask = defineTool({
  name: "add_task",
  description: "Add a task to the user's to-do list.",
  parameters: z.object({ title: z.string(), due: z.string().nullable().describe("When it is due, in the user's words, or null") }),
  run: ({ title, due }) => {
    const task = { id: tasks.length + 1, title, due, done: false };
    tasks.push(task);
    return task;
  },
  mock: {
    when: /\badd\b|remind me/i,
    input: (message) => {
      const text = message.replace(/^.*?(add a task:?|remind me to)\s*/i, "");
      const [, title = text, due = null] = text.match(/^(.*?)\s+(by .+|at .+|tomorrow.*)$/i) ?? [];
      return { title, due };
    },
  },
});

const listTasks = defineTool({
  name: "list_tasks",
  description: "Show the user's to-do list.",
  parameters: z.object({}),
  run: () => ({ tasks }),
  mock: { when: /my tasks|task list|to-?do list/i, input: () => ({}) },
});

const completeTask = defineTool({
  name: "complete_task",
  description: "Mark a task as done.",
  parameters: z.object({ id: z.number().int() }),
  run: ({ id }) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new Error(`There is no task ${id}`);
    task.done = true;
    return task;
  },
  mock: { when: /\bdone\b|complete|finished/i, input: (message) => ({ id: Number(message.match(/\d+/)?.[0] ?? 1) }) },
});

export const instructions = `You are a calm, practical day planner.
Use add_task, list_tasks and complete_task to manage the to-do list. Use get_current_time when dates matter.
Use send_email only when the user asks to email something (it is simulated and needs approval).
Keep replies to a few lines.`;

export const tools = [addTask, listTasks, completeTask, currentTime, sendEmail];
