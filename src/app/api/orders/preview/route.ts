import { authed, run } from "@/lib/http";
export const POST = authed((u) => run("preview_order", u, {}));
