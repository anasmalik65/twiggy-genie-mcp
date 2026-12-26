import { z } from "zod";
import { requireUser, type User } from "./auth";
import { AppError, errorResponse } from "./db";
import { tools } from "./tools/registry";

export function authed(fn: (u: User, req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      return Response.json(await fn(await requireUser(req), req, await ctx.params));
    } catch (e) {
      if (e instanceof z.ZodError || e instanceof SyntaxError)
        return errorResponse(new AppError("BAD_REQUEST", e.message));
      return errorResponse(e);
    }
  };
}

/** Validates with the MCP tool's schema, then runs the same logic. */
export function run(name: keyof typeof tools, u: User, args: unknown) {
  const t = tools[name];
  return (t.run as (u: User, a: unknown) => Promise<unknown>)(u, t.input.parse(args));
}
