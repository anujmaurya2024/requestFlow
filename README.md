# RequestFlow

RequestFlow is a small request management and approval application for the Prewise Digital Full Stack Engineer assessment. Creators prepare and submit requests. Reviewers approve or reject submitted requests. The backend validates every action, and PostgreSQL provides persistent storage and a second authorization boundary.

The assessment PRD permits in-memory storage. The recruitment brief also asks for Supabase/PostgreSQL, so this implementation uses a Supabase database and does not provide an in-memory fallback.

## Features

- Email and password sign-in through Supabase Auth; no public Reviewer registration.
- Creator and Reviewer dashboards with real database counts and status filters.
- Draft creation, submission, review, rejection, and cancellation.
- Zod input validation in the browser and API.
- Row Level Security, database constraints, and an atomic PostgreSQL transition function.
- Optional Groq structured extraction that fills an editable form; a Creator must save the draft explicitly.
- Responsive layouts for request lists, forms, and details.

## Stack and architecture

Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Supabase Auth and PostgreSQL, Zod 4, and Vitest 5.

The browser calls Next.js Route Handlers. Each protected handler validates the session and reads the user's role from `profiles`; it never trusts a role or owner sent by the client. Supabase applies RLS to table reads and draft inserts. A narrowly scoped `SECURITY DEFINER` PostgreSQL function is the only authenticated path for status updates; it checks the caller, role, owner, action, and current status inside the database transaction.

## Database schema

- `profiles`: Auth user ID, trusted `creator`/`reviewer` role, creation time. A database trigger creates every profile as a Creator. There is no user-facing role update permission.
- `requests`: UUID, title, description, enum status, creator profile ID, created time, and updated time.
- Indexes cover creator history and status queues. RLS limits Creator reads to their own requests and Reviewer reads to submitted, approved, and rejected requests.
- Authenticated users can insert only their own draft with title and description. They cannot directly update or delete requests.

