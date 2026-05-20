# Muhassib Khata — Agent & Collaborator Guide

WhatsApp-first personal finance tracker. Users send plain-language messages to a WhatsApp Business number; the agent classifies intent, parses the entry, stores it in PostgreSQL, and replies in natural language. A Next.js dashboard provides charts and summaries.

---

## Quick orientation

| Concern | Where to look |
|---|---|
| Database schema | `db/schema.sql` |
| Apply migrations | `npm run db:migrate` |
| Agent pipeline | `lib/agents/` |
| WhatsApp webhook | `app/api/webhook/whatsapp/route.ts` |
| Auth utilities | `lib/auth.ts`, `lib/get-user.ts` |
| Environment vars | `.env.example` → copy to `.env.local` |

---

## Environment setup

```bash
cp .env.example .env.local   # fill in real values
npm install
npm run db:migrate
npm run dev
```

For local WhatsApp testing you need a public HTTPS URL — use ngrok:

```bash
ngrok http 3000
# paste the https URL into NEXT_PUBLIC_APP_URL in .env.local
# register the same URL as your webhook in the Meta dashboard
```

---

## Agent pipeline

```
User WhatsApp message
        ↓
app/api/webhook/whatsapp/route.ts
        ↓
Is phone number a registered user?
   No  → reply "Register at <url>"
   Yes → continue
        ↓
Does message start with /my-agent?
   Yes → lib/agents/orchestrator.ts   (intent classification via claude-haiku)
   No  → lib/agents/add-agent.ts      (parse & store transaction)
        ↓
Sub-agent:
  add        → addItem(userId, input)
  remove     → removeItem(userId, input)
  search     → searchItem / searchByTime
  calculate  → calculateTotal / calculateSavings
        ↓
Claude formats reply → lib/whatsapp.ts → user
```

---

## Adding a new agent / intent

1. Create `lib/agents/my-agent.ts` that exports an async handler:
   ```ts
   export async function myHandler(userId: string, input: string): Promise<string>
   ```
2. Add your intent label to the orchestrator prompt in `lib/agents/orchestrator.ts`.
3. Route the new label in `lib/agents/index.ts`.
4. All DB queries must include `WHERE user_id = $n` — no cross-user access.

---

## Database rules

- PostgreSQL only — parameter style is `$1, $2, ...` (never `?`)
- Always `await pool.query(sql, params)` — never `db.prepare()`
- Monetary values stored as `REAL` in PKR; convert at entry time, store a note
- `transaction_date` = when it happened; `created_at` = when it was logged

---

## Auth rules

- Access token: 15-min JWT in httpOnly cookie `access_token`
- Refresh token: 7-day JWT, hashed in DB, path-locked to `/api/auth/refresh`
- Extract the current user in API routes via `lib/get-user.ts`
- All `/api/` routes (except `/api/auth/*` and `/api/webhook/*`) require a valid access token

---

## Expense categories

`grocery` · `subscriptions` · `gym` · `food` · `personal_shopping` · `income`

---

## Key conventions

- No `?` placeholders — PostgreSQL uses `$1, $2, ...`
- No `db.prepare()` — use `await pool.query()`
- All handlers are async
- All handlers accept `userId` as first argument
- Prompt caching is enabled on system prompts and tools (ephemeral) to reduce cost
