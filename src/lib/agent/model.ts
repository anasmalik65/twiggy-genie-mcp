import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";

export const model = () =>
  process.env.LLM_PROVIDER === "groq"
    ? groq(process.env.GROQ_MODEL || "openai/gpt-oss-120b")
    : google(process.env.GOOGLE_MODEL || "gemini-3.5-flash-lite");
