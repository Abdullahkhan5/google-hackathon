# Next Steps

## What's Done
- PostgreSQL schema with multi-user support (`users`, `refresh_tokens`, `transactions`, `salary`)
- Auth flow: register, login, refresh, logout API routes (JWT via `jose`, passwords via `bcryptjs`)
- httpOnly cookie-based token storage (access token 15min, refresh token 7 days with rotation)
- Next.js `middleware.ts` protecting all routes — redirects unauthenticated users to `/login`
- Login (`/login`) and Register (`/register`) pages
- All agent handlers migrated from sync SQLite → async PostgreSQL, scoped by `user_id`
- Agent pipeline threads `userId` through to every sub-agent handler
- `/api/chat` and `/api/dashboard` require auth

---

## What's Next

### 1. Phone Number Linking (after registration)

After a user registers, they need to link their WhatsApp phone number so incoming messages can be mapped to their account.

- Add a "Connect WhatsApp" step in the UI after registration (or in account settings)
- User enters their phone number (E.164 format e.g. `+923329860704`)
- `POST /api/user/phone` — saves the phone number to the `users` table (`phone_number` column)
- No verification needed yet — verification will happen implicitly when the webhook receives their first message

**DB query needed:**
```sql
UPDATE users SET phone_number = $1 WHERE id = $2
```

---

### 2. WhatsApp Send Utility (`lib/whatsapp.ts`)

Create a helper that sends a message to a WhatsApp number via the Business Cloud API.

```typescript
// lib/whatsapp.ts
export async function sendWhatsAppMessage(to: string, text: string): Promise<void>
```

- `POST https://graph.facebook.com/v19.0/{PHONE_NUMBER_ID}/messages`
- Headers: `Authorization: Bearer {WHATSAPP_ACCESS_TOKEN}`
- Body: `{ messaging_product: "whatsapp", to, type: "text", text: { body: text } }`
- Required env vars: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`

---

### 3. WhatsApp Webhook (`/api/webhook/whatsapp`)

This is the core integration. Create `app/api/webhook/whatsapp/route.ts` with two handlers:

**GET** — webhook verification (Meta calls this on setup):
```
?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=SOME_NUMBER
```
Return `hub.challenge` as plain text if `hub.verify_token` matches `process.env.WHATSAPP_VERIFY_TOKEN`.

**POST** — incoming message handler:
```
Incoming payload → extract sender phone + message text
      ↓
Look up user by phone_number in users table
      ↓
Not found → sendWhatsAppMessage(sender, "Register at [url] to use Muhassib Khata")
      ↓
Message starts with /my-agent (case-insensitive)?
   Yes → extract query → processMessage(userId, query) → sendWhatsAppMessage(sender, "🤖 " + reply)
   No  → processMessage(userId, message) → sendWhatsAppMessage(sender, reply)
```

Meta webhook payload structure to parse:
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "923329860704",
          "text": { "body": "spent 500 at carrefour" }
        }]
      }
    }]
  }]
}
```

Always return HTTP 200 to Meta immediately (even on errors) — Meta retries if it gets non-200.

---

### 4. Dashboard UI Updates

- Add a **logout button** (calls `POST /api/auth/logout`, redirects to `/login`)
- Add a **"Connect WhatsApp"** prompt/banner if `phone_number` is null on the user's account
- `GET /api/user/me` — returns `{ id, email, phone_number, phone_verified }` for the dashboard to consume

---

### 5. Frontend Token Refresh

The access token expires every 15 minutes. When the dashboard gets a 401 from `/api/dashboard` or `/api/chat`, it should:
1. Call `POST /api/auth/refresh` (refresh token cookie is sent automatically)
2. On success, retry the original request
3. On failure, redirect to `/login`

This can be a small `fetchWithAuth` wrapper used in the dashboard page.

---

### 6. Environment Variables Still Needed

Add these to `.env.local` once you have the Meta credentials:
```
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_VERIFY_TOKEN=    # choose any string, set same value in Meta dashboard
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Order to Build

1. `lib/whatsapp.ts` (small, no dependencies)
2. `POST /api/user/phone` + `GET /api/user/me`
3. `app/api/webhook/whatsapp/route.ts`
4. Dashboard logout button + WhatsApp connect prompt
5. Frontend token refresh wrapper
