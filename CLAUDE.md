# Muhassib Khata — WhatsApp Finance Tracker

A multi-tenant finance tracker that works entirely through WhatsApp. Users message a WhatsApp Business number with plain-language finance entries; the agent parses, categorizes, and stores them. Users query their data with `/my-agent`. A web dashboard provides charts and summaries.

> **Disclaimer:** This project is not affiliated, associated, authorized, endorsed by, or in any way officially connected with WhatsApp or any of its subsidiaries or its affiliates. "WhatsApp" as well as related names, marks, emblems and images are registered trademarks of their respective owners.

---

## How It Works

**Logging a transaction** — any plain message to the bot:
- *"spent 1200 at Carrefour"* → expense / grocery
- *"received 150000 salary"* → income
- *"Netflix subscription 1500"* → expense / subscriptions

**Querying** — prefix with `/my-agent`:
- *"/my-agent how much did I spend this month?"*
- *"/my-agent show me all food expenses this week"*
- *"/my-agent what are my savings for May?"*

The agent replies directly in WhatsApp. The dashboard at `/` gives a visual overview.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Database | PostgreSQL (`pg` pool) |
| Auth | JWT via `jose` + bcrypt via `bcryptjs` |
| WhatsApp | WhatsApp Business Cloud API (Meta) — webhook-based |
| AI | Claude API (`claude-haiku-4-5-20251001`) via Anthropic SDK |
| Styling | Tailwind CSS |
| Package manager | npm |

---

## Folder Structure

```
my-finance-tracker/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                        ← Dashboard UI (protected)
│   ├── login/page.tsx                  ← Login form
│   ├── register/page.tsx               ← Registration form
│   └── api/
│       ├── auth/
│       │   ├── register/route.ts       ← POST: email+password signup
│       │   ├── login/route.ts          ← POST: login, sets httpOnly cookies
│       │   ├── refresh/route.ts        ← POST: rotate refresh token
│       │   └── logout/route.ts         ← POST: revoke token + clear cookies
│       ├── chat/route.ts               ← POST: process message (auth required)
│       ├── dashboard/route.ts          ← GET: monthly stats (auth required)
│       └── webhook/whatsapp/route.ts   ← POST/GET: WhatsApp Business API webhook
├── lib/
│   ├── db.ts                           ← pg Pool singleton
│   ├── claude.ts                       ← Anthropic SDK singleton
│   ├── auth.ts                         ← JWT sign/verify + bcrypt helpers
│   ├── get-user.ts                     ← Extract userId from access_token cookie
│   ├── whatsapp.ts                     ← Send message via WhatsApp Business API
│   └── agents/
│       ├── index.ts                    ← Re-exports all agents and handlers
│       ├── orchestrator.ts             ← Intent classifier
│       ├── add-agent.ts / handlers     ← Add transaction
│       ├── remove-agent.ts / handlers  ← Remove transaction
│       ├── search-agent.ts / handlers  ← Search transactions
│       └── calculation-agent.ts / handlers ← Totals + savings
├── middleware.ts                        ← Protects all routes; redirects to /login
├── db/
│   ├── schema.sql                      ← Source-of-truth PostgreSQL schema
│   └── migrate.ts                      ← Applies schema (npm run db:migrate)
└── .env.local                          ← Secrets (gitignored)
```

---

## Database Schema

```sql
users               — id, email, password_hash, phone_number, phone_verified, created_at
refresh_tokens      — id, user_id, token_hash, expires_at, created_at
transactions        — id, user_id, item_name, amount_pkr, type, category, transaction_date, created_at, notes
salary              — id, user_id, amount_pkr, effective_from, created_at
```

Every query must include `WHERE user_id = $n` — no cross-user data access anywhere.

---

## Auth Flow

- Tokens stored as **httpOnly cookies** (not localStorage — no XSS exposure)
- `access_token`: 15-minute JWT, sent with every request automatically
- `refresh_token`: 7-day JWT, stored in DB (hashed), path-locked to `/api/auth/refresh`
- Refresh rotates the token on each use (old token deleted, new one issued)
- Next.js `middleware.ts` redirects unauthenticated requests to `/login`

---

## WhatsApp Integration

Uses the **WhatsApp Business Cloud API (Meta)** — official, stable, no ToS risk.

### Webhook flow

