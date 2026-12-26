import { z } from "zod";
import { createUser, issueToken, sessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/db";

const creds = z.object({ email: z.email(), password: z.string().min(8).max(72) });

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const c = creds.safeParse(body);
    if (!c.success) return Response.json({ error: "BAD_REQUEST", message: c.error.message }, { status: 400 });
    const user = await createUser(body, c.data.email, c.data.password);
    const token = await issueToken(user.id);
    return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
  } catch (e) { return errorResponse(e); }
}
