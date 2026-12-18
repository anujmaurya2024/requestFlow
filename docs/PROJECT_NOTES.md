# RequestFlow project notes

This guide explains the working RequestFlow code in plain English. The project uses a small number of modules so its path from the screen to the database is easy to follow.

## What the application does

A Creator signs in, writes a request, saves it as a Draft, and can submit it for review. A Reviewer sees Submitted requests and can approve or reject them. A Creator may cancel a Draft, Submitted, or Rejected request. The application stores everything in Supabase PostgreSQL. The optional Groq feature rewrites notes into an editable title and description; it does not save or approve a request.

## Why these technologies are used

- **Next.js App Router** puts pages and API handlers in one project. Server pages can check a session before rendering protected screens.
- **React and TypeScript** build interactive forms and dashboards while making request roles, statuses, and response shapes explicit.
- **Supabase Auth** handles email/password sign-in and cookie sessions. RequestFlow never stores passwords.
- **PostgreSQL** provides persistent rows, enums, foreign keys, indexes, constraints, and transactional workflow updates.
- **Row Level Security (RLS)** restricts direct Supabase reads and inserts in case code bypasses a Next.js API route.
- **Zod** validates untrusted JSON and provider output at the boundary where it enters the application.
- **Vitest** exercises workflow, authorization, and validation logic without requiring a live Supabase project.
- **Groq structured output** returns a JSON object that is still checked with Zod before it reaches the form.

## Important files

| File | What it does and where it is used |
| --- | --- |
| `src/app/layout.tsx` | Provides the shared HTML document, base stylesheet, and page metadata. |
| `src/app/login/page.tsx` | Renders the small login page and reports missing public Supabase settings. |
| `src/components/login-form.tsx` | Signs in with Supabase Auth from the browser; shows a friendly error and redirects after success. |
| `src/app/dashboard/page.tsx` | Calls `getAuthContext`; redirects unsigned users to login and passes the trusted profile role to the dashboard. |
| `src/components/dashboard-client.tsx` | Fetches `/api/requests`, calculates counts from stored rows, filters statuses, and renders an accessible table. |
| `src/components/app-shell.tsx` | Shows role-aware navigation and signs the current user out through Supabase Auth. |
| `src/components/request-form.tsx` | Validates title/description, posts a draft, and optionally asks `/api/extract` to fill editable fields. |
| `src/components/request-details.tsx` | Loads one request, displays its status and dates, asks for confirmation, and posts workflow actions. |
| `src/app/api/requests/route.ts` | Implements list and create endpoints. The server sets owner and status; the body cannot provide those values. |
| `src/app/api/requests/[id]/route.ts` | Loads one request through the session-bound Supabase client; RLS hides inaccessible rows. |
| `src/app/api/requests/[id]/transition/route.ts` | Validates the action, applies workflow checks, and calls the atomic database function. |
| `src/app/api/extract/route.ts` | Restricts extraction to authenticated Creators, validates input, and maps provider failures to safe API errors. |
| `src/lib/auth.ts` | Verifies the Supabase user and loads the role from the protected `profiles` table. |
| `src/lib/supabase/server.ts` | Creates a request-specific server client backed by cookies. It is used in pages and route handlers. |
| `src/lib/supabase/client.ts` | Creates the browser client for login and logout. |
| `proxy.ts` | Refreshes Supabase cookies with `auth.getClaims()`. It is not relied on to authorize data access. |
| `src/lib/validation.ts` | Holds Zod schemas for API input and Groq output. |
| `src/lib/workflow.ts` | Maps actions to allowed roles, source statuses, and target statuses. API transition checks call it. |
| `src/lib/authorization.ts` | Enforces Creator-only request creation in the API and unit tests. |
| `src/lib/llm.ts` | Calls Groq from the server, limits time, parses JSON, and validates the structured result. |
| `src/lib/client-api.ts` | Parses the standard API response shape and gives the UI a consistent error type. |
| `src/lib/database.types.ts` | Describes the database table, enum, and RPC shapes to TypeScript. |
| `supabase/migrations/001_initial_schema.sql` | Creates enums, tables, indexes, constraints, triggers, RLS policies, grants, and the transition function. |
| `src/lib/*.test.ts` | Exercises transition, authorization, and validation rules. |

## How the frontend talks to the backend

The login form uses Supabase Auth directly because it is an authentication operation. Other application data goes through the Next.js API. For example, when a Creator saves a request:

1. The browser validates `title` and `description` with `createRequestSchema` for quick feedback.
2. It sends `POST /api/requests` with those two fields.
3. The route handler checks the Origin header, verifies the Supabase session, reads the profile, and requires the `creator` role.
4. It validates the JSON again. It takes the owner ID from the verified user and leaves `status` to the database default.
5. RLS confirms that the authenticated user can insert a Draft they own.
6. The route returns the created record and the browser opens its detail page.

The browser's check helps with usability. The API and database checks are what enforce the rule.

## App Router and Route Handlers

Folders under `src/app` create URL paths. A `page.tsx` file renders a page. A `route.ts` file handles HTTP requests and is used here for REST-style APIs. For example, `src/app/api/requests/[id]/transition/route.ts` handles `POST /api/requests/:id/transition`.

Dashboard pages are Server Components. They can call `getAuthContext` before returning any dashboard markup. Interactive elements such as the table filters, login form, and request form have `"use client"` because they need browser state and events. The API handlers use the Web `Request` and `Response` interfaces supported by Next.js Route Handlers.

