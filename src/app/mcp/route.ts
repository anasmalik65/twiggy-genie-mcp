import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/db";
import { tools } from "@/lib/tools/registry";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    // Bearer only: cookies are not accepted on /mcp
    if (!req.headers.get("authorization")) throw new AppError("UNAUTHORIZED", "Bearer token required", 401);
    const user = await requireUser(req);
    const server = new McpServer({ name: "twiggy-genie", version: "0.1.0" });

    for (const [name, t] of Object.entries(tools)) {
      server.registerTool(
        name,
        { description: t.description, inputSchema: t.input, outputSchema: t.output },
        async (args: unknown) => {
          try {
            const out = await (t.run as (u: typeof user, a: unknown) => Promise<object>)(user, args);
            return {
              content: [{ type: "text" as const, text: JSON.stringify(out) }],
              structuredContent: out as Record<string, unknown>,
            };
          } catch (e) {
            const text = e instanceof AppError ? `${e.code}: ${e.message}` : "INTERNAL";
            if (!(e instanceof AppError)) console.error(e);
            return { isError: true, content: [{ type: "text" as const, text }] };
          }
        },
      );
    }

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless, suits serverless
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return await transport.handleRequest(req);
  } catch (e) {
    return errorResponse(e);
  }
}

const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
