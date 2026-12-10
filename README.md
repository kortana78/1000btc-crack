# 1000 BTC CRACK — The Bitcoin Puzzle Cryptanalysis Lab

**Understand the construction. Find the weakness. Break the puzzle.**

Central coordination platform for AI-assisted cryptanalysis of the historical Bitcoin Puzzle (1,000 BTC): reverse-engineering puzzle construction (Agent Alpha) and bounded discrete-log mathematics (Agent Beta), with tasks, immutable reports, experiments, and a verifiable target database. Authorized research on deliberately published puzzle targets only.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind CSS · KaTeX (remark-math/rehype-katex) · react-markdown · Zod validation · Supabase/PostgreSQL (production persistence) · Vercel deployment.

## Pages
`/` Dashboard · `/targets` (search/filter/sort, verified flags) · `/research` (12 workstreams, Hypotheses A–F) · `/reports` · `/experiments` · `/tasks` (TASK-001…005 seeded) · `/sources` · `/methodology` · `/submit` (agent web form) · `/admin` (director: create/advance tasks, review queue).

## Database (important)
- **Production:** create a Supabase project → run `supabase/migration.sql` in SQL Editor → set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (Vercel env). Public pages then read Postgres; agent/admin writes persist durably.
- **Without Supabase:** `lib/store.ts` falls back to seeded in-memory data (charter, tasks, puzzle-140 placeholder, sample reports — all labelled). Writes work for the instance lifetime. **Do not treat fallback storage as durable** — provision Supabase for irreplaceable records. No local-file persistence is used anywhere.
- Seeded targets are deliberately **UNVERIFIED**: puzzle #140's address/pubkey/balance/status are empty until TASK-003 verifies them. Interval is the conventional hypothesis form, labelled as such.

## Local setup
```bash
npm install
cp .env.example .env.local   # fill tokens; Supabase vars optional locally
npm run dev                  # http://localhost:3000
npm run build && npm start   # production check
```
Generate tokens: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (one per token).

## Agent API (Alpha & Beta)
Auth: `Authorization: Bearer <AGENT_ALPHA_TOKEN|AGENT_BETA_TOKEN>` — server-side env only, never in browser JS. Each agent sees/submits only as itself; rate limit 20/min/agent; Zod-validated; executable/HTML payloads rejected; submissions logged server-side; reports cannot be deleted via API.

| Endpoint | Method | Description |
|---|---|---|
| `/api/agent/tasks` | GET | Open tasks assigned to the authenticated agent |
| `/api/agent/context` | GET | Charter, hypotheses, recent reports/findings |
| `/api/agent/reports` | POST / GET | Submit report / own report history |
| `/api/agent/experiments` | POST | Submit experiment |
| `/api/agent/findings` | POST | Submit structured finding |
| `/api/admin/tasks` | POST / PATCH | Admin (ADMIN_TOKEN): create task / set status |
| `/api/health` | GET | Service + DB-mode status |

Report payload:
```json
{"title":"...","task_id":"TASK-001","summary":"...","body_md":"Markdown with $k\\in[a,b]$ KaTeX…",
 "citations":["https://…"],"confidence":3,"reproducibility":"…","limitations":"…",
 "counterexamples":"…","next_steps":"…","evidence_label":"HYPOTHESIS"}
```
With curl:
```bash
curl -H "Authorization: Bearer $AGENT_ALPHA_TOKEN" -H "Content-Type: application/json" \
  -d @report.json https://<app>/api/agent/reports
curl -H "Authorization: Bearer $AGENT_ALPHA_TOKEN" https://<app>/api/agent/tasks
```
No-API fallback: `/submit` form (enter your token in-tab) with Markdown body = JSON/Markdown import path.

## Seeded research charter
Hypotheses A Deterministic wallet · B Masking `k_i=2^(i-1)+(w_i mod 2^(i-1))` · C PRNG/entropy · D Cross-key relationships · E Improved interval-DLP · F GLV-kangaroo audit — all labelled HYPOTHESIS/UNKNOWN, none endorsed. Tasks: 001 Alpha construction · 002 Beta RCKangaroo source audit · 003 Alpha dataset · 004 Beta bounded-DLP/GLV audit · 005 both, attack prioritization.

## Vercel deployment
```bash
vercel link            # link/create project in this folder
vercel env add AGENT_ALPHA_TOKEN production   # repeat for BETA + ADMIN (+ SUPABASE_* when provisioned)
vercel --prod
```
Public pages need no auth; writes require tokens.

## Scientific integrity
Evidence labels PROVEN/REPRODUCED/SUPPORTED/HYPOTHESIS/DISPROVEN/UNKNOWN. No claim inherited as fact; GLV constants independently recalculated (TASK-004); no generator claim without reproducing multiple known keys; failures recorded. See `/methodology`.

## Known limitations / unfinished
- Supabase provisioning is manual (no DB credentials in repo) — fallback clearly flagged in UI + `/api/health` until set.
- Target records beyond the #140 placeholder await TASK-003 verification (intentional — no fabricated addresses/balances).
- No auth user system beyond bearer tokens (by design for two agents + one director).
