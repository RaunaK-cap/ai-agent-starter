import type { ToolCall } from "@/lib/run-view";
import { JsonBlock } from "./json-block";

// Add a case here for a custom tool. Other tools work with the default preview.
export function ResultBody({ call }: { call: ToolCall }) {
  const data = call.output;
  if (!data || typeof data !== "object") return <JsonBlock value={data} />;
  if ("error" in data) return <p className="text-destructive">{String(data.error)}</p>;

  switch (call.tool) {
    case "get_repo":
      if ("repo" in data && "stars" in data && "forks" in data)
        return <p>{String(data.repo)} · {String(data.stars)} stars · {String(data.forks)} forks</p>;
      break;
    case "list_tasks":
      if ("tasks" in data && Array.isArray(data.tasks)) {
        if (!data.tasks.length) return <p>No tasks yet.</p>;
        return <ul>{data.tasks.map(task => (
          <li key={task.id} className={task.done ? "line-through" : ""}>
            {task.id}. {task.title} {task.due}
          </li>
        ))}</ul>;
      }
      break;
    case "fetch_url":
    case "place_info":
      if ("url" in data && typeof data.url === "string" && /^https?:\/\//i.test(data.url))
        return <a className="underline" href={data.url} target="_blank" rel="noreferrer">{data.url}</a>;
      break;
    case "calculator":
      if ("expression" in data && "result" in data)
        return <p className="text-lg">{String(data.expression)} = <strong>{String(data.result)}</strong></p>;
      break;
    case "get_current_time":
      if ("local" in data) return <p>{String(data.local)}</p>;
      break;
    case "send_email":
      if ("simulated" in data && data.simulated) return <p>Simulation complete. No email was sent.</p>;
      break;
    case "get_weather":
      if ("now" in data && "days" in data) return <Forecast weather={data as Weather} />;
      break;
  }
  return <JsonBlock value={data} />;
}

type Weather = {
  city: string;
  now: { temperature: number; condition: string };
  days: { date: string; min: number; max: number; condition: string }[];
};

function Forecast({ weather }: { weather: Weather }) {
  return (
    <>
      <p className="mb-2 text-lg font-medium">{weather.city} · {weather.now.temperature}°C · {weather.now.condition}</p>
      {weather.days.map(day => (
        <div key={day.date} className="flex flex-wrap justify-between gap-2 border-t py-2 text-xs tabular-nums">
          <span>{day.date}</span><span>{day.condition}</span><span>{day.min}° / {day.max}°</span>
        </div>
      ))}
    </>
  );
}
