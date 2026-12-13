# Project Map And Verified Command Shapes

Resolve these paths relative to the chosen checkout. Never depend on a user's home directory. Repository identities and package scripts below were inspected on 2026-12-13; re-read them after updates.

For a new recipient without code, use `scripts/bootstrap-runtime.mjs` from the skill. Its pinned public sources are listed in `assets/runtime-manifest.json`; no private repository access is required. Read [runtime-validation.md](runtime-validation.md) for current build results and known test failures. Public copies deliberately replace private handovers with generic onboarding.

| Checkout | Identity | Main ownership |
| --- | --- | --- |
| Word server | root `package.json`: `word-automation-server` | Nest/Express, OOXML parsing, Drive, drafts, templates, Moodle sync |
| Word client | root `package.json`: `word-automation-client` | React/Vite/TypeScript, review, comparison, page preview, visual template editors |
| Classe | `server/package.json`: `classe-automation-server`; `client/package.json`: `classe-automation-client` | Classe API/catalogs, old/new rendering, Moodle sync |

The separate Word client/server are current. An earlier `word-automation` repository can remain as history. The merged archive is not a source of truth. Do not copy pending changes from old checkouts over current code.

## Word Server

Requires Node/npm; Playwright Chromium for browser workflows. Check `engines`, the lockfile, and actual dependency engine requirements; older README minimum versions can lag dependencies.

```sh
npm ci
npm run build
npm test
npm run dev
```

Default API: `http://localhost:3001`; `GET /health` and `GET /ready` are health/readiness checks, not authorization to run writes. Full tests include local synthetic QA; any additional live QA must be scoped separately.

Important files:
- `src/word-lesson/parseLessonDocx.ts`, `types.ts`, `parse/googleDriveFolder.ts`
- `src/word-lesson/contentPresentation.ts`, `lessonModuleArtifacts.ts`, `newTemplateDocx.ts`
- `src/word-lesson/template-settings/`
- `src/render/parsed-lesson-render.service.ts`, `template-settings.service.ts`, `word-flow-draft.service.ts`
- `src/render/moodle-question-sync.service.ts`, `moodle-worksheet-publish-job.service.ts`
- `src/render/moodle-teacher-guide-book.ts`, `toshba-teacher-guide.ts`
- `scripts/qa/` for focused contracts and historical repair scripts; inspect defaults and side effects first.

## Word Client

```sh
npm ci
npm run lint
npm run build
npm run dev
```

Default UI: `http://localhost:5174`. Vite proxies `/api` to port 3001. An explicit `VITE_INTERNAL_RENDER_BASE_URL` overrides routing; no server credentials belong in a `VITE_*` variable.

Important files: `src/pages/ProductFlowPage.tsx`, `HomePage.tsx`, `TemplateSettingsPage.tsx`, `WorksheetTemplateSettingsPage.tsx`, `src/features/wordFlow`, `src/components/template/VisualTemplateBuilder.tsx`, `src/functions/api`, and `src/shared`.

## Classe

Run separately in `server/` and `client/`:

```sh
# server/
npm ci
npm run build
npm run dev
```

```sh
# client/
npm ci
npm run lint
npm run build
npm run dev
```

Default ports: API 3002, UI 5175. `server`'s `npm test` currently only prints `No tests`; do not report it as test coverage. Read `manifests/` and `.agents/skills/` for repository-specific tools, environment schemas, and safety.

## Configuration And Access

Create `.env` from the checkout's example only if it does not exist. Use the operator's credentials through the supported login flow/environment. Relevant backend variables include `MOODLE_USERNAME`, `MOODLE_PASSWORD`, `MOODLE_STORAGE_STATE_PATH`, `QA_BASE_API`, `QA_BASE_WEB`, and the source-specific `CLASSE_*` settings. Inspect the current configuration contract for the complete list; some are optional.

Install the checkout's matching browser with `npx playwright install chromium` when browser automation is needed. Do not borrow a different Playwright executable/version blindly. Interactive SSO may still require the operator; session files are private and expire.

Google Drive/Docs/Slides tools, browser tooling, and Git access depend on the receiving operator's environment. The skill does not install plugins or inherit the author's sessions. Do not require AI API keys unless an actual selected feature needs them; follow the runtime credential-setup workflow if it does.

Production deployment is a separate task with its own approval, environment, and secrets. Source snapshots and this skill do not include a deployment entitlement.
