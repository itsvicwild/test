# Psychology Research — backend

Supabase project: psychology-research  
Project ref: wxfzoceecprlbpitotoj  
Region: eu-west-1

## Architecture

- \`study_sessions\` — one record per completed participant protocol: demographics, BCIS and MCQ-30 item answers and scale scores, WCST summary and compact response sequence, and Beads Task summary.
- \`study_beads_series\` — six records per participant, one for each Beads Task series, with probability estimates and decisions.
- \`psychologist_results\` — Russian-labelled one-row-per-participant summary for the psychologist panel.
- \`psychologist_item_answers\` — one row per participant with all 15 BCIS and 30 MCQ-30 item responses.
- \`psychologist_beads_series\` — series-level choices, correctness and probability summaries.
- \`psychologist_beads_observations\` — probability estimates after each bead and deliberate participant actions.
- \`psychologist_wcst_responses\` — compact per-card response categories and derived correctness/perseveration flags.
- \`private.admin_config\` — administrator enabled flag and a hash of the shared access passphrase.
- \`private.admin_sessions\` — short-lived, hashed administrator sessions.
- \`admin-console\` — server endpoint for login, listing, protocol details, notes and review status.
- \`submit-study-results\` — participant submission endpoint. It validates the protocol and recomputes scores server-side.

## Applied Supabase migrations

- 20261206195557 — create_research_results_schema
- 20261206195951 — fix_review_status_and_admin_indexes
- 20261206200603 — add_psychologist_detail_views
- 20261206201055 — shared_admin_access_without_user_accounts
- 20261206201700 — change_shared_admin_passphrase_to_jarik

## Security

- RLS is enabled on research tables and the private administrator tables.
- Anonymous table read, insert and update permissions are revoked.
- The participant submission RPC is executable only by \`service_role\`; the Edge Function reads the project secret key from its server-side environment.
- The browser contains only the public publishable key. It never contains the database secret key or the administrator passphrase.
- The psychologist page opens when the participant code field receives \`admin\`; the separate shared passphrase is verified by the Edge Function.
- A successful administrator login issues a random session token that is stored only as a SHA-256 hash in the private schema and expires after eight hours. The browser keeps the token in session storage, not local storage.
- Failed login attempts are rate-limited by a hashed client IP address. Raw IP addresses are not stored in the administrator login table.
- The legacy \`research_admins\` table is retained as an unused empty scaffold; it does not grant panel access. The panel does not require user accounts.
- Participant codes are pseudonymous identifiers, not proof of identity. For this small study, codes are issued in advance; the public endpoint still cannot prove which person used a code, so keep the code distribution controlled.

## Scoring notes

- BCIS and MCQ-30 scores are recomputed by the submission Edge Function from item responses.
- Beads Task correctness is recomputed by comparing the chosen jar with the assigned jar; per-bead probability estimates are retained. The server validates the balanced three-A/three-B assignment and the fixed bead sequences, but the assignment is still initially generated in the browser. Move schedule generation server-side before treating it as tamper-resistant.
- WCST values are recomputed using the current research prototype algorithm. It is explicitly marked as not clinically validated and must not be treated as normative or diagnostic interpretation.

## Deployment

- The function sources in \`supabase/functions/\` mirror the deployed Edge Functions.
- SQL migrations in \`supabase/migrations/\` mirror applied schema changes.
- \`SUPABASE_SECRET_KEYS.default\` is provided by the managed Edge Function runtime and must never be committed to this repository or placed in browser code.
