# TopStock — Project Plan

## 1. Vision

TopStock is a **mobile app (iOS + Android)** that teaches people how stock-market
investing works through **risk-free, simulated (paper) trading**. Players invest
*fake* currency, follow real market data, learn through a leveled course system,
get help from an AI tutor, and compete/socialize with other players.

> ⚠️ **Positioning:** This is an *educational simulator*, not a brokerage and not
> financial advice. Every screen that shows trades or AI guidance must carry a
> clear "for educational purposes only — not investment advice" disclaimer (see
> §8 Compliance).

---

## 2. Core Features

| # | Feature | Summary |
|---|---------|---------|
| 1 | **Real-time market data** | Live/near-live quotes via **Finnhub** (REST + WebSocket). |
| 2 | **Paper trading** | Each player gets a virtual cash balance to buy/sell stocks. Portfolio + P&L tracked over time. |
| 3 | **AI tutor (RAG chat)** | Conversational assistant grounded in our own investing-education content (pgvector retrieval + LLM). |
| 4 | **Leveled learning** | Courses & videos gated by level: Beginner → Intermediate → Expert. |
| 5 | **XP & levels** | Players earn XP for successful, *meaningful* investing actions; XP unlocks new content. |
| 6 | **Player chat** | Real-time chat between players via **Stream** (getstream.io). |

---

## 3. Tech Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Mobile app | **React Native + Expo** | Single codebase for iOS + Android. |
| Backend | **FastAPI (Python)** | Async API + WebSocket fan-out. |
| Primary DB | **PostgreSQL** | Source of truth (users, portfolios, trades, content). |
| Vector store | **pgvector** | RAG embeddings (same Postgres instance to start). |
| Cache / pub-sub | **Redis** | Quote caching, rate-limit counters, WebSocket fan-out, sessions. |
| Auth | **Clerk** | `@clerk/clerk-expo` on the app; JWT verification on FastAPI. |
| Player chat | **Stream Chat** | Managed real-time chat + moderation. |
| Market data | **Finnhub** | Quotes, candles, company info, WebSocket trades. |
| AI / RAG | **LLM + embeddings** (see §6) | Provider decisions called out below. |

---

## 4. High-Level Architecture

```
┌─────────────────────────┐
│  Expo App (React Native) │
│  Clerk session • Stream  │
│  Chat SDK • WS client    │
└───────────┬─────────────┘
            │ HTTPS / WSS (Clerk JWT)
┌───────────▼─────────────┐        ┌──────────────┐
│      FastAPI backend     │◄──────►│   Finnhub    │ (REST + WS)
│  • Auth middleware        │        └──────────────┘
│  • Trading engine         │        ┌──────────────┐
│  • XP / leveling          │◄──────►│  LLM + embed │ (RAG)
│  • RAG service            │        └──────────────┘
│  • Stream token issuer    │        ┌──────────────┐
└───┬─────────┬────────────┘◄──────►│   Stream     │ (chat)
    │         │                      └──────────────┘
┌───▼───┐ ┌───▼────────────┐
│ Redis │ │ PostgreSQL +    │
│ cache │ │ pgvector        │
└───────┘ └─────────────────┘
```

**Key flows**
- **Market data:** backend maintains a single Finnhub WebSocket connection,
  caches latest prices in Redis, and fans out to app clients via the backend's
  own WebSocket / Redis pub-sub. *Do not* let every app instance hit Finnhub
  directly (rate limits + leaking the API key).
- **Trading:** app → FastAPI order endpoint → validate against cached price →
  write transaction + update portfolio in a single DB transaction.
- **RAG chat:** app → FastAPI → embed query → pgvector similarity search →
  build prompt with retrieved context → stream LLM response back to app.
- **Player chat:** Stream SDK runs in the app; FastAPI only issues Stream user
  tokens and syncs user identity.

---

## 5. Data Model (first cut)

- **user** — internal id, `clerk_user_id`, display name, level, total XP, created_at.
- **portfolio** — user_id, **cash_balance** (integer cents / Decimal), created_at.
- **holding** — portfolio_id, symbol, quantity, avg_cost_basis.
- **transaction** (immutable ledger) — portfolio_id, symbol, side (BUY/SELL),
  quantity, price, fee, timestamp.
- **xp_event** — user_id, type, xp_delta, ref (e.g. transaction_id), timestamp.
- **course** / **lesson** — title, required_level, media (video URL), order.
- **lesson_progress** — user_id, lesson_id, status, completed_at.
- **doc_chunk** — content text, `embedding vector`, source/title, metadata (RAG).
- **chat_session** / **chat_message** — AI tutor conversation history.

