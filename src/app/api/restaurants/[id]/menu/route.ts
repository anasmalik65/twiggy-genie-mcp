import { authed, run } from "@/lib/http";
export const GET = authed((u, _req, p) => run("get_menu", u, { restaurant_id: p.id }));
