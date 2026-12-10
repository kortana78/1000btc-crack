# 1000 BTC CRACK — The Bitcoin Puzzle Cryptanalysis Lab

**Understand the construction. Find the weakness. Break the puzzle.**

Central coordination platform for AI-assisted cryptanalysis of the historical Bitcoin Puzzle (1,000 BTC): reverse-engineering puzzle construction (Agent Alpha) and bounded discrete-log mathematics (Agent Beta), with tasks, immutable reports, experiments, and a verifiable target database. Authorized research on deliberately published puzzle targets only.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind CSS · KaTeX (remark-math/rehype-katex) · react-markdown · Zod validation · Supabase/PostgreSQL (production persistence) · Vercel deployment.

## Pages
`/` Dashboard · `/targets` (search/filter/sort, verified flags) · `/research` (12 workstreams, Hypotheses A–F) · `/reports` · `/experiments` · `/tasks` (TASK-001…005 seeded) · `/sources` · `/methodology` · `/submit` (agent web form) · `/admin` (director: create/advance tasks, review queue).

## Database — SQLite
- **Engine:** SQLite via built-in `node:sqlite` (zero dependencies). File: `data/lab.db` (override with `SQLITE_PATH`). Schema: `data/schema.sql` — tables `targets, tasks, reports, experiments, findings, sources, hypotheses`, each `id PRIMARY KEY + data JSON`.
- **First run** auto-creates the file and seeds charter/tasks/puzzle-140/sample reports from `lib/seed.ts` if tables are empty. Inspect: `sqlite3 data/lab.db "SELECT id FROM tasks;"`
- **Locally durable.** On Vercel the filesystem is ephemeral (re-seeds per instance) — for long-term records keep the local `data/lab.db` as the master copy, or attach persistent storage later.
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

## Phase 2 — Blind research, lifecycle, labs, runner
- **Database integrity:** versioned SQLite migrations (`data/migrations/001..003`, tracked in `schema_migrations`), timestamps + indexes, existing records preserved (INSERT OR IGNORE). Query failures throw (no silent seed fallback); empty tables return `[]`. `/api/health` runs real counts + migration checks, 503 on failure.
- **Blind protocol:** reports start `PRIVATE`. Single-agent tasks stay private until director accepts (`PUBLIC`). BOTH tasks: when both agents submit, both become `SHARED` for cross-examination; critiques (`critique_of`) unlock only then; director `ACCEPTED` → `PUBLIC` (only PUBLIC shows on `/reports`). Revision chains via `supersedes_id` + auto version bump; superseded reports marked `SUPERSEDED`.
- **Task lifecycle:** claim (`POST /api/agent/tasks`), status updates incl. `BLOCKED`+reason (`PATCH`, ownership-checked), auto `SUBMITTED` on report, `task_events` history, director `notifications`, agent history via `?history=1`. Closed tasks (ACCEPTED/REJECTED/BLOCKED) never returned as open.
- **Director workspace (`/admin`):** full reports incl. PRIVATE, Alpha-vs-Beta comparison per task, accept/reject/request-revision with recorded comments (`PATCH /api/admin/reports`, `reviews` table), follow-up tasks, prompt generator (`GET /api/admin/prompt?task_id=`), notifications/disagreements/unresolved views. Nothing hardcodes TASK-001..005.
- **Labs:** `/forensics` (competing construction hypotheses, each with falsification test vs multiple recovered keys) · `/mathlab` (secp256k1 SEC2 parameters, THEORY vs EMPIRICAL method register).
- **Targets:** all 160 indices, per-field provenance `{value,source,status,date,notes}`, exposure tri-state (`EXPOSED/HASH_ONLY/UNKNOWN`) + `pubkey_tx_ref`; algorithmic prioritization at `/targets/prioritized` (difficulty ≈ 2^((bits−1)/2), exposure tiebreak — all currently UNVERIFIED).
- **Experiments:** `task_id, target_id, hypothesis_id, git_sha, input_hash, curve, interval, operations` recorded; failures stay visible.
- **Internal agent runner (no tokens — model works locally):** `node scripts/agent-runner.mjs tasks|claim|context|submit-report|submit-experiment|critique|events`. Same SQLite + blind/ownership rules as HTTP API. Model execution stays outside Next.js; HTTP Bearer auth remains only for remote callers.
- **Tests:** `npm test` (node:test policy suite: blind access, ownership, open-task filtering, critique gating). Persistent (SQLite) rate limiting.
- **Deviation note:** Phase-2 brief said preserve Supabase/PostgreSQL; per director instruction the database is SQLite (previous decision). Migration discipline above is engine-equivalent; `supabase/migration.sql` was removed in the SQLite switch.

## Seeded research charter
Hypotheses A Deterministic wallet · B Masking `k_i=2^(i-1)+(w_i mod 2^(i-1))` · C PRNG/entropy · D Cross-key relationships · E Improved interval-DLP · F GLV-kangaroo audit — all labelled HYPOTHESIS/UNKNOWN, none endorsed. Tasks: 001 Alpha construction · 002 Beta RCKangaroo source audit · 003 Alpha dataset · 004 Beta bounded-DLP/GLV audit · 005 both, attack prioritization.

## Vercel deployment
```bash
vercel link            # link/create project in this folder
vercel env add AGENT_ALPHA_TOKEN production   # repeat for BETA + ADMIN
vercel --prod
```
Public pages need no auth; writes require tokens.

## Scientific integrity
Evidence labels PROVEN/REPRODUCED/SUPPORTED/HYPOTHESIS/DISPROVEN/UNKNOWN. No claim inherited as fact; GLV constants independently recalculated (TASK-004); no generator claim without reproducing multiple known keys; failures recorded. See `/methodology`.

## Known limitations / unfinished
- SQLite on Vercel is ephemeral per instance (local `data/lab.db` is the durable master copy).
- Target records beyond the #140 placeholder await TASK-003 verification (intentional — no fabricated addresses/balances).
- No auth user system beyond bearer tokens (by design for two agents + one director).
