# Architecture
```mermaid
flowchart LR
  UI[Chat UI] --> Chat[/api/chat/]
  Chat <--> LLM[Gemini or Groq]
  Ext[MCP clients] --> MCP[/mcp/]
  REST[REST clients] --> API[/api/*/]
  Chat --> Reg[Tool registry: Zod schemas]
  MCP --> Reg
  API --> Reg
  Reg --> Svc[Services + guardrails]
  Svc --> DB[(Supabase Postgres)]
```

## Data model
- `users` 1-n `auth_tokens` (hashed), `confirmations`, `orders`
- `restaurants` 1-n `dishes`
- `users` 1-1 `carts` 1-n `cart_items`
- `confirmations` 1-1 `orders` (unique, single use)

## Safety
- Diet and allergens are checked on add, preview and place; menus hide unsafe dishes.
- `place_order` needs an unexpired confirmation and an unchanged cart, consumed atomically in SQL.
- Above ₹2,000 needs `confirm_high_value`. In the web app every placement also needs a button click.
- Restaurant text is filtered and wrapped in `<untrusted>` tags.

## Trade-offs
- In-process tool registry instead of the agent calling `/mcp`: less latency, but transport bugs are not covered by evals.
- Stateless MCP and time-derived order status suit serverless.
- MCP clients can set `confirm_high_value` themselves; the server cannot prove a human approved.
- Injection filtering is pattern-based and can be bypassed; code checks are the real protection.
- Custom token auth with server-only database access: simple, but no password reset or rate limiting. `/api/eval/token` is public as the contract requires.
- Search filters in application code; fine for 120 restaurants, move to SQL at scale.
- ETA uses straight-line distance from the city centre when the user has no coordinates.
