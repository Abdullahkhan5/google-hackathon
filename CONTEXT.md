# Muhassib Khata — Project Context (as of 2026-05-20)

## Project Overview

**Muhassib Khata** (formerly BudgetZen) is an AI-powered personal finance tracker with two surfaces:

| Surface | Stack | Where |
|---|---|---|
| Web App | Next.js + PostgreSQL + WhatsApp Webhook | `google-hackathon/` (root) |
| Mobile App | Flutter + Firebase (Auth, Firestore, Gemini AI) | `google-hackathon/mobile_app/` |

Users send WhatsApp messages to a virtual business number → an agent pipeline parses intent → stores data in PostgreSQL (web) / Firestore (mobile) → replies naturally.

---

## Architecture

### Web Backend Pipeline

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

### Mobile App Architecture

```
Flutter App
    ↓
ServiceManager (lib/services/service_manager.dart)
    ↓
FirebaseDatabaseService OR MockDatabaseService
    ↓
Firebase Auth / Firestore + Gemini AI (gemini-1.5-flash)
```

---

## Key Files

### Web (root)

| File | Purpose |
|---|---|
| `db/schema.sql` | PostgreSQL schema |
| `lib/agents/orchestrator.ts` | Intent classification (Claude Haiku) |
| `lib/agents/add-agent.ts` | Default transaction parser |
| `lib/agents/index.ts` | Agent routing |
| `lib/agents/calculation-agent-handlers.ts` | Calculate totals/savings |
| `app/api/webhook/whatsapp/route.ts` | WhatsApp webhook entry point |
| `lib/auth.ts` | JWT auth utilities |
| `lib/get-user.ts` | Auth middleware for API routes |
| `lib/whatsapp.ts` | WhatsApp message sending |
| `.env.example` | Template for environment variables |

### Mobile App (`mobile_app/`)

| File | Purpose |
|---|---|
| `lib/main.dart` | App entry point |
| `lib/services/service_manager.dart` | Service switcher (Firebase vs Mock) |
| `lib/services/database_service.dart` | Abstract service interface |
| `lib/services/firebase_database_service.dart` | Firebase + Gemini AI implementation |
| `lib/services/mock_database_service.dart` | Local/offline mock implementation |
| `lib/theme/app_theme.dart` | Centralized theme & category colors |
| `lib/screens/chat_screen.dart` | AI chat UI (Gemini agent) |
| `lib/screens/dashboard_screen.dart` | Main dashboard (transactions, charts) |
| `lib/screens/login_screen.dart` | Login screen |
| `lib/screens/register_screen.dart` | Registration screen |
| `lib/screens/settings_screen.dart` | Settings (API keys, mode switching) |
| `pubspec.yaml` | Flutter dependencies |

---

## Transaction Categories

Shared across web and mobile:

| Category | Description |
|---|---|
| `grocery` | Supermarket / grocery purchases |
| `subscriptions` | Netflix, Spotify, etc. |
| `gym` | Fitness and health |
| `food` | Restaurants, takeout |
| `personal_shopping` | Clothing, accessories |
| `income` | Salary, freelance, etc. |
| `utilities` | Electricity, gas, internet bills *(new)* |
| `miscellaneous` | Travel, medical, transport *(new)* |

---

## Database Rules (Web)

- **PostgreSQL only** — parameter style `$1, $2, ...` (never `?`)
- Always `await pool.query(sql, params)` — never `db.prepare()`
- Monetary values stored as `REAL` in PKR
- `transaction_date` = when it happened; `created_at` = when it was logged
- All queries must include `WHERE user_id = $n` — no cross-user access

---

## Auth Rules (Web)

- Access token: 15-min JWT in httpOnly cookie `access_token`
- Refresh token: 7-day JWT, hashed in DB, path-locked to `/api/auth/refresh`
- Extract current user in API routes via `lib/get-user.ts`
- All `/api/` routes (except `/api/auth/*` and `/api/webhook/*`) require valid access token

---

## Mobile App — Feature Status

