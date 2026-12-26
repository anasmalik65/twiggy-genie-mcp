import { authed, run } from "@/lib/http";

const NUMERIC = ["max_price", "min_rating", "max_eta", "min_spice", "max_spice", "limit"];

export const GET = authed((u, req) => {
  const q: Record<string, unknown> = Object.fromEntries(new URL(req.url).searchParams);
  for (const k of NUMERIC) if (k in q) q[k] = Number(q[k]);
  if ("veg_only" in q) q.veg_only = q.veg_only === "true";
  return run("search_restaurants", u, q);
});
