// No login in the template: each browser gets a random id, saved locally,
// so long-term memory (remember / recall) belongs to "you". Replace with real auth later.

let cached: string | null = null;

export function userId(): string {
  if (cached) return cached;
  if (typeof window === "undefined") return "local";
  try {
    cached = localStorage.getItem("adk-user-id");
    if (!cached) {
      cached = `user_${crypto.randomUUID().slice(0, 8)}`;
      localStorage.setItem("adk-user-id", cached);
    }
  } catch {
    cached = "local";
  }
  return cached;
}
