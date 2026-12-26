import { login, sessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const token = await login(String(email), String(password));
    return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
  } catch (e) { return errorResponse(e); }
}
