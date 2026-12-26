"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import { useEffect, useRef, useState } from "react";
import CartPanel from "./CartPanel";
import TracePanel from "./TracePanel";

const IDEAS = ["Something spicy under ₹300", "Paneer for two", "No peanuts, veg", "A dessert under ₹150"];

const icons = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" fill="none" stroke="#0E4D37" stroke-width="2" stroke-linecap="round" opacity="0.06"><path d="M18 22c4 18 18 26 34 24-14 10-36 2-34-24zm0 0c0-6 4-9 9-9"/><path d="M92 40c0-18 14-24 30-24 0 18-12 28-30 24zm0 0l18-14"/><path d="M50 98h44c-2 16-10 22-22 22s-20-6-22-22zm12-8c-4-6 4-8 0-14m18 14c-4-6 4-8 0-14"/></svg>`;
const doodles = `url("data:image/svg+xml,${encodeURIComponent(icons)}")`;

export default function Chat() {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, addToolApprovalResponse, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const busy = status === "submitted" || status === "streaming";
  const calls = messages.flatMap((m) => m.parts).filter(isToolUIPart);
  const pending = calls.find((c) => getToolName(c) === "place_order" && c.state === "approval-requested");
  const locked = busy || !!pending;
  const confirm = pending?.state === "approval-requested" ? {
    high: !!(pending.input as { confirm_high_value?: boolean }).confirm_high_value,
    answer: (approved: boolean) => { addToolApprovalResponse({ id: pending.approval.id, approved }); },
  } : undefined;

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, status]);

  function send(value: string) {
    if (!value.trim() || locked) return;
    sendMessage({ text: value });
    setText("");
  }

  const scroll = "overflow-y-auto [scrollbar-color:#0E4D3740_transparent] [scrollbar-width:thin]";
  const avatar = <span aria-hidden className="grid size-9 shrink-0 place-content-center rounded-full bg-[#FFC928] text-lg">🧞</span>;

  return (
    <main className="flex min-h-dvh flex-col bg-[#F4F7F5] text-slate-900 scheme-light md:h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-[#0E4D37] px-4 py-3 text-white">
        <p className="text-lg font-black">🧞 Genie <span className="font-medium text-[#FFC928]">by Twiggy</span></p>
        <p className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0E4D37]">
          <span aria-hidden className="grid size-3.5 place-content-center border-2 border-green-600"><span className="size-1.5 rounded-full bg-green-600" /></span>
          Diet &amp; allergen checks active
        </p>
        <button className="rounded-full border border-white/50 px-4 py-1 text-sm hover:bg-white hover:text-[#0E4D37]" onClick={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          location.href = "/login";
        }}>Log out</button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-3 md:grid md:grid-cols-[1fr_23rem] md:grid-rows-[minmax(0,1fr)] md:p-4">
        <section style={{ backgroundImage: doodles }} className="flex h-[75dvh] min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200 md:h-auto">
          <div className={`flex-1 space-y-4 p-4 ${scroll}`} aria-live="polite">
            {!messages.length && (
              <div className="flex min-h-full flex-col items-center justify-center gap-3 text-center">
                <span aria-hidden className="grid size-20 place-content-center rounded-full bg-[#FFC928] text-5xl shadow-md">🧞</span>
                <h1 className="text-3xl font-black text-[#0E4D37]">What’s your wish?</h1>
                <p className="max-w-md text-slate-600">Genie checks your diet, allergens and budget before ordering.</p>
                <div className="mt-2 flex max-w-lg flex-wrap justify-center gap-2">
                  {IDEAS.map((i) => (
                    <button key={i} onClick={() => send(i)} className="rounded-full border border-[#0E4D37]/20 bg-white px-4 py-2 text-sm font-medium text-[#0E4D37] shadow-sm hover:border-[#0E4D37]">{i}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className="space-y-3">
                {m.parts.map((p, i) => {
                  if (p.type === "text" && p.text) {
                    const body = p.text.replace(/<\/?untrusted>/g, "");
                    return m.role === "user" ? (
                      <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-3xl bg-[#0E4D37] px-5 py-2.5 text-white">{body}</p>
                    ) : (
                      <div key={i} className="flex items-start gap-2">
                        {avatar}
                        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-white px-4 py-3 shadow-sm">{body}</p>
                      </div>
                    );
                  }
                  if (isToolUIPart(p) && p.toolCallId === pending?.toolCallId && confirm)
                    return (
                      <div key={i} className={`ml-11 rounded-2xl border-2 bg-white p-4 shadow-sm ${confirm.high ? "border-red-600" : "border-[#0E4D37]"}`}>
                        <p className="mb-3 font-semibold">{confirm.high ? "This order is above ₹2,000. Confirm again to place it." : "Place this order? Check your bill first."}</p>
                        <button className="mr-2 rounded-full bg-[#0E4D37] px-5 py-2 font-bold text-white" onClick={() => confirm.answer(true)}>Confirm Order</button>
                        <button className="rounded-full border border-slate-300 px-5 py-2" onClick={() => confirm.answer(false)}>Cancel</button>
                      </div>
                    );
                  return null;
                })}
              </div>
            ))}
            {busy && <div className="flex items-center gap-2">{avatar}<p className="animate-pulse text-sm font-medium text-[#0E4D37]">Genie is working…</p></div>}
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Something went wrong. Please try again or reload.</p>}
            <div ref={end} />
          </div>

          <form className="m-3 flex items-center gap-2 rounded-full border-2 border-[#0E4D37]/20 bg-white p-1.5 pl-5 shadow-md focus-within:border-[#0E4D37]"
            onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input className="min-w-0 flex-1 bg-transparent outline-none" value={text} onChange={(e) => setText(e.target.value)}
              aria-label="Message Genie" placeholder={pending ? "Confirm or cancel the order first" : "Something spicy under ₹300..."} />
            <button aria-label="Send" disabled={locked || !text.trim()} className="grid size-11 shrink-0 place-content-center rounded-full bg-[#0E4D37] text-white disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </button>
          </form>
        </section>

        <aside className={`flex min-h-0 flex-col gap-4 ${scroll}`}>
          <CartPanel refresh={`${status}-${calls.length}`} confirm={confirm} />
          <TracePanel calls={calls} />
        </aside>
      </div>
    </main>
  );
}
