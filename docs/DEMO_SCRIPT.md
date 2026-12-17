# RequestFlow demo script

Target length: about 4 minutes. Use configured demo accounts if available. Do not display passwords, API keys, or a Supabase service key in the recording.

## Walkthrough

### 0:00–0:25 — Introduce the app

“RequestFlow is a request and approval workflow. A Creator drafts and submits a request; a Reviewer approves or rejects submitted requests. The API validates each operation, and PostgreSQL applies row security and an atomic workflow check.”

### 0:25–1:40 — Creator creates and submits

1. Sign in with the Creator account and point out the real request counts and status filters.
2. Select **New request**. Enter a request manually, or paste a short natural-language example into the optional extraction section.
3. If Gemini is configured, extract the fields and show that both remain editable. Review them before selecting **Save as draft**. If Gemini is not configured, explain that manual creation does not depend on it.
4. Open the saved Draft and select **Submit for review**. Confirm the transition and show its Submitted status.

### 1:40–2:35 — Backend authorization check

While still signed in as the Creator, point out that the UI does not offer Approve or Reject. For a visible API check, use the browser Network tab or console to call the transition endpoint for the Submitted request with `{"action":"approve"}`. Show the `403 FORBIDDEN` response. This verifies the server decision rather than only the hidden button.

### 2:35–3:20 — Reviewer decision

Sign out and sign in with the Reviewer account. Show the request in **Requests for review**, open it, and approve it. Confirm the status and show the Reviewer dashboard count. If demonstrating rejection as well, use a second Submitted request and reject it.

### 3:20–4:00 — Explain persistence and close

Show the SQL migration briefly: the profile/request tables, RLS policies, and `transition_request` function. Explain that authenticated users can insert only their own Draft and cannot directly update status. Finish with the actual test command/results and, once available, the published repository and deployed app.

Do not state a live test, repository, deployment, or Gemini result unless it was performed in the environment being recorded.

## Recording checklist

- [ ] Configure Supabase URL and publishable key; apply the migration.
- [ ] Create a Creator and Reviewer account; promote the Reviewer using the documented admin SQL.
- [ ] Add localhost or production redirect URLs in Supabase Auth.
- [ ] Optionally configure Gemini and verify extraction first; otherwise use the manual form.
- [ ] Prepare two requests if showing both approval and rejection.
- [ ] Run `npm run lint`, `npm run typecheck`, and `npm run test`; report only the actual results.
- [ ] Start with a clean browser window and sign in using demo accounts without showing credentials.
- [ ] Keep browser zoom and window size readable; show the mobile layout only if time allows.
- [ ] Do not display environment files, API keys, Supabase service-role values, personal inboxes, or unrelated notifications.
- [ ] Record the script in one take or trim pauses; target 3–5 minutes.
- [ ] Rewatch the exported video and confirm all displayed data is safe to share.
- [ ] Add the actual video URL to the README only after it is uploaded.

Recording status: not recorded.
