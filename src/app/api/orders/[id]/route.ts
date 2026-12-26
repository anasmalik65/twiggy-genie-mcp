import { authed, run } from "@/lib/http";
export const GET = authed((u, _req, p) => run("track_order", u, { order_id: p.id }));
