// Practice example: a GitHub repo assistant. Reads the public GitHub API (no key needed;
// set GITHUB_TOKEN in .env for higher rate limits). Writing is SIMULATED and needs approval.
// Run it: EXAMPLE=github bun run dev

import { defineTool, z } from "../../apps/agent/src/tools/helpers";

const repoParam = z.string().describe("owner/name, e.g. facebook/react");
const REPO = /\b([\w.-]+\/[\w.-]+)\b/;

async function github(path: string, signal?: AbortSignal): Promise<any> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com${path}`, { headers, signal });
  if (response.status === 404) throw new Error("Repository not found (is it public?)");
  if (response.status === 403) throw new Error("GitHub rate limit reached. Add GITHUB_TOKEN to .env or wait a bit.");
  if (!response.ok) throw new Error(`GitHub answered HTTP ${response.status}`);
  return response.json();
}

const getRepo = defineTool({
  name: "get_repo",
  description: "Facts about a public GitHub repository: stars, forks, language, open issues.",
  parameters: z.object({ repo: repoParam }),
  run: async ({ repo }, { signal }) => {
    const data = await github(`/repos/${repo}`, signal);
    return {
      repo: data.full_name,
      description: data.description,
      stars: data.stargazers_count,
      forks: data.forks_count,
      openIssues: data.open_issues_count,
      language: data.language,
      license: data.license?.spdx_id ?? null,
      updated: data.pushed_at,
      url: data.html_url,
    };
  },
  mock: {
    when: /popular|stars|about|repo/i,
    input: (message) => ({ repo: message.match(REPO)?.[1] ?? "facebook/react" }),
    output: ({ repo }) => ({ repo, description: "Sample repository", stars: 12345, forks: 678, openIssues: 42, language: "TypeScript", license: "MIT", updated: "sample", url: `https://github.com/${repo}` }),
  },
});

const listIssues = defineTool({
  name: "list_issues",
  description: "The newest open issues of a public GitHub repository.",
  parameters: z.object({ repo: repoParam, limit: z.number().int().min(1).max(10).describe("How many, 1-10") }),
  run: async ({ repo, limit }, { signal }) => {
    const data = await github(`/repos/${repo}/issues?state=open&per_page=${limit}`, signal);
    const issues = data.filter((item: any) => !item.pull_request); // the API mixes in pull requests
    return { repo, issues: issues.map((i: any) => ({ number: i.number, title: i.title, author: i.user?.login, comments: i.comments, url: i.html_url })) };
  },
  mock: {
    when: /issues/i,
    input: (message) => ({ repo: message.match(REPO)?.[1] ?? "facebook/react", limit: 5 }),
    output: ({ repo }) => ({
      repo,
      issues: [
        { number: 101, title: "Sample issue: docs typo", author: "sample-user", comments: 2, url: `https://github.com/${repo}/issues/101` },
        { number: 100, title: "Sample issue: crash on start", author: "sample-user", comments: 5, url: `https://github.com/${repo}/issues/100` },
      ],
    }),
  },
});

// Writes need a human click. This one only PRETENDS to create the issue.
const createIssue = defineTool({
  name: "create_issue",
  description: "Open a new issue in a repository (simulated). Only when the user asks for it.",
  parameters: z.object({ repo: repoParam, title: z.string(), body: z.string() }),
  needsApproval: true,
  run: ({ repo, title }) => ({ created: true, simulated: true, repo, title }),
  mock: {
    when: /open an issue|create an issue|file an issue/i,
    input: (message) => ({
      repo: message.match(REPO)?.[1] ?? "my-org/my-app",
      title: message.match(/titled\s+(.+)$/i)?.[1] ?? "New issue",
      body: "Created from Repo Scout.",
    }),
  },
});

export const instructions = `You help people understand public GitHub repositories.
Use get_repo for facts, list_issues for open issues, and create_issue only when the user asks to open one.
Repos are written owner/name. Keep answers short and link to GitHub.`;

export const tools = [getRepo, listIssues, createIssue];
