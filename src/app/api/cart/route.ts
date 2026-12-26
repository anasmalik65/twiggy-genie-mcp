import { authed, run } from "@/lib/http";
export const GET = authed((u) => run("view_cart", u, {}));
export const POST = authed(async (u, req) => run("add_to_cart", u, await req.json()));