## Authentication and authorization

Authentication answers “who signed in?” Supabase verifies the password and places a session in secure cookies. `proxy.ts` calls `auth.getClaims()` so refreshed cookies are returned to the browser. The server helper calls `auth.getUser()` to verify the current user before protected operations.

Authorization answers “what may this signed-in person do?” `getAuthContext` loads `profiles.role` for the verified user ID. A client cannot choose its role. Pages use the profile role to select the dashboard, and API routes check it before operations. RLS repeats ownership and role limits for direct table access.

New Auth users receive a `creator` profile from a database trigger. There is no registration page, and authenticated clients have no profile update grant. An administrator can promote an account using the Supabase SQL Editor. The app never ships a service-role key.

## Supabase sessions and clients

`createClient` in `src/lib/supabase/client.ts` is used only by browser components for sign-in and sign-out. `createClient` in `src/lib/supabase/server.ts` is created per request and reads/writes the current request's cookies. This prevents a shared server client from accidentally reusing one user's session for another user.

If Supabase is not configured, the login page explains which public settings are missing and protected APIs return a configuration error. The extraction provider is separate and optional.

## Tables, foreign keys, and RLS

`profiles.id` references `auth.users.id`, tying the application role to the authenticated identity. `requests.created_by` references `profiles.id`; this makes an owner a real application user. Request title and description have database length checks, and status/role use PostgreSQL enums.

RLS is enabled on both tables. A Creator can select only rows with their own `created_by`. A Reviewer can select Submitted, Approved, and Rejected rows for current review and history. An insert policy permits a Creator to insert only a Draft for their own verified ID. The column-level insert grant does not permit clients to choose the ID, status, or timestamps. There are no authenticated update/delete grants on requests and no profile update grant.

## Workflow function and concurrent updates

`src/lib/workflow.ts` is the TypeScript workflow map. Its `validateTransition` function takes the current status, action, trusted role, and ownership result. It throws `WorkflowError` with `FORBIDDEN` for authorization failures and `INVALID_TRANSITION` for bad state changes.

The API checks this function to return clear early feedback. The SQL `transition_request` function independently checks `auth.uid()`, the database profile role, ownership, the requested action, and the current state. It updates with a condition on the row's previously read status. The update is part of a transaction and returns a conflict if another action changed the row first. This means two concurrent calls cannot both successfully transition the same old state.

The SQL function is `SECURITY DEFINER` because authenticated users have no table update privilege. It has an empty search path and uses schema-qualified names. Its actions and target statuses are fixed in SQL; it cannot accept an arbitrary next status. Only the `authenticated` database role may execute it. The Auth profile trigger is a separate small definer function that always inserts the role `creator` and ignores user metadata.

## Zod validation

`src/lib/validation.ts` defines the allowed payloads. The API reads JSON into `unknown`, then calls `safeParse`. Invalid JSON gets a `400 INVALID_JSON`; valid JSON with invalid fields gets a `400 VALIDATION_ERROR` and field names/messages. Strict object schemas reject additional fields such as client-supplied `role`, `status`, or `createdBy`. Database constraints provide a final length/type check.

## Structured Groq extraction

`src/lib/llm.ts` accepts the input string from `POST /api/extract`. Groq uses the server-only `GROQ_API_KEY`; Gemini can be selected as an alternate provider with `LLM_API_KEY`. Both use a configured model, JSON Schema response format, and 20-second timeout. The provider response is parsed from JSON and validated with `extractedRequestSchema`. Missing settings, timeouts, provider failures, and invalid output are returned as safe errors without exposing provider response bodies or API keys.

The prompt says the user's content is untrusted and only request facts should be extracted. There are no model tools, database calls, or workflow actions. The Creator sees editable fields and still explicitly saves a Draft. If Groq is not configured, manual creation remains available.

## Same-origin checks and API errors

Create, transition, and extraction endpoints check that the browser's Origin exactly matches the request URL origin. This is a simple CSRF defense for cookie-authenticated mutations. The API returns stable error codes and safe messages rather than SQL details or stack traces. The UI presents field errors next to form fields and other errors as accessible alerts.

## Tests

`npm run test` runs Vitest in Node. Workflow tests cover all allowed and disallowed status/action pairs, role errors, and ownership checks. Authorization tests cover Creator-only creation. Validation tests cover empty/missing fields, extra keys, lengths, IDs, actions, extraction inputs, and extraction output. These are unit tests. They do not prove a live database's RLS policies or a working Groq credential; integration and manual checks require configured accounts and services.

## Deployment

Vercel can build this standard Next.js project. Configure Supabase URL and publishable key, apply the migration, create Creator/Reviewer accounts, and add the deployed hostname to Supabase Auth redirect settings. Groq settings are optional. In production, verify the actual Supabase policies and both roles before sharing the deployment. No deployment is claimed until the hosted application is actually reachable and verified.

## Important example

The API does not accept a resulting status. It accepts one action:

```ts
const result = transitionSchema.safeParse(await request.json());
const { data, error } = await supabase.rpc("transition_request", {
  p_request_id: id,
  p_action: result.data.action,
});
```

The database maps that action to a target status only after checking the caller and the current row. This keeps the client from sending `{ "status": "approved" }` as a shortcut.
