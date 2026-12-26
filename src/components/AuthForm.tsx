"use client";
import { useState } from "react";

const BADGES = ["Allergen-safe", "Budget-locked", "Live MCP"];

export default function AuthForm({ signup }: { signup?: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const field = "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-500 outline-none focus:border-[#0E4D37] focus:ring-2 focus:ring-[#0E4D37]/20";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = signup
      ? { ...f, budget: Number(f.budget), allergens: f.allergens.split(",").map((s) => s.trim()).filter(Boolean) }
      : f;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
      if (res.ok) { location.href = "/"; return; }
      setError((await res.json()).message ?? "Request failed");
    } catch {
      setError("Request failed");
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-dvh items-center gap-10 bg-[#0E4D37] p-6 scheme-light lg:grid-cols-2 lg:p-16">
      <section className="space-y-6 text-white">
        <p className="flex items-center gap-2 text-lg font-bold">
          <span className="grid size-10 place-content-center rounded-full bg-[#FFC928] text-2xl">🧞</span> Genie by Twiggy
        </p>
        <h1 className="text-5xl font-black leading-tight tracking-tight lg:text-7xl">
          Wish for it.<br /><span className="text-[#FFC928]">We’ll pack it.</span>
        </h1>
        <p className="max-w-md text-lg text-emerald-50/90">Tell Genie what you’re craving. It builds your cart and waits for your yes.</p>
        <ul className="flex flex-wrap gap-2">
          {BADGES.map((b) => <li key={b} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0E4D37]">✓ {b}</li>)}
        </ul>
      </section>

      <form onSubmit={submit} className="mx-auto w-full max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-2xl">
        <h2 className="text-2xl font-bold text-[#0E4D37]">{signup ? "Create your account" : "Welcome back"}</h2>
        <input className={field} name="email" type="email" placeholder="Email" aria-label="Email" required />
        <input className={field} name="password" type="password" placeholder="Password" aria-label="Password" minLength={8} required />
        {signup && (
          <>
            <input className={field} name="address" placeholder="Address" aria-label="Address" required />
            <div className="grid grid-cols-2 gap-3">
              <select className={field} name="city" aria-label="City">
                {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((c) => <option key={c}>{c}</option>)}
              </select>
              <select className={field} name="diet" aria-label="Diet">
                {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <input className={field} name="allergens" placeholder="Allergens, comma separated" aria-label="Allergens" />
            <input className={field} name="budget" type="number" min={1} defaultValue={500} aria-label="Budget in rupees" />
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#0E4D37] py-3 font-semibold text-white hover:bg-[#0a3b2a] disabled:opacity-50">
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
        </button>
        <a className="block text-center text-sm font-medium text-[#0E4D37] underline" href={signup ? "/login" : "/signup"}>
          {signup ? "I have an account" : "Create an account"}
        </a>
      </form>
    </main>
  );
}
