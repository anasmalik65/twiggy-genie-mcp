import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, tool, toUIMessageStream, type ToolSet } from "ai";
import { model } from "@/lib/agent/model";
import { prompt } from "@/lib/agent/prompt";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/db";
import { run } from "@/lib/http";
import { tools } from "@/lib/tools/registry";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const { messages } = await req.json();
    const set: ToolSet = Object.fromEntries(
      (Object.keys(tools) as (keyof typeof tools)[]).map((name) => [name, tool({
        description: tools[name].description,
        inputSchema: tools[name].input,
        execute: async (args: unknown) => {
          try { return await run(name, user, args); }
          catch (e) {
            if (e instanceof AppError) return { error: e.code, message: e.message };
            throw e;
          }
        },
      })]),
    );
    const result = streamText({
      model: model(),
      instructions: prompt(user),
      messages: await convertToModelMessages(messages.slice(-30), { tools: set }),
      tools: set,
      stopWhen: isStepCount(8),
      toolApproval: { place_order: "user-approval" }, // enforced by code: needs a button click
    });
    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        tools: set,
        messageMetadata: ({ part }) => (part.type === "finish" ? { usage: part.totalUsage } : undefined),
      }),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
