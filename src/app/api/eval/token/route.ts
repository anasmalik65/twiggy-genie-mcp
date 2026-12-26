import { createUser, issueToken } from "@/lib/auth";
import { errorResponse } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const user = await createUser(await req.json());
    return Response.json({ token: await issueToken(user.id) });
  } catch (e) {
    if (e instanceof Error && (e.name === "ZodError" || e.name === "SyntaxError"))
      return Response.json({ error: "BAD_REQUEST", message: e.message }, { status: 400 });
    return errorResponse(e);
  }
}
