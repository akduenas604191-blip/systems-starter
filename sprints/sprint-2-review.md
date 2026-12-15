# Sprint 2 Review

## Report

**Plan goal:** No Sprint 2 plan was written in the repo (`sprints/` holds only `.gitkeep` and an empty placeholder, `sprints/app/app-1`), so there is no stated goal to copy.

**What was produced:**
- Architecture analysis and diagrams: [architecture/code-base-analysis.md](../architecture/code-base-analysis.md), [architecture/data-flow.md](../architecture/data-flow.md), [architecture/diagram.md](../architecture/diagram.md) (Diagram 2 redrawn "as built" on Dec 10)
- Database design: [architecture/erd.md](../architecture/erd.md), [architecture/schema.sql](../architecture/schema.sql), [architecture/policies.sql](../architecture/policies.sql) (Row Level Security), [architecture/seed.sql](../architecture/seed.sql)
- Supabase database and email/password sign-in replacing localStorage: [app/src/app/auth-gate.tsx](../app/src/app/auth-gate.tsx), [app/src/lib/db.ts](../app/src/lib/db.ts), [app/src/lib/supabase.ts](../app/src/lib/supabase.ts); `app/src/lib/storage.ts` deleted
- Upcoming holidays and deadline warnings (S6, FR-14) through a server route to the Nager.Date API: [app/src/app/api/holidays/route.ts](../app/src/app/api/holidays/route.ts), [app/src/lib/holidays.ts](../app/src/lib/holidays.ts)
- Version footer on the main page: [app/src/app/page.tsx](../app/src/app/page.tsx)
- AI manager escalation (S4, FR-5) with Claude Haiku 5.5: [app/src/app/api/escalation/route.ts](../app/src/app/api/escalation/route.ts), [app/src/lib/escalation.ts](../app/src/lib/escalation.ts)
- AI reply classifier (S5, FR-13): [app/src/app/api/classify/route.ts](../app/src/app/api/classify/route.ts), [app/src/lib/classify-reply.ts](../app/src/lib/classify-reply.ts)
- AI eval: [app/scripts/run-eval.ts](../app/scripts/run-eval.ts) (`npm run eval`), 13 cases in [specs/ai-eval.csv](../specs/ai-eval.csv), 4 runs in [specs/ai-eval-results.md](../specs/ai-eval-results.md)
- Color-coded process flow (S7, FR-15) at the top of the tracker: [app/src/app/tracker.tsx](../app/src/app/tracker.tsx), `stageSummary` in [app/src/lib/expenses.ts](../app/src/lib/expenses.ts)
- Specs and requirements: [specs/v2-spec.md](../specs/v2-spec.md) (as built), [specs/ai-feature.md](../specs/ai-feature.md) (spec and cost estimate), S4–S7 in [specs/user-stories.md](../specs/user-stories.md), FR-13–FR-15 and updated NFR-1 and NFR-5 in [discovery/requirements.md](../discovery/requirements.md)
- CI on `main`: [.github/workflows/test.yml](../.github/workflows/test.yml) with [app/src/test/setup.ts](../app/src/test/setup.ts), which mocks Anthropic and Supabase in every test
- Lab work: [labs/lab-05/](../labs/lab-05/) (Message Wall code, trace, teardown, reflection), [labs/lab-06/](../labs/lab-06/) (queries, API failure test, RLS test, reflection), [labs/lab-07/](../labs/lab-07/) (deploys, team, reflection), [labs/lab-08/reflection.md](../labs/lab-08/reflection.md)

**When the work happened:** 31 commits (plus 2 merges) on 3 days: Dec 1 (12 commits), Dec 8 (8), and Dec 10 (11). There were no commits from Nov 24 to Nov 30, Dec 2 to Dec 7, Dec 9, or Dec 11. 30 of the 31 commits carry a `Co-Authored-By: Claude` line; the Lab 8 reflection commit does not.

**Where it got stuck:**
- `b5d1840` (Dec 8) broke the reimbursement reminder, and `2a25f67` reverted it one minute later. The commit message says it was done on purpose to see CI fail.
- The Dec 8 CI workflow (`072c6e9`) and the S1–S3 acceptance-criteria tests (`de417da`) are only on the `ci/tests` branch, which was never merged into `main`. `main` had no CI until a separate workflow was added on Dec 10 (`116f5e7`).
- `ba8e26a` (Dec 1) updated `policies.sql` to match the live database, meaning the file and the database had drifted apart.
- `d22df39` (Dec 1) updated dependencies to fix npm audit vulnerabilities, 12 minutes after the Supabase connection commit.
- `4baf4f6` (Dec 10) redrew Diagram 2: the planned design sent database calls through the server (Option A), but the app was built with the browser calling Supabase directly (Option B).
- NFR-5 was committed with its old text on Dec 10 (`94e3732`) and corrected in a separate commit 12 minutes later (`9107c4a`).
- `39afba4` (Dec 10) rewrote the classifier prompt after the baseline eval run.
- `lab-07` work (Dec 8) stayed on its own branch until it was merged into `main` on Dec 10 (`fb368fa`).

**SDLC phases covered:**
- **Analysis:** FR-13, FR-14, FR-15 and changes to NFR-1 and NFR-5 in `discovery/requirements.md`; user stories S4–S7 in `specs/user-stories.md`.
- **Design:** ERD, schema, RLS policies, data-flow and architecture diagrams in `architecture/`; `specs/v2-spec.md` and `specs/ai-feature.md`. No files in `design/` changed.
- **Implementation:** Supabase sign-in and database, holidays route, version footer, escalation, classifier, process flow (`app/src/`).
- **Testing:** new test files for the database rows, holidays, escalation, classifier, and routes; 79 tests on `main`; CI runs on every push (`.github/workflows/test.yml`); 4 eval runs recorded in `specs/ai-eval-results.md`; Lab 6 API failure and RLS tests in `labs/lab-06/`.
- **Deployment:** Vercel deploy notes and a rollback in `labs/lab-07/deploys.md`; production at https://systems-starter.vercel.app; pushes to `main` on Dec 10 deployed the AI features and the process flow.

**Against the plan:** There is no "Done looks like" list in the repo to compare against.

## Retro

**1. Did you hit the goal? Yes, partly, or no, and why.**

I did complete my goal, my goal was to create a system that tracked overdue expenses and adding the ability to have AI integrated into my app made it even better. allowing for the drafting of emails and sorting expenses by priority.

**2. About how many hours did you spend on this sprint, all in?**

20 hours

**3. If the plan changed, why?**

the plan did not change, AI helped me steer my plan and goal in a direction that was feasible

**4. Actual difficulty, 1 to 5, and why it differed from what you predicted.**

3, i got confused while doing the sprints in terms of how to prompt AI and what was required of the sprint sometimes when the deliverables were numerous

**5. What will you change next sprint (or on your next project)?**

I would lay out a better plan for long term to mitigate the problems later on in the project. I would outline my goals and what success looks like to me.

**6. If this system were going into production for your user, what would you do next, and why?**

I would test even more and streamline the process more so that it is more user friendly to someone who does not have prior experience could pick up and use it.
