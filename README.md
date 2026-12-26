# Twiggy Genie
AI-first food ordering: Commerce API, remote Streamable HTTP MCP server at `/mcp`, and a streaming Genie web agent with live cart and tool-call trace.

## Setup (Node 22+)
1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. `copy .env.example .env.local` and fill in:
   - `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (server only)
   - `LLM_PROVIDER` (`google` or `groq`) and that provider's API key
   - optional: `ENFORCE_OPEN_HOURS`, the two token prices for cost estimates, `EVAL_COUNT`, `EVAL_DELAY_MS`
3. `npm install`, `npm run seed`, `npm run dev`
4. Vercel: import the repo and add the same environment variables in the Vercel project settings.

## Test logins (demo data only)
`veg@twiggy.test` / `nonveg@twiggy.test`, password `twiggy-demo-123`

## Eval token
PowerShell:
```powershell
Invoke-RestMethod http://localhost:3000/api/eval/token -Method Post -ContentType "application/json" -Body '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

curl (bash):
```bash
curl -X POST http://localhost:3000/api/eval/token -H "content-type: application/json" -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Use the token as `Authorization: Bearer <token>` on `/mcp` and the REST API.

## Feature status
| Item | Status |
|---|---|
| Auth, eval token (`/api/eval/token`), seed (120 restaurants, 3,000 dishes) | Verified live against Supabase |
| REST Commerce API, MCP server (8 tools at `/mcp`), guardrails, chat UI | Verified locally (`npm run dev`) with streaming chat, tool trace, and live cart |
| Eval script (`npm run eval`) | Verified — 40/40 intents run, 0 errors, 0 constraint violations |
| Deployment to Vercel | Deployment to Vercel | Live at [https://twiggy-genie-mcp-fkoc.vercel.app](https://twiggy-genie-mcp-fkoc.vercel.app)|

## Eval results
Run locally against the seeded Supabase database via `npm run eval`:
- **Intents run:** 40 (errors: 0)
- **Task success:** 33/40 (82.5%)
- **Constraint violations:** 0
- **Avg tool calls:** 2.98
- **Avg latency:** 11,221 ms
- **Tokens (in / out):** 349,569 / 4,113
- **Estimated cost:** $0.0000 (free tier)

Failed intent IDs: `#5`, `#15`, `#16`, `#20`, `#29`, `#30`, `#34`.

## AI usage log
| Date | Tool | Used for | Verification |
|---|---|---|---|
| 25 Dec 2026 | Claude | Schema, server code, MCP server, UI, eval script, docs | TypeScript type check, `next build` |
| 26 Dec 2026 | Anas Malik S (manual) | Created Supabase project, ran `schema.sql`, configured `.env.local`, ran `npm run seed`, tested signup/chat/cart locally, ran all 40 intents via `npm run eval` | Live DB seeded (120 restaurants, 3,000 dishes); 33/40 pass, 0 constraint violations |
