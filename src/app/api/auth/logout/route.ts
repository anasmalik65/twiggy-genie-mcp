import { revoke, sessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/db";

export async function POST(req: Request) {
  try {
    await revoke(req);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", 0) } });
  } catch (e) { return errorResponse(e); }
}
