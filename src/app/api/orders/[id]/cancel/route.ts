import { authed, run } from "@/lib/http";
export const POST = authed((u, _req, p) => run("cancel_order", u, { order_id: p.id }));
