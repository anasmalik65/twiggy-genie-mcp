import { getToolName, type DynamicToolUIPart, type ToolUIPart } from "ai";

export default function TracePanel({ calls }: { calls: (ToolUIPart | DynamicToolUIPart)[] }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border p-3">
      <h2 className="font-semibold">Tool trace</h2>
      {calls.map((c) => (
        <details key={c.toolCallId} className="text-sm">
          <summary>{getToolName(c)} · {c.state}</summary>
          <pre className="overflow-x-auto text-xs">{JSON.stringify({ input: c.input, output: c.output }, null, 1)}</pre>
        </details>
      ))}
    </div>
  );
}
