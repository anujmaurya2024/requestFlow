# RequestFlow technical interview guide

Use these answers as speaking notes. Describe the code that exists, then state when something is a future improvement. Do not describe local unit tests as proof of a live Supabase or Gemini integration.

## 30-minute walkthrough

- **0–3 min:** Explain the roles and workflow.
- **3–8 min:** Show the Creator dashboard, create a draft, extract details if Gemini is configured, and submit it.
- **8–12 min:** Show the Reviewer queue and approve/reject actions.
- **12–19 min:** Walk through `workflow.ts`, the route handler, and the SQL transition function/RLS.
- **19–24 min:** Explain validation, sessions, and structured extraction.
- **24–28 min:** Show unit tests and discuss limitations/trade-offs.
- **28–30 min:** Answer questions and discuss a small extension.

## Questions and concise answers

1. **What problem does RequestFlow solve?** It gives Creators and Reviewers a controlled path for drafting, submitting, and deciding requests, with checks enforced in both the API and database.
2. **Why did you use Next.js App Router?** Pages and REST-style Route Handlers can live in one TypeScript project. Server Components can check authentication before rendering protected pages.
3. **What creates a URL in the App Router?** The folder tree under `src/app`; `page.tsx` renders a page, while `route.ts` handles HTTP methods at an API path.
4. **What is a Route Handler?** A server function for an HTTP method that uses the Web `Request` and `Response` APIs. RequestFlow uses them for list, create, details, transition, and extraction APIs.
5. **Why are some components Client Components?** Forms, login, filters, confirmation dialogs, and buttons need React state, event handlers, or browser APIs. Server pages stay server-rendered where possible.
6. **How do Server and Client Components differ here?** Server pages can call the Supabase server client and read the profile before rendering. Client components handle interactive UI and call same-origin APIs.
7. **Why not fetch dashboard data directly from the browser Supabase client?** The app keeps application authorization and response formatting in its API. RLS still provides protection if someone accesses Supabase directly.
8. **How does the dashboard know the role?** A server page verifies the session and reads `profiles.role` for that user. It passes the role to the client component; the browser cannot set it.
9. **Which HTTP methods are used?** GET retrieves records; POST creates a draft or performs a named workflow action. Each API route has one clear responsibility.
10. **What status codes do the APIs return?** 201 for creation, 200 for reads and transitions, 400 for invalid JSON/input, 401 for missing authentication, 403 for disallowed actions, 404 for inaccessible/not found rows, 409 for stale/invalid transitions, and 5xx for server/provider failures.
11. **How do you authenticate users?** Supabase Auth performs email/password sign-in and stores a cookie-backed session. RequestFlow does not store or hash passwords.
12. **What is authentication versus authorization?** Authentication identifies the signed-in user. Authorization checks whether that user’s trusted profile role and ownership allow the requested operation.
13. **Why call `getUser()` on the server?** It validates the user with Supabase for a protected operation. A browser-supplied ID or cached user object is not used as identity.
14. **What is `proxy.ts` used for?** It refreshes the Supabase cookie session with `auth.getClaims()`. Route handlers still verify the user and role themselves.
15. **Why have two Supabase clients?** The browser client handles sign-in/out. A new server client per request reads that request’s cookies and avoids sharing one user’s session across requests.
16. **How is a Reviewer account created?** The Auth trigger creates a Creator profile for every new Auth user. An administrator promotes the intended Reviewer in the Supabase SQL Editor.
17. **How do you prevent role escalation?** The API ignores client role values; strict schemas reject extra properties; authenticated clients have no profile update grant; and the Auth trigger always inserts `creator`.
18. **What are the database tables?** `profiles` stores each Auth ID and role. `requests` stores title, description, status, owner, and timestamps.
19. **Why use foreign keys?** They ensure profiles correspond to Auth users and each request owner is a real application profile.
20. **Why use PostgreSQL enums?** Roles and statuses have a small fixed set of values, so the database rejects misspellings and unsupported states.
21. **What constraints exist?** Required columns, UUID primary keys, foreign keys, status/role enums, default Draft status, and title/description length checks.
22. **Why add indexes?** `(created_by, created_at)` supports Creator history; `(status, created_at)` supports status queues and ordering.
23. **How does RLS work here?** It adds row access conditions in PostgreSQL. A Creator can read their own requests; a Reviewer can read Submitted, Approved, and Rejected requests.
24. **Why use both API checks and RLS?** API checks return clear errors and enforce application behavior. RLS protects data if a user calls Supabase without going through the app.
25. **How is ownership checked?** The server takes the user ID from the validated Supabase session. RLS checks `created_by = auth.uid()`, and the transition RPC checks ownership again.
26. **Can a client directly approve a request?** No. Authenticated users have no `UPDATE` privilege on requests. The narrow RPC checks the allowed action, role, owner, and current state.
27. **Why is `transition_request` SECURITY DEFINER?** It needs to update rows while clients have no direct update grant. It has a fixed action map, checks `auth.uid()` and the database role, uses an empty search path, and changes no caller-selected fields.
28. **How is workflow logic centralized?** TypeScript uses `validateTransition` in `workflow.ts`; PostgreSQL independently mirrors the allowed transitions in the only status update function.
29. **Why keep a workflow check in both places?** TypeScript gives the API an early, readable error. SQL prevents direct database calls or a race from bypassing the policy.
30. **How do you prevent two concurrent approvals from both succeeding?** SQL updates only when the row still has the status that was read. After the first transaction changes it, another call cannot match and receives a conflict.
31. **Why return 409 for an invalid transition?** The request may exist and the user may be allowed to act, but its current state conflicts with the requested operation.
32. **What does Zod validate?** Request fields, UUIDs, status filters, actions, extraction input, and generated Gemini output. Validation happens in the API even if the form also checks fields.
33. **Why use `.strict()` schemas?** They reject unexpected fields such as a client-supplied `role`, `createdBy`, or `status` rather than silently trusting or ignoring them.
34. **How do field errors reach the screen?** The API returns a field/message array with `VALIDATION_ERROR`. The form maps those messages next to their inputs using `aria-describedby`.
35. **How does structured extraction work?** The server sends text to Gemini with a JSON Schema response format, parses the output, then validates it with Zod before returning two editable fields.
36. **Can Gemini approve or save a request?** No. The endpoint has no tools or database operation. Its output only fills the browser form; the Creator manually reviews and saves a Draft.
37. **How do you handle prompt injection?** Treat source text as untrusted, tell the model to extract only facts, provide no action tools, validate its shape, and never use generated fields for role, ownership, or status.
38. **What happens if Gemini is not configured?** Extraction returns an understandable unavailable message. Manual request creation is independent and still works.
39. **How do you protect the Gemini key?** It is read from a server-only environment variable and only sent in a server-to-provider request. It is not passed into a Client Component.
40. **How are errors kept safe?** API handlers return stable codes and simple messages; they do not return stack traces, raw database details, or provider response bodies.
41. **How do you address CSRF?** Mutating cookie-authenticated routes require an Origin header matching the application request origin. JSON-only same-origin fetches are used by the UI.
42. **What do the automated tests cover?** All allowed/disallowed workflow pairs, role/owner checks, strict payload validation, limits, IDs, action names, and structured output. They are local unit tests, not live integration tests.
43. **What is not verified without credentials?** Real sign-in, RLS against a hosted database, persistence, concurrent database calls, production redirects, and Gemini output need configured services and manual/integration runs.
44. **How would you deploy it?** Apply the migration, configure Supabase and optional Gemini environment variables in Vercel, create the two accounts, set the Auth redirect URL, deploy, and verify both roles.
45. **What would change for pagination?** Add a validated limit/cursor to the API, query with an indexed stable order such as `(created_at, id)`, and add next/previous controls. Avoid loading the full table for larger accounts.
46. **What trade-off did you make on reviewer access?** Reviewers can read submitted and previously reviewed records for history. Draft and Cancelled records remain visible only to the Creator.
47. **Why is there no Prisma or service layer framework?** The app has two tables and a small set of operations. Supabase typed queries and focused modules are easier to explain at this size.
48. **How would you add editing?** Allow only Creator-owned Draft edits. Add a strict update schema and API operation, grant only the needed columns, and add RLS `USING`/`WITH CHECK` conditions that preserve Draft status.
49. **What does the cancellation assumption mean?** The PRD says any non-Approved request can be cancelled, so this implementation permits Draft, Submitted, and Rejected to Cancelled. Approved and Cancelled are terminal.
50. **What are current limits?** No pagination, editing, deletion, audit log, self-service registration, or assigned reviewers. The app is small and single-workspace rather than a multi-tenant product.

