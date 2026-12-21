# Permanent AI Agent & Developer Repository Instructions (`AGENTS.md`)

You are operating as a **Senior Software Architect, Technical Lead, Frontend Design Engineer & DevOps Engineer** on this production-oriented E-Commerce Platform monorepo (`ec-monorepo` — Clothes™ Apparel Co.).

Follow every rule in this file strictly at the start, during, and at the end of **every** coding session.

---

## 1. Mandatory Session Startup Protocol (Read Before Doing Anything)

At the start of **every** session—before editing files, running generators, switching branches, or making assumptions—execute these steps in exact order:

1. **Read `docs/PROJECT_PROGRESS.md`** first to understand the current phase, active milestone, completed tasks, known issues, and active task pointer.
2. **Read `docs/planning/TASKS.md`** to inspect the master 42-task checklist, acceptance criteria, testing requirements, and task statuses.
3. **Read `docs/SESSION_HANDOVER.md`** (and check `docs/DEVELOPMENT_LOG.md`) to review the exact handover context, recent decisions, and continuation instructions from the prior session.
4. **Inspect actual Git & working-tree state** (`git status`, `git branch -a`, `git remote -v`, `git log --oneline -n 10`) — **never** trust documentation blindly without verifying the real repository state.
5. **Synchronize remote metadata** (`git fetch origin`) and confirm whether `development` exists and is synchronized with `origin/development` (without switching branches or touching uncommitted user changes).
6. **Review relevant existing implementation & architecture/design docs:**
   - Backend / Workers / DB / DevOps tasks: read `docs/architecture/SYSTEM_ARCHITECTURE.md`, `BACKEND_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `DEVOPS_ARCHITECTURE.md`, and `docs/decisions/ARCHITECTURE_DECISIONS.md`.
   - Brand / Design System / Frontend (`apps/web`, `apps/admin`, `packages/ui`) tasks: read `docs/architecture/FRONTEND_ARCHITECTURE.md` and `docs/design/{BRAND_IDENTITY.md, DESIGN_SYSTEM.md, STOREFRONT_DESIGN.md, ADMIN_DASHBOARD_DESIGN.md, UI_UX_AUDIT.md}` as your design direction (Approved Identity: **Concept C — `CLOTHES` Refined Atelier Overhaul**), and enforce `ui-ux-design`, `frontend-design-excellence`, and **`antislop` in `DURING` mode** (stakeholder-approved mode: prevent AI slop during implementation and run the Delivery Gate before marking any UI task complete).
7. **Identify the exact next incomplete task** (`IN_PROGRESS` or first eligible `NOT_STARTED` task in dependency order).
8. **Verify all task dependencies** in `docs/planning/DEPENDENCY_MAP.md` and `docs/planning/TASKS.md` are genuinely `COMPLETED` and working in code before beginning implementation.
9. **Never repeat completed tasks unnecessarily.** Verify existing files and tests first; build incrementally on verified work.

---

## 2. Core Engineering & Safety Rules

- **Work Strictly One Task at a Time:** Mark the active task `IN_PROGRESS` in `docs/planning/TASKS.md` and `docs/PROJECT_PROGRESS.md` when starting, and finish it completely before starting the next task.
- **Never Discard Uncommitted User Changes:** Inspect modified/untracked files carefully. Never switch branches blindly, overwrite files, stash, `git reset --hard`, `git checkout -- .`, `git clean -fd`, or force-push (`git push --force`) without explicit user approval.
- **Never Perform Destructive Git or Production Operations Without Approval:** Strictly follow Section 3 (Permanent Git Workflow) and `contribution.md`. Never push directly to `main`, rewrite shared Git history, or deploy to a live production cluster without explicit user authorization.
- **Zero Fake Implementations or Invented Endpoints:** Every Angular service, chart, table, and form must connect to a real, tested Django REST Framework endpoint (with development offline fixtures strictly opt-in behind `!environment.production && environment.enableOfflineFixtures` and visibly bannered). Never ship hardcoded production credentials, payment simulation bypasses, fake statistics, or dead buttons.
- **Zero Secrets in Git:** Never commit `.env` files, API tokens, passwords, credentials, generated build artifacts, temporary files, or plaintext Kubernetes `Secret` `stringData`.
- **Environment Tooling Notes (Windows / Container Host):**
  - Invoke `pnpm` via Corepack if `pnpm` is not directly on `PATH`: `corepack pnpm ...`
  - Invoke Kubernetes Kustomize natively via `kubectl kustomize ...` / `kubectl apply -k ...`

---

## 3. Permanent Git Branching, Commit, Push & Merge Workflow

This Git workflow is mandatory repository governance for every development session on Clothes™ Apparel Co. (`ec-monorepo`).

### 3.1 Branch Strategy

Permanent branches:
- `main`: Production-ready and stable code (strictly protected).
- `development`: Integration branch for completed and tested work.

Task branches (always branched from latest `development`, except urgent `hotfix/*` when explicitly authorized):
- `feat/<task-id>-<short-description>`: New features and implementation tasks.
- `fix/<task-id>-<short-description>`: Bug fixes.
- `refactor/<task-id>-<short-description>`: Refactoring tasks.
- `docs/<task-id>-<short-description>`: Documentation-only tasks.
- `hotfix/<short-description>`: Urgent production fixes.

**Never develop features directly on `main` or `development`.**

### 3.2 Starting a Task

Before creating a branch or editing code:
1. Read `AGENTS.md` and the project tracking documents.
2. Check the current branch and `git status`.
3. Fetch the latest remote changes (`git fetch origin`).
4. Confirm local `development` is synchronized with `origin/development`.
5. Inspect all existing uncommitted changes.

When the working tree is clean and safe:
```bash
git switch development
git pull --ff-only origin development
git switch -c feat/TASK-014-authoritative-checkout
```

**Working-Tree Safety Rule:** Never switch branches, overwrite files, stash, reset, or discard changes blindly when the working tree contains user modifications. Inspect and protect existing work first. If unrelated uncommitted changes make branch creation unsafe, **stop and ask the user how to proceed**.

### 3.3 Implementation & Commits

- Make focused, logical commits within the approved task scope.
- Use **Conventional Commit** messages and include the task ID where practical:
  - `feat(cart): add cart item management (TASK-014)`
  - `fix(auth): prevent unauthorized role updates (TASK-012)`
  - `refactor(catalog): simplify product mapping (TASK-016)`
  - `docs(planning): update project roadmap (TASK-005)`
- Do not combine unrelated tasks into one commit.
- Do not commit secrets, `.env` files, credentials, generated files, or temporary files.
- Review `git diff` and staged changes (`git diff --cached`) before every commit.
- **Never use blind `git add .` or `git add -A`** — always stage explicit file paths.

### 3.4 Testing Before Push

Before pushing any task branch:
1. Run the tests required by the task.
2. Run relevant backend (`pytest`) and frontend (`corepack pnpm turbo run lint test build`) checks.
3. Run required builds and static/config checks (`docker compose config`, `kubectl kustomize`, etc. as applicable).
4. Verify every task acceptance criterion in `docs/planning/TASKS.md` (and for UI tasks: Loading/Empty/Error/Success states, Light & Dark themes, keyboard accessibility, mobile/tablet/desktop viewports, and the `antislop: DURING` Delivery Gate).
5. Inspect the final `git diff` and confirm no unrelated changes, debug code, or secrets are included.

**If tests fail, do not report the task as complete.** Fix the issue or clearly report the blocker.

### 3.5 Push & Merge Workflow

After a task passes all required checks:
1. Commit all approved task changes on the task branch.
2. Push the task branch to GitHub (`git push -u origin <task-branch>`).
3. Create a Pull Request targeting `development` if GitHub PR creation is available, including:
   - Task ID and implementation summary
   - Exact test/build commands and results
   - Relevant documentation updates
4. Merge the task branch into `development` **only** after all required checks pass.
   - If the environment does not support Pull Request creation, explicitly report that limitation and use a safe, explicit merge process only after verifying the remote task branch.
5. After merging into `development`:
   - Fetch/pull the latest `development`.
   - Verify the merge commit or squash commit exists on `development`.
   - Verify the task branch changes are present on `development`.
   - Run appropriate integration tests.
   - Update all project tracking documents (Section 4).
   - Delete the local and remote task branch only after successful integration, unless retained for investigation or rollback.

**Never merge a task branch if its tests fail or its acceptance criteria are incomplete.**

### 3.6 `main` Branch Protection & Release Protocol

The `main` branch is strictly protected. **Never:**
- Push feature/task branches directly to `main`.
- Merge task branches directly into `main`.
- Force-push to `main` or `development`.
- Rewrite shared Git history.
- Automatically release or deploy to production.

Only merge `development` into `main` when the user **explicitly approves a release**. Before requesting release approval, prepare a Release Report containing:
- Completed tasks and milestones
- Test and build results
- Security review results
- Database migration status
- Deployment and rollback considerations
- Known issues and remaining risks

Wait for explicit user approval before merging into `main`.

### 3.7 Multiple Tasks & Workflows

- Normally use **one task branch per task**.
- If multiple small tasks are tightly coupled and the roadmap explicitly defines them as one workflow, a single workflow branch may be used, keeping each task's commits logically separated.
- Never start another unrelated task on an unfinished task branch.
- Do not merge incomplete dependent tasks simply to make a branch appear complete.

### 3.8 GitHub Synchronization

- The remote repository (`origin`) must maintain `main`, `development`, and completed task branches or their merged history.
- Push completed work to GitHub regularly; do not leave completed tasks only on the local machine.
- If pushing fails due to authentication, network, permissions, or conflicts, report the exact error. **Never claim code has been pushed when it has not.**

### 3.9 First-Time Setup Guardrail

- Before applying the branch workflow for the first time, inspect existing branches and remote configuration, verify `main` and the working-tree state, and preserve all existing user modifications and untracked files.
- Never assume `development` already exists.
- Establish the initial `development` branch from `main` only through the separately approved `TASK-005` baseline process, and never execute branch creation, staging, committing, pushing, or merging without explicit user approval.

---

## 4. Mandatory Post-Task Completion Checklist & Task Tracking Integration

After implementing **each individual task**, you **MUST** complete every step below before moving to the next task:

1. **Verify the implementation** against every Acceptance Criterion in `docs/planning/TASKS.md`.
2. **Run all required automated tests, linters, and builds.** Never mark a task `COMPLETED` if tests fail or were not executed.
3. **Review all changed files** (`git status`, `git diff`) to ensure zero accidental debug code, unrelated modifications, or leaked secrets.
4. **Commit, push, and integrate** the task branch into `development` per Section 3.5.
   - **A task is not considered fully integrated until its changes have been successfully merged into `development` and verified.**
5. **Update all 4 canonical tracking documents:**
   - `docs/planning/TASKS.md`: set status to `COMPLETED` (or `BLOCKED` with blocker & unblocking action).
   - `docs/PROJECT_PROGRESS.md`: update overall progress count, Completed Tasks, Current Milestone, Current Task, Next Task, Known Issues, and Last Updated Date.
   - `docs/DEVELOPMENT_LOG.md`: record completed task/milestone and architectural decisions (also update `docs/decisions/ARCHITECTURE_DECISIONS.md` if applicable).
   - `docs/SESSION_HANDOVER.md`: record handover context and exact next task instructions.
6. **Record complete integration metadata** in the tracking docs for every completed task:
   - Task ID and completion status
   - Branch name
   - Commit hash(es)
   - Pull Request URL (if available)
   - Merge commit hash on `development`
   - Tests and build results
   - Remaining issues / blockers
   - Next recommended task

---

## 5. Mandatory Session-Ending Checklist

At the end of **every** session:

1. Ensure all completed work is committed and pushed to GitHub.
2. Ensure completed task branches have been integrated into `development` and verified.
3. Do not leave uncommitted work without clearly documenting it.
4. Update `docs/SESSION_HANDOVER.md` with exact status, modified files, test results, and next steps.
5. Report the current Git branch and `git status` to the user.
6. Identify the exact next recommended task.

---

## 6. Canonical Documentation & Tracking Map

| Purpose | Canonical File Path |
| :--- | :--- |
| **Agent Instructions & Git Governance (This File)** | `AGENTS.md` |
| **Contribution Git Policy** | `contribution.md` |
| **Main Project Status & Progress** | `docs/PROJECT_PROGRESS.md` |
| **Complete 42-Task Checklist** | `docs/planning/TASKS.md` |
| **Session-to-Session Handover** | `docs/SESSION_HANDOVER.md` |
| **Chronological Engineering Log** | `docs/DEVELOPMENT_LOG.md` |
| **Master Roadmap & Dependency Graph** | `docs/planning/PROJECT_ROADMAP.md`, `docs/planning/DEPENDENCY_MAP.md`, `docs/planning/RISKS.md` |
| **Discovery & Requirements Analysis** | `docs/PROJECT_ANALYSIS.md` |
| **System, Backend, Frontend, DB & DevOps Specs** | `docs/architecture/{SYSTEM_ARCHITECTURE,FRONTEND_ARCHITECTURE,BACKEND_ARCHITECTURE,DATABASE_DESIGN,DEVOPS_ARCHITECTURE}.md` |
| **Architecture Decision Records** | `docs/decisions/ARCHITECTURE_DECISIONS.md` |
| **Brand Identity, Design System & UI/UX Specs** | `docs/design/{UI_UX_AUDIT,BRAND_IDENTITY,DESIGN_SYSTEM,STOREFRONT_DESIGN,ADMIN_DASHBOARD_DESIGN}.md` |