Apply [`001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) to a Supabase project. The migration also installs profile and timestamp triggers and the `transition_request` function.

## Workflow and authorization

| Current status | Action | Next status | Authorized role |
| --- | --- | --- | --- |
| Draft | submit | Submitted | Creator who owns it |
| Draft | cancel | Cancelled | Creator who owns it |
| Submitted | approve | Approved | Reviewer |
| Submitted | reject | Rejected | Reviewer |
| Submitted | cancel | Cancelled | Creator who owns it |
| Rejected | cancel | Cancelled | Creator who owns it |

Every other action is rejected. A Creator cannot act on another Creator's request. Reviewers cannot create, submit, or cancel. The conditional database update is atomic, so if two actions race, only the one that still matches the expected current status can succeed. The RPC function also checks the transition, so direct Supabase calls cannot bypass the API workflow.

**Business-rule assumption:** the PRD says a request may be cancelled while it is not Approved and does not make Rejected explicitly terminal. RequestFlow therefore permits cancellation from Draft, Submitted, and Rejected. Approved and Cancelled are terminal.

## API endpoints

All responses use `{ success, data }` or `{ success: false, error: { code, message, details? } }`.

| Method and path | Behavior |
| --- | --- |
| `GET /api/requests` | Returns requests the authenticated role may read; accepts an optional `status` filter. |
| `POST /api/requests` | Creates a validated Draft for the authenticated Creator. |
| `GET /api/requests/:id` | Returns a request only when RLS permits the current user to see it. |
| `POST /api/requests/:id/transition` | Accepts `submit`, `approve`, `reject`, or `cancel`; status is determined on the server. |
| `POST /api/extract` | Extracts editable fields for an authenticated Creator. |

Mutating API routes require a same-origin `Origin` header to protect cookie-authenticated requests. Route handlers verify the Supabase user and profile independently; `proxy.ts` refreshes session cookies but is not the authorization boundary.

## Structured extraction

`POST /api/extract` sends Creator-provided text to Groq's Chat Completions API with strict JSON Schema output. The default model is `openai/gpt-oss-120b`. The server validates the returned JSON with Zod, enforces a 4,000-character input limit, and has a 20-second timeout. The prompt treats the text as untrusted data and provides no tools or application actions. The response only populates an editable form; it never sets the owner, role, or status and never creates a request. Manual draft creation continues to work when AI credentials are absent. Gemini remains available as an alternate provider.

See [Groq structured outputs](https://console.groq.com/docs/structured-outputs) and [Groq API compatibility](https://console.groq.com/docs/openai).

## Environment variables

Copy `.env.example` to `.env.local`.

| Variable | Source | Use |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project API settings | Public project endpoint. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase project API settings | Public client key; RLS remains required. |
| `SUPABASE_URL` | Same Supabase project URL | Server-side alias used by `@supabase/server`; falls back to `NEXT_PUBLIC_SUPABASE_URL`. |
| `SUPABASE_PUBLISHABLE_KEY` | Same publishable key | Server-side alias used by `@supabase/server`; falls back to `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. |
| `SUPABASE_JWKS_URL` | `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` | Optional JWT signing-key endpoint; derived from `SUPABASE_URL` when omitted. |
| `LLM_PROVIDER` | Set to `groq` | Selects `groq` or `gemini` as the extraction provider. |
| `GROQ_API_KEY` | Groq Console | Server-only Groq API key. |
| `LLM_API_KEY` | Google AI Studio | Server-only Gemini API key when `LLM_PROVIDER=gemini`. |
| `LLM_MODEL` | `openai/gpt-oss-120b` for Groq | Server-side structured extraction model. |

The Supabase values are required for authentication and database-backed features. `@supabase/ssr` manages cookie sessions, while `@supabase/server` verifies access-token signatures and creates the RLS-scoped server client. AI values are optional. This application does not use an admin client, so do not add `SUPABASE_SECRET_KEY`; never commit `.env.local` or provider API keys.

## Local development

Requirements: Node.js 22 or later and npm.

```bash
npm install
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

Open `http://localhost:3000`. Local development can use a hosted Supabase project or a local Supabase environment. Supabase values must be configured before signing in or using database features.

## Supabase setup and demo accounts

1. Create a Supabase project and apply `supabase/migrations/001_initial_schema.sql` in the SQL Editor or with the Supabase CLI.
2. In Authentication settings, enable email/password sign-in. Set the local site URL and add `http://localhost:3000/**` as a redirect URL. For deployment, add the production URL as well.
3. In Authentication → Users, create one Creator account and one Reviewer account. The trigger creates a Creator profile for both accounts; public sign-up is not implemented.
4. Promote the Reviewer account from the SQL Editor using its authenticated user ID:

   ```sql
   update public.profiles
   set role = 'reviewer'
   where id = 'AUTH_USER_UUID_FOR_REVIEWER';
   ```

   Run this administrative change only as the project owner/admin. Never expose admin credentials in the app. The Creator profile stays `creator`.

No demo credentials are committed. Use your own accounts and do not put passwords in the repository or assessment submission.

## Tests and verification

`npm run test` runs Vitest unit tests for every workflow transition, role and ownership decisions, and Zod validation. These are local unit tests; they do not contact Supabase or an AI provider. No database integration result should be inferred from them. Live authentication, RLS, persistence, and AI extraction require credentials and have to be verified in the configured environment.

## Deployment

The app uses standard Next.js deployment conventions and is ready to configure on Vercel:

1. Import the repository into Vercel and set the two Supabase environment variables for the required environments.
2. To enable Groq extraction, set `LLM_PROVIDER=groq`, `LLM_MODEL=openai/gpt-oss-120b`, and `GROQ_API_KEY` in Vercel. Keep the API key server-side and out of GitHub. For Gemini, set `LLM_PROVIDER=gemini`, `LLM_MODEL`, and `LLM_API_KEY` instead.
3. Apply the migration to the production Supabase project and create the two demonstration users.
4. Add the production site URL to Supabase Auth redirect settings, deploy, and verify both roles and mobile layouts.

Live deployment: (https://requestflow-zeta.vercel.app/)
GitHub repository: [RequestFlow](https://github.com/anujmaurya2024/requestFlow) (public). Demo recording: not recorded.

## Design decisions and limitations

- The database, not only the UI, blocks role escalation, ownership spoofing, and direct status modification.
- Status transitions are atomic and limited to a small PostgreSQL function instead of granting authenticated users table update privileges.
- Reviewer access includes Submitted, Approved, and Rejected records for current review and history; Draft and Cancelled records remain private to their Creator.
- There is no request editing, deletion, pagination, multi-reviewer assignment, audit table, or self-service account registration.
- Dashboard totals and lists are read from the database through the authenticated API. No sample/fake records are included.
- Vercel deployment and live Supabase integration still require project credentials and account setup.

## Submission links

https://requestflow-zeta.vercel.app/ 

Demo account credentials are shared privately and are not stored in this repository.