> 💰 **Money rule:** Never use floats for money. Store cash and prices as integer
> **cents** (or `NUMERIC`/`Decimal`). All P&L math goes through one shared module.

---

## 6. Decisions

### Resolved
1. **LLM = Claude.** `claude-haiku-4-5` for low-latency/cheap tutor replies,
   escalating to `claude-sonnet-4-6` for harder questions. Stream responses.
2. **Embeddings = OpenAI.** Use `text-embedding-3-small` (1536 dims) to start →
   `doc_chunk.embedding` is `vector(1536)`. (Note: Claude has no embeddings API,
   so this is a deliberately separate provider — that's expected.)
3. **Market data = Finnhub** (kept). Best free real-time path (US WS + 60/min).
   Re-evaluate Polygon (paid) only if we outgrow the free tier.
4. **Starting balance = $10,000** fake cash (= `1_000_000` cents) on new portfolio.
5. **XP rules** — decided, see §7.
6. **Market hours = 24/7.** Trades always execute against the last cached price;
   no "market closed" state. Simpler and keeps the app interactive at any hour.

### Still to decide
- **App Store framing** (see §8). Not code — it's how the app is *positioned* to
  Apple/Google review so it isn't rejected or mis-rated. Decide before submission:
  - Lead store copy with "learn investing risk-free with virtual money."
  - Make **no real money / no real brokerage / no cash-out** unmistakable.
  - Show disclaimers in screenshots; pick a category + age rating that fit.
  - Goal: avoid the "simulated gambling" classification (fake money + XP +
    leaderboards can trip it) and finance-app scrutiny.

---

## 7. XP / Leveling Rules (decided)

**Trigger:** XP is awarded only when a position is **closed (sold)** *and* the
realized return is **at least ±10%** from cost basis. Trades that close between
−10% and +10% award **no XP** (cuts out noise and churn).

- **Realized gain ≥ +10% → larger XP.** Optionally scale with magnitude (bigger
  gain → more XP), subject to a per-trade cap.
- **Realized loss ≥ −10% → smaller XP.** Losses still teach, so they earn
  something, but noticeably less than an equivalent gain.
- **Learning XP:** completing a lesson / finishing a course also grants XP.
- **Level curve:** e.g. `xp_to_next = base * level^1.5`. Levels gate content
  (L1 → Beginner, L2 → Intermediate, L3+ → Expert).

**Anti-gaming guards** (important — with fake money a player could *deliberately*
lose to farm loss-XP):
- Keep loss-XP small **and** capped per trade.
- Per-trade XP cap on gains too.
- Wash-trade guard: ignore sell+rebuy of the same symbol within N minutes.
- Always compute the ±10% against the **recorded cost basis** from the ledger,
  never client-supplied numbers.

---

## 8. Compliance & Safety (do not skip)

- **Not financial advice.** Persistent disclaimer on trading + AI screens.
- **AI guardrails.** System prompt must refuse personalized "what should *I* buy"
  advice, add disclaimers, and stay grounded in retrieved educational content.
- **App Store / Play review risk.** Fake-money trading + leaderboards can trip
  "gambling/simulated gambling" guidelines. Make the *educational* purpose
  explicit; no real-money cash-out, ever.
- **User-to-user chat = moderation.** Use Stream moderation + reporting/blocking;
  required for App Store approval of social features.
- **Secrets stay server-side.** Finnhub, Stream secret, LLM keys live only in the
  backend, never in the Expo bundle.

---

## 9. Phased Roadmap

**Phase 0 — Foundations**
- Repo scaffolding (Expo app, FastAPI service, Postgres+pgvector+Redis via Docker Compose).
- Clerk auth wired end-to-end (sign up/in on app → JWT verified on backend).

**Phase 1 — Market + Paper Trading (the core loop)**
- Finnhub integration: quotes, candles, WS fan-out via backend + Redis.
- Trading engine: buy/sell, portfolio, holdings, transaction ledger, P&L.
- Portfolio & watchlist screens.

**Phase 2 — Gamification**
- XP engine + level curve, level-up events.
- Course/lesson model, video playback, content gating by level.

**Phase 3 — AI Tutor (RAG)**
- Ingest & chunk educational content → embeddings → pgvector.
- Retrieval + streaming LLM chat with guardrails/disclaimers.

**Phase 4 — Social**
- Stream Chat integration, token issuance, moderation, reporting.

**Phase 5 — Hardening & Launch**
- Rate limiting, observability, error tracking, App Store/Play submission.

---

## 10. Test Checklist

Group tests by component. Aim for unit tests on pure logic (trading, XP),
integration tests on API + DB, and E2E on critical app flows
(**Maestro** or **Detox** for Expo).

### Backend — Trading Engine (highest priority, pure logic)
- [ ] Buy reduces cash by `qty * price (+fee)` and creates/updates a holding.
- [ ] Buy is **rejected** when cash is insufficient (no partial fill, no negative cash).
- [ ] Sell increases cash and reduces holding quantity correctly.
- [ ] Sell is **rejected** when selling more shares than held.
- [ ] Average cost basis recomputed correctly across multiple buys.
- [ ] Realized P&L correct on a sell (proceeds − cost basis).
- [ ] Unrealized P&L correct against latest cached price.
- [ ] All money math uses integer cents / Decimal — **no float drift** (property test).
- [ ] Order against a missing/stale price is rejected gracefully.
- [ ] Concurrent orders on the same portfolio don't corrupt balance (DB transaction / row lock).

### Backend — XP & Leveling
- [ ] New portfolio starts with exactly **$10,000** (1,000,000 cents).
- [ ] Realized gain **≥ +10%** awards XP (gain tier).
- [ ] Realized loss **≥ −10%** awards XP (loss tier, **smaller** than gain tier).
- [ ] Realized return **within ±10%** awards **zero** XP.
- [ ] For equal magnitude, gain XP **>** loss XP.
- [ ] ±10% computed against recorded cost basis, not client input.
- [ ] XP awarded for completing a lesson / course.
- [ ] Level recalculated correctly when XP crosses a threshold.
- [ ] Churn/wash exploit blocked: rapid sell+rebuy of same symbol earns no XP.
- [ ] Per-trade XP cap enforced on both gain and loss tiers.

### Backend — Market Data / Finnhub
- [ ] Quote fetch returns normalized shape; Redis cache hit avoids a Finnhub call.
- [ ] Finnhub rate-limit / 429 handled with backoff (mocked).
- [ ] WebSocket reconnects after a dropped Finnhub connection.
- [ ] Stale cache (older than TTL) is refreshed before being used for an order.

### Backend — Auth (Clerk)
- [ ] Request with a valid Clerk JWT resolves to the correct internal user.
- [ ] Request with missing/expired/invalid JWT → 401.
- [ ] First login auto-provisions a user + starting portfolio (idempotent).

### Backend — RAG AI Tutor
- [ ] Ingestion chunks content and stores embeddings of the expected dimension.
- [ ] pgvector similarity search returns the most relevant chunk for a known query.
- [ ] Prompt includes retrieved context (retrieval actually feeds generation).
- [ ] Guardrail: "what should I personally buy?" → declines + disclaimer.
- [ ] LLM call errors/timeouts return a graceful fallback, not a 500.
- [ ] Responses stream incrementally to the client.

### Backend — Stream Chat
- [ ] Stream user token issued only for an authenticated user, scoped to that user.
- [ ] User identity/profile syncs to Stream on signup/update.

### Mobile App (Expo)
- [ ] Auth flow: sign up → land in app with a funded portfolio.
- [ ] Place a buy order → holding + updated cash reflected in UI.
- [ ] Place a sell order → P&L reflected.
- [ ] Live price updates render via WebSocket without manual refresh.
- [ ] Locked course shows as gated until the required level is reached.
- [ ] AI tutor chat sends a message and renders a streamed reply.
- [ ] Player chat sends/receives a message; block/report works.
- [ ] Disclaimers visible on trading and AI screens.

### Cross-cutting / Non-functional
- [ ] API input validation (negative qty, unknown symbol, bad payloads) → 4xx.
- [ ] Rate limiting on trade + AI endpoints.
- [ ] No secrets present in the Expo bundle (grep build output).
- [ ] DB migrations apply cleanly from empty (CI check).

---

## 11. Suggested Changes vs. Original Plan

1. **Make the trading engine the explicit centerpiece** — it was implied but not
   described; it's the hardest and most important part. Design it first.
2. **Pin down the AI stack** — the plan says "RAG" but not which LLM or embeddings
   provider. pgvector alone isn't enough; you need both (§6).
3. **Add money-handling discipline** — integer cents / Decimal everywhere.
4. **Add compliance from day one** — disclaimers, AI guardrails, chat moderation,
   and App Store "simulated gambling" risk are launch-blockers if ignored.
5. **Centralize Finnhub access in the backend** — for rate limits, caching, and
   key security; don't call Finnhub from the app.
6. **Refine XP to reward learning + realized gains**, with anti-gaming guards.