### Completed ✅

| Feature | Details |
|---|---|
| Firebase Auth | Login, Register, Logout |
| Firestore Integration | Real-time transaction read/write |
| Gemini AI Chat | Text-based expense parsing via `gemini-1.5-flash` |
| Receipt / Image Parsing | Image picker → base64 → Gemini multimodal parsing |
| New Categories | `utilities` and `miscellaneous` added to agent + theme |
| Branding | "BudgetZen" → "Muhassib Khata" across all screens |
| WhatsApp Data Display | Transactions logged via WhatsApp webhook appear in mobile app (both read from the same Firestore collection) |
| Mock Mode | Full offline mode via `MockDatabaseService` for development without Firebase credentials |

### Remaining / Future Work 🚧

| Task | Notes |
|---|---|
| Android/iOS native build | Requires Developer Mode enabled on Windows for symlinks |
| Production deployment | Firebase Admin SDK env vars must be secured |
| WhatsApp message history view | Not yet implemented — users can only view transactions, not the WhatsApp message thread |
| Push notifications | Not implemented |

---

## Mobile App — Developer Notes

### Running Locally

```bash
# In mobile_app/ directory
flutter pub get
flutter run -d chrome    # web (simplest for dev)
flutter run              # pick a connected device/emulator
```

> **Windows Developer Mode** must be enabled for native plugins (e.g., `image_picker`) to work on Android/iOS builds.  
> Go to: Settings → Privacy & Security → For developers → Developer Mode → ON

### Dependencies (key)

```yaml
firebase_core: ^3.13.1
firebase_auth: ^5.5.2
cloud_firestore: ^5.6.9
google_generative_ai: ^0.4.6
image_picker: ^1.1.2
shared_preferences: ^2.5.3
google_fonts: ^6.2.1
fl_chart: ^0.70.2
```

### Environment / Secrets

The app loads:
- `GEMINI_API_KEY` — entered via Settings screen at runtime
- Firebase config — baked into `lib/firebase_options.dart` (generated by FlutterFire CLI)

---

## WhatsApp ↔ Mobile App Data Flow

```
User → WhatsApp (business number)
         ↓
  webhook (Next.js) → PostgreSQL (web)
                    → Firestore (mobile sync path)
                         ↓
              Flutter App reads Firestore in real-time
```

Transactions entered via WhatsApp are visible in the mobile app because the webhook writes to the same Firestore collection that the Flutter app reads. The mobile in-app chat (Gemini) writes directly to Firestore as well, keeping both paths consistent.

---

## Recent Commits Synced to Mobile App

The following main branch changes were ported to the Flutter app:

1. **Rename**: "BudgetZen" → "Muhassib Khata" in all user-facing strings
2. **New categories**: `utilities` and `miscellaneous` added to DB schema, agent prompt, and Flutter theme
3. **Receipt parsing**: `image_picker` dependency added; `processChatMessage()` now accepts `Uint8List imageBytes` and `String? mimeType`; chat screen has image attach button and preview bar
4. **Agent parity**: Gemini prompt in `FirebaseDatabaseService` mirrors the web webhook's system prompt for consistent parsing

---

## Adding a New Agent / Intent (Web)

1. Create `lib/agents/my-agent.ts` exporting:
   ```ts
   export async function myHandler(userId: string, input: string): Promise<string>
   ```
2. Add intent label to orchestrator prompt in `lib/agents/orchestrator.ts`
3. Route the new label in `lib/agents/index.ts`
4. All DB queries must include `WHERE user_id = $n`

---

## Environment Variables (Web)

Copy `.env.example` → `.env.local` and fill in:

```
DATABASE_URL=
ANTHROPIC_API_KEY=
META_VERIFY_TOKEN=
META_ACCESS_TOKEN=
META_PHONE_NUMBER_ID=
NEXT_PUBLIC_APP_URL=
JWT_SECRET=
```

For local WhatsApp testing use ngrok:
```bash
ngrok http 3000
# paste the https URL as webhook in Meta dashboard
```
