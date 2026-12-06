# Psychology Research — backend

Supabase project: psychology-research
Project ref: wxfzoceecprlbpitotoj
Region: eu-west-1

## Architecture

- study_sessions — one row per completed participant protocol; demographics, questionnaire answers and scale scores, WCST summary and compact response sequence, Beads Task summary.
- study_beads_series — six records per participant, one for each Beads Task series, with probability estimates and deliberate decisions.
- psychologist_results — Russian-labelled one-row-per-participant summary view for the future psychologist panel.
- psychologist_item_answers — one row per participant with all 15 BCIS and 30 MCQ-30 item responses in separate columns.
- psychologist_beads_series — six participant-level series rows with final choice, correctness and probability summary.
- psychologist_beads_observations — per-draw probability estimates and deliberate task actions, not UI event telemetry.
- psychologist_wcst_responses — compact per-card response categories and derived correctness/perseveration flags.
- research_admins — allow-list for future Supabase Auth users who may read and review study records.
- functions/submit-study-results — participant submission endpoint. It validates the protocol and recomputes scores server-side.

## Applied Supabase migrations

- 20261206195557 — create_research_results_schema
- 20261206195951 — fix_review_status_and_admin_indexes
- 20261206200603 — add_psychologist_detail_views

## Security

- RLS is enabled on every table.
- Anonymous table read, insert and update permissions are revoked.
- The submission RPC is executable only by service_role; the Edge Function reads the project secret key from its server-side environment.
- The psychologist view uses security_invoker=true; future panel users require an active row in research_admins.
- The browser includes only the public publishable key.
- Participant codes are pseudonymous identifiers, not proof of identity. The public submission endpoint validates input and prevents duplicate codes, but cannot prove that a submitted protocol came from the person who owns a code. CAPTCHA or signed session issuance should be considered before a large public recruitment campaign.

## Scoring notes

- BCIS and MCQ-30 scale scores are recomputed in the Edge Function from item answers.
- Beads Task correctness is recomputed by comparing the selected jar with the assigned jar; probability estimates after each bead are retained. In the current prototype, the balanced target-jar schedule itself is still generated in the browser and is submitted with the answers. The server checks the submitted format and sequence, but cannot cryptographically prove that the target assignment was not modified on the client. Move schedule generation and session issuance to a server-side start endpoint before treating this measure as tamper-resistant in a large or adversarial sample.
- WCST scores are recomputed using the current prototype algorithm. It is explicitly marked as not clinically validated and must not be treated as normative or diagnostic interpretation.

## Deployment

The Edge Function is deployed directly to Supabase and its source is versioned in this repository. SUPABASE_SECRET_KEYS.default is provided by the managed runtime and must never be added to this repository or to the browser.