import { db, unwrap } from "@/lib/db";
import { authed, run } from "@/lib/http";

export const GET = authed(async (u) => ({
  orders: unwrap(await db().from("orders").select("id, total, status, placed_at")
    .eq("user_id", u.id).order("placed_at", { ascending: false }).limit(20)),
}));
export const POST = authed(async (u, req) => run("place_order", u, await req.json()));
