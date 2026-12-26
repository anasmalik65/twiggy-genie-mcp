"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import { useState } from "react";
import CartPanel from "./CartPanel";
import TracePanel from "./TracePanel";

export default function Chat() {
  const [text, setText] = useState("");
  const { messages, sendMessage, addToolApprovalResponse, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const busy = status === "submitted" || status === "streaming";
  const calls = messages.flatMap((m) => m.parts).filter(isToolUIPart);
  const waiting = calls.some((c) => c.state === "approval-requested");

  return (
    <main className="grid h-dvh gap-4 p-4 md:grid-cols-[1fr_22rem]">
      <section className="flex min-h-0 flex-col rounded-xl border">
        <header className="flex justify-between border-b p-3 font-semibold">
          Twiggy Genie
          <button className="text-sm underline" onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            location.href = "/login";
          }}>Log out</button>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "text-right" : ""}>
              {m.parts.map((p, i) => {
                if (p.type === "text")
                  return <p key={i} className="inline-block whitespace-pre-wrap rounded-lg bg-gray-500/10 px-3 py-2">{p.text}</p>;
                if (isToolUIPart(p) && getToolName(p) === "place_order" && p.state === "approval-requested") {
                  const high = (p.input as { confirm_high_value?: boolean }).confirm_high_value;
                  const answer = (approved: boolean) => addToolApprovalResponse({ id: p.approval.id, approved });
                  return (
                    <div key={i} className="rounded-lg border-2 border-orange-500 p-3">
                      <p>{high ? "This order is above ₹2,000. Confirm again to place it." : "Place this order? Check the cart first."}</p>
                      <button className="mr-2 rounded bg-orange-600 px-3 py-1 text-white" onClick={() => answer(true)}>Confirm</button>
                      <button className="rounded border px-3 py-1" onClick={() => answer(false)}>Cancel</button>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          ))}
          {error && <p className="text-red-600">Something went wrong. Please try again or reload.</p>}
        </div>
        <form className="flex gap-2 border-t p-3" onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || busy || waiting) return;
          sendMessage({ text });
          setText("");
        }}>
          <input className="flex-1 rounded border bg-transparent px-3 py-2" value={text}
            onChange={(e) => setText(e.target.value)} placeholder="What would you like to eat?" />
          <button className="rounded bg-orange-600 px-4 text-white disabled:opacity-50" disabled={busy || waiting}>Send</button>
        </form>
      </section>
      <aside className="flex min-h-0 flex-col gap-4">
        <CartPanel refresh={`${status}-${calls.length}`} />
        <TracePanel calls={calls} />
      </aside>
    </main>
  );
}
