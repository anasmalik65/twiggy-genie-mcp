"use client";
import { useState } from "react";

export default function AuthForm({ signup }: { signup?: boolean }) {
  const [error, setError] = useState("");
  const field = "w-full rounded border bg-transparent px-3 py-2";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = signup
      ? { ...f, budget: Number(f.budget), allergens: f.allergens.split(",").map((s) => s.trim()).filter(Boolean) }
      : f;
    const res = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
    if (res.ok) location.href = "/";
    else setError((await res.json()).message ?? "Request failed");
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-3 p-6">
      <h1 className="text-xl font-semibold">{signup ? "Sign up" : "Log in"}</h1>
      <input className={field} name="email" type="email" placeholder="Email" required />
      <input className={field} name="password" type="password" placeholder="Password" minLength={8} required />
      {signup && (
        <>
          <input className={field} name="address" placeholder="Address" required />
          <select className={field} name="city">
            {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={field} name="diet">
            {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d}>{d}</option>)}
          </select>
          <input className={field} name="allergens" placeholder="Allergens, comma separated" />
          <input className={field} name="budget" type="number" min={1} defaultValue={500} />
        </>
      )}
      {error && <p className="text-red-600">{error}</p>}
      <button className="w-full rounded bg-orange-600 py-2 text-white">{signup ? "Create account" : "Log in"}</button>
      <a className="block text-sm underline" href={signup ? "/login" : "/signup"}>{signup ? "I have an account" : "Create an account"}</a>
    </form>
  );
}
