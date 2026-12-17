# Anchorline Capital · News-Driven Trading Pilot

An autonomous agent that trades Anchorline's $100,000 **Alpaca paper** account from public news and SEC filings, under the investment committee's rules, with no human in the loop. 

**Live dashboards:** `/karthik` (investment head) · `/owner` (Mr Anand) · `/family/iyer` (representative client family) · `/` (index)

## What it does every run

1. **Reads its inbox** (Gmail IMAP). Emails from the authorised pilot address (`squad_1@pg27.mesaschool.co`) are classified by the LLM. Condition changes become a validated rules patch that applies from then on, and the system replies to confirm. Questions get an answer. Emails from any other sender are logged but never obeyed, which protects against spoofed "owner" instructions and prompt injection.
2. **Reconciles with the broker.** Pending entries become open trades. Positions that disappeared (bracket stop or target hit, or a sell order we placed) become closed trades with exit price, P&L and return.
3. **Learns.** Every closed trade updates the trust weight of its *source × event type* (e.g. `benzinga|analyst`, `sec-edgar-8k|m&a`). A +5% trade raises it by about 10% and a −5% trade lowers it by about 10%, within [0.3, 1.6]. A source that keeps leading the system wrong drops below the buy threshold and stops generating trades.
4. **Enforces exits.** A position is sold by its 3rd trading day (entry day = day 1), on stop-loss or take-profit, on materially negative news, at the end of the pilot window, or when its symbol is blocked. Any position that drifts above the 10% cap is trimmed.
5. **Finds new trades.** It pulls company-specific news from **Alpaca News** (Benzinga wire) and **SEC EDGAR live 8-K filings** (CIK→ticker mapped), drops roundups that tag more than 3 tickers, and dedupes against everything it has already seen. One LLM call (Gemini Flash by default, or Claude) returns buy/sell/skip, the event type, a 0–100 conviction, and a written reason for each item.
6. **Sizes and places orders.** Score = conviction × source trust. Buys need score ≥ `minScore`. Each position is about 8% of equity (scaled by score, never above the 10% cap), uses only free cash above the 10% reserve, and never uses margin. Entries are **bracket orders** with a stop-loss (−3%) and take-profit (+5%), so a single bad decision is capped even between runs.
7. **Reports.** Before each US open it emails Karthik what was bought and why (with the news link), what was sold and how it did, open positions, emails received, rules in force, and the AI cost. On a quiet day it explains why nothing was done.
8. **Records the run**, including tokens and cost, for the cost-per-day panel.

## Schedule (all automatic)

| Run | UTC | IST | Does |
|---|---|---|---|
| `open` | 13:00–13:59 | ~6:30–7:30 pm | inbox, reconcile, overdue exits, new entries (fill at open), **daily email report** |
| `mid` | 17:00 | ~10:30 pm | inbox, reconcile, exits, new entries |
| `close` | 20:00 | ~1:30 am | inbox, reconcile, day-3 exits, end-of-pilot flatten |

These come from Vercel Cron (`vercel.json`). The optional GitHub Actions workflow (`.github/workflows/scheduler.yml`) adds hourly runs during market hours. Runs take a lock so two triggers cannot double-trade, and the report is sent once per day.

## Components map

```mermaid
flowchart LR
  subgraph Sources
    N1[Alpaca News API<br/>Benzinga wire]
    N2[SEC EDGAR<br/>live 8-K feed]
    IN[Gmail inbox<br/>Karthik's emails]
  end
  CRON[Vercel Cron / GitHub Actions] --> RUN[/api/run<br/>engine.ts/]
  IN --> RUN
  N1 --> RUN
  N2 --> RUN
  RUN <--> LLM[Gemini Flash / Claude<br/>decisions + email parsing]
  RUN <--> ALP[Alpaca PAPER broker<br/>bracket orders, positions]
  RUN <--> DB[(Supabase<br/>trades · news · trust · rules · runs · emails · reports)]
  RUN --> OUT[Gmail SMTP<br/>daily report + replies]
  DB --> UI[Next.js dashboards<br/>Karthik · Owner · Family]
  ALP --> UI
```

| File | Role |
|---|---|
| `lib/engine.ts` | The run pipeline: inbox → reconcile → exits → trim → entries → report |
| `lib/news.ts` | Alpaca News + SEC 8-K ingestion and filtering |
| `lib/llm.ts` | Gemini / Anthropic JSON calls with token and cost metering |
| `lib/rules.ts` | Committee rules, defaults, validated patching from email |
| `lib/trust.ts` | Source-trust learning |
| `lib/alpaca.ts` | Broker client (refuses to run if not pointed at the paper endpoint) |
| `lib/email.ts`, `lib/report.ts` | Gmail send/receive and the daily report |
| `app/*` | Dashboards; `app/api/run` is the scheduler endpoint |
| `supabase/schema.sql` | Database tables |

## Guardrails

- Paper endpoint is hard-checked; the system refuses to run against live trading.
- Long-only, no margin; cash never drops below the reserve (pending orders included, 2% slippage buffer).
- Max 10% per stock (trimmed if price drift pushes it over), max open positions, max new trades per day.
- Stop-loss on every entry, both at the broker (bracket) and in software as a backup.
- News text and non-authorised emails are treated as data, not instructions.

## Deploy

1. **Supabase:** create a project, open SQL Editor, run `supabase/schema.sql`. Copy the Project URL and `service_role` key.
2. **Alpaca:** sign up, choose the Paper account, and generate API keys.
3. **Gemini:** get a key at aistudio.google.com (or set `LLM_PROVIDER=anthropic` and use a Claude key).
4. **Gmail:** use a dedicated Gmail account. Turn on 2-Step Verification, create an App Password, and enable IMAP in Gmail settings.
5. **GitHub:** push this folder to a **public** repo.
6. **Vercel:** import the repo, add every variable from `.env.example`, and deploy. Set `PUBLIC_URL` to the deployment URL and redeploy.
7. **First run:** open `https://<app>/api/run?phase=auto&report=1&key=<CRON_SECRET>`. You get JSON back, a report email arrives, and the dashboard fills in.

*Learning exercise. Paper money only. Not investment advice.*