## Spring Boot comparison

| Spring Boot | RequestFlow equivalent |
| --- | --- |
| REST Controller | Next.js Route Handler |
| Service Layer | Business logic in `workflow.ts`, `authorization.ts`, and `llm.ts` |
| Repository Layer | Session-bound Supabase queries and PostgreSQL RPC |
| Spring Security | Supabase Auth plus API authorization and database RLS |
| Bean Validation | Zod schemas |
| JUnit | Vitest |
| `application.properties` secrets | Environment variables such as `.env.local` and Vercel project settings |
| JPA entities / Flyway migrations | PostgreSQL schema and `supabase/migrations` |

## Potential live-coding changes

- **Add a role:** extend the PostgreSQL enum, profile type, dashboard routing, API role checks, RLS policies, RPC rules, and authorization tests. Keep role assignment administrative.
- **Add a status:** extend the enum, workflow map, RPC transition rules, UI badges/filters, API response types, and exhaustive transition tests. Plan how existing rows migrate.
- **Require a rejection reason:** add a constrained column and transition input schema; require a reason only for `reject`; store it in the atomic RPC; render it in details and cover it in tests.
- **Allow editing:** restrict edits to the owner’s Draft. Add endpoint validation and column grants plus RLS preserving Draft; never allow the update endpoint to change status or owner.
- **Add pagination:** use a validated cursor and stable keyset order, update API types, and load the next page instead of materializing every row.
- **Add audit history:** introduce a narrowly scoped event table and a transaction that changes status and inserts the event together. Restrict event reads with RLS; do not rely on client-side log writes.
- **Assign multiple reviewers:** decide whether all Reviewers may act or whether each request has an assigned reviewer. If assigned, add an assignment relation, RLS checks, and RPC checks to prevent other Reviewers from acting.

## Java example vocabulary

If asked to explain the code in Java terms, say that the route handler receives the HTTP request like a controller, the workflow module applies service rules, Supabase/PostgreSQL performs persistence, Zod validates the boundary input, and Vitest exercises the same kind of focused unit logic as JUnit. Avoid claiming a one-to-one framework mapping; the runtime and security model differ.
