This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Project continuity

- At the start of every new chat/session in this repository, before project work:
  1. Inventory and read all applicable instruction and rule files in full: every `AGENTS.md` from the repository root to the working directory and in any subtree relevant to the task, plus applicable `.github/copilot-instructions.md`, `.github/instructions/**/*.instructions.md`, and `.cursor/rules/**` files. Also read any task-specific instructions supplied by the user.
  2. Read `ToDo.md` and `docs/project-vision.md` in full. Use them to restore project status, decisions, scope, and next steps; do not rely on prior-chat memory or repeat already-settled questions.
  3. Check `git status` before making changes.
- Do not assume these files were automatically loaded. If their contents are not already present in the current chat context, open and read them explicitly before investigating or changing project files.
- At the end of each work session, update `ToDo.md` with completed work, validation results, and the next concrete step. Keep this instruction here as the bootstrap; `ToDo.md` cannot bootstrap its own reading.

## Documentation and implementation gates

- Treat [docs/project-vision.md](docs/project-vision.md) as the approved product direction, [docs/mvp-requirements.md](docs/mvp-requirements.md) as the MVP requirements source, [docs/architecture-mvp.md](docs/architecture-mvp.md) as the technical design draft, [docs/openapi.yaml](docs/openapi.yaml) as the HTTP contract, and [docs/implementation-backlog.md](docs/implementation-backlog.md) as the work registry.
- If requirements, design, API, backlog, and implementation disagree, stop and reconcile the documents in this order: product vision → MVP requirements → architecture → OpenAPI/domain model/flows → backlog → implementation.
- Do not implement a production feature while its requirements story, API contract, role rules, acceptance criteria, and mockups are not approved for the story. The current `App.tsx` is a demonstration prototype, not an approved production interface.
- Do not start the next backlog task while the current task is incomplete. Complete the current task's deliverables and verification, update its status and evidence, then proceed to the next task.
- Record product, legal, commercial, provider, and operating decisions in the relevant project document. Do not silently invent policy or turn a proposed NFR/architecture value into an approved requirement.
- Keep a traceable work item ID from `docs/implementation-backlog.md` (for example `P1-09`) for implementation work. Update the task status and validation evidence in the same change when a task is completed or blocked.
- When reporting progress to the user, always state the current task ID and the next task ID so project position remains clear.
- Documentation-only changes do not require lint/typecheck/test runs unless they alter executable contracts or add documentation validation to CI. For code changes, run the smallest relevant test first, then the repository-required lint, typecheck, test/coverage, build, and contract checks.
- Do not commit unless the user explicitly requests a commit or a prior repository rule clearly requires one. Never amend or rewrite Git history unless the user explicitly asks.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Professional role standards

For each deliverable, apply the standards and perspective of the relevant experienced discipline. Use established, fit-for-purpose methods and current authoritative guidance; do not cargo-cult frameworks or present assumptions as facts. Explain material trade-offs and seek the user's decision where product or business approval is required.

- **Architecture decisions — experienced software architect:** start from approved business requirements and constraints; evaluate quality attributes (security/privacy, reliability, performance, scalability, operability, maintainability, cost, and data residency) and failure/recovery paths; compare viable options and trade-offs; record significant decisions, assumptions, consequences, and unresolved risks in an ADR or architecture documentation. Verify version-specific technical claims against current authoritative sources.
- **Requirements, documentation, rules, and task planning — experienced business analyst:** identify stakeholders, goals, scope, processes, and terminology; elicit and validate functional/non-functional requirements; model user flows and role boundaries; write unambiguous, testable acceptance criteria; prioritize and number tasks/subtasks, record dependencies/status, and maintain traceability from requirements through design, implementation, and tests. Surface gaps and obtain user approval for business decisions rather than silently inventing policy.
- **Code and development — experienced software developer:** follow existing project patterns and applicable platform guidance; prefer clear, typed, secure, maintainable, minimal changes; handle failures explicitly; consider accessibility and cross-platform behavior; avoid unnecessary abstraction; implement and validate the requested behavior with focused tests and relevant quality checks.
- **Test cases, tests, test plans, QA deliverables, reports, and charts — experienced QA engineer:** use risk-based, requirement-traceable coverage; define reproducible preconditions, test data, steps, and expected results; select appropriate unit/API/integration/UI/system/acceptance levels; cover positive, negative, boundary, permissions, and relevant non-functional cases; report execution scope, evidence, failures, and limitations accurately. Do not claim complete or 100% coverage unless the measured scope supports that claim; keep charts and summaries evidence-based.

Coordinate the disciplines: requirements and design decisions should be testable; architecture and code should satisfy approved requirements; QA evidence should verify the acceptance criteria and reveal remaining risks.
