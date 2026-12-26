import { getToolName, type DynamicToolUIPart, type ToolUIPart } from "ai";

export default function TracePanel({ calls }: { calls: (ToolUIPart | DynamicToolUIPart)[] }) {
  return (
    <details open className="shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <summary className="cursor-pointer font-bold text-[#0E4D37]">
        Tool trace <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs">{calls.length}</span>
      </summary>
      {!calls.length && <p className="mt-2 text-sm text-slate-500">Genie’s tool calls appear here.</p>}
      <ol className="mt-3 space-y-2">
        {calls.map((c) => {
          const failed = c.state === "output-error" || c.state === "output-denied" || !!(c.output as { error?: string } | undefined)?.error;
          const done = c.state === "output-available";
          return (
            <li key={c.toolCallId}>
              <details className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-2">
                  <span aria-hidden className={`size-2.5 rounded-full ${failed ? "bg-red-500" : done ? "bg-green-500" : "animate-pulse bg-amber-400"}`} />
                  <code className="font-semibold">{getToolName(c)}</code>
                  <span className="ml-auto text-xs text-slate-500">{failed ? "blocked or failed" : done ? "done" : c.state.replaceAll("-", " ")}</span>
                </summary>
                <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-all text-xs text-slate-700">
                  {JSON.stringify({ input: c.input, output: c.output, error: c.errorText }, null, 2)}
                </pre>
              </details>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