```
User sends WhatsApp message
        ↓
Meta → POST /api/webhook/whatsapp
        ↓
Is sender's phone number a registered user?
   No  → reply: "Register at [url] to use Muhassib Khata"
   Yes → continue
        ↓
Does message start with /my-agent?
   Yes → Agent mode: query DB + Claude → reply
   No  → Log mode: parse as finance entry + store → confirm reply
```

### Webhook setup requirements
- Public HTTPS URL required (use ngrok locally)
- `GET /api/webhook/whatsapp` must verify `hub.verify_token` from env
- Subscribe to the `messages` webhook field in Meta dashboard
- Outgoing messages use `POST https://graph.facebook.com/v19.0/{PHONE_NUMBER_ID}/messages`

### Required env vars for WhatsApp
```
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_VERIFY_TOKEN=      # you define this; Meta sends it on webhook setup
```

---

## Agent Pipeline

```
User message
     ↓
Orchestrator (claude-haiku) — classifies intent
     ↓
Sub-agent routes:
  add            → addItem(userId, input)       → INSERT transaction
  remove         → removeItem(userId, input)    → DELETE transaction
  search         → searchItem / searchByTime    → SELECT transactions
  calculate_*    → calculateTotal / Savings     → aggregate queries
     ↓
Claude formats result as natural language reply
```

- All handlers are **async** (PostgreSQL is async)
- All handlers take `userId` as first argument — enforces per-user data isolation
- Prompt caching enabled on system prompts and tools (ephemeral) to reduce token cost
- **Non-conversational by design** — agents never ask the user for more details. Each WhatsApp message is stateless (no conversation history), so sub-agents always act on best inference: missing date defaults to today, ambiguous category is inferred from context, ambiguous time period defaults to monthly. Unrecognisable messages return a static hint.
- **One transaction per message** — no matter how many items are mentioned, the add-agent always creates a single transaction. `item_name` = the store/merchant, `amount_pkr` = the total, `notes` = full item breakdown (e.g. "4500 perfume, 3000 kurta, 1500 body spray"). Notes are always populated when any breakdown or context is present.
- **Notes are searchable** — `searchItem` matches on both `item_name` and `notes` (ILIKE), so searching "perfume" will find a transaction stored as "Junaid Jamshed" with "perfume" in notes.
- **"Show/list/share spendings"** routes to `search_by_time` (shows individual items). **"How much/total"** routes to `calculate_total` (shows aggregate). Orchestrator prefers `search_by_time` when ambiguous.
- **Today's date is injected** into every sub-agent system prompt at runtime so `transaction_date` defaults are always accurate.
- **Structured responses** — all agent output is formatted deterministically in code via `format_response` tool interception. No markdown, no bold, no emojis. Notes are shown in add confirmations and search results.

---

## Expense Categories

| Category | Examples |
|---|---|
| `grocery` | Carrefour, Imtiaz, Naheed, vegetables |
| `subscriptions` | Netflix, Spotify, ChatGPT, iCloud |
| `gym` | Membership, protein, fitness equipment |
| `food` | Restaurants, cafes, takeout |
| `personal_shopping` | Clothing, electronics, accessories |
| `income` | Salary, freelance, payments received |
| `utilities` | Electricity, gas, water, phone bill, internet bill (LESCO, SNGPL, KESC) |
| `miscellaneous` | Travel, transport, Uber/Careem/petrol, medical, doctor, pharmacy, personal transfers, gifts, charity, education, home repairs — catch-all for anything that doesn't fit above |

---

## Development Notes

- Monetary values stored as `REAL` in PKR. USD amounts are converted at entry time and stored with a note.
- `transaction_date` = when it happened; `created_at` = when it was logged.
- PostgreSQL parameter style is `$1, $2, ...` — never `?` (that's SQLite).
- Never use `db.prepare()` — that's the old SQLite API. Use `await pool.query(sql, params)`.
- Run `npm run db:migrate` to apply `db/schema.sql` to PostgreSQL.
- JWT secrets in `.env.local` must be changed to long random strings before any deployment.

---

## Environment Variables

```
ANTHROPIC_API_KEY=
DATABASE_URL=postgresql://localhost:5432/finance_tracker
JWT_SECRET=
REFRESH_SECRET=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_VERIFY_TOKEN=
```
