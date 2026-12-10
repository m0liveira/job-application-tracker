# Job Application Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A GitHub Pages website and a Chrome-family extension that read and write each user's own Google Sheet (through an Apps Script web app inside that sheet) to track job applications and show useful statistics.

**Architecture:** pnpm TypeScript monorepo. `packages/shared` holds the column schema, types, statistics, edit rules and the HTTP client, and is used everywhere. `apps/apps-script` compiles TypeScript, including the shared schema, into one `Code.gs` that serves `list`/`add`/`update` over the sheet. `apps/extension` (MV3, React popup) reads the job page on click and saves a row. `apps/web` (React + Vite, hash routing) shows a dashboard and an applications list and makes small edits.

**Tech Stack:** Node 22, pnpm 10 (via corepack), TypeScript 5 (strict), Vitest 3 (+ jsdom, @testing-library/react), React 19, Vite, react-router (hash router), Recharts, Tailwind CSS v4 (`@tailwindcss/vite`), `@jat/design-system` tokens, Geist fonts via `@fontsource-variable/geist` + `@fontsource-variable/geist-mono`, lucide-react, esbuild, @types/chrome, @types/google-apps-script.

**Spec:** `docs/superpowers/specs/2026-12-10-job-application-tracker-design.md`. Read it before any task.

## Global Constraints

- **Git:** every task is done on the feature branch named in its section heading. Branch off an up-to-date `main`; one branch covers several tasks. Commit messages use git-cz / conventional format, `type(scope): subject` (types: feat, fix, chore, docs, test, refactor, ci, build). **Never add a `Co-Authored-By` trailer or any other attribution line.** This is the user's explicit rule and overrides any default attribution instruction.
- When a branch's tasks are done, merge it into `main` using superpowers:finishing-a-development-branch before starting the next branch.
- `SCHEMA_VERSION = 1`. Sheet tab name `Applications`. Dates are `YYYY-MM-DD` strings in the user's local time zone. Empty is `''`, never `null`, in rows.
- Column order (exact): `id, company, role, link, source, location, salary_range, date_applied, status, interview_stage, follow_up_date, reply_date, notes, furthest_status`.
- Statuses (exact): `Saved, Applied, Screening, Interviewing, Offer, Accepted, Rejected, Withdrawn`. Terminal: `Accepted, Rejected, Withdrawn`. Progression for `furthest_status`: `Saved → Applied → Screening → Interviewing → Offer → Accepted`.
- Fields `update` may change (exact): `status, interview_stage, follow_up_date, reply_date, notes, date_applied`.
- Ghosted default threshold: 21 days. Response rate by source: only sources with ≥ 3 applications. Applications-per-week chart: last 12 ISO weeks.
- No backend, no analytics, no third-party calls. The only network target is the user's Apps Script URL.
- Extension permissions are exactly `activeTab`, `scripting`, `storage`; host permissions are exactly `https://script.google.com/*` and `https://script.googleusercontent.com/*`.
- POSTs to Apps Script use header `Content-Type: text/plain;charset=utf-8` with a JSON body. Never `application/json`, which triggers a CORS preflight that fails.
- Script responses: `{ ok: true, data }` or `{ ok: false, error: { code, message, existing? } }`.
- Website URL constant: `https://m0liveira.github.io/job-application-tracker/`. Vite `base` is `/job-application-tracker/` in the Pages build.
- **Design system (all UI work: Tasks 10, 11, 12, 13, 14):** follow `docs/design-system.md` and use only `@jat/design-system` tokens via Tailwind utilities (no raw hex, no ad-hoc font sizes or easings). Before writing UI, the implementer **must load the `ui-ux-pro-max:design` skill** (visual design following the design system) **and the `emil-design-eng` skill** (subtle premium motion, following the Motion catalogue in `docs/design-system.md` §6). Each UI app's CSS entry is `@import "tailwindcss"; @import "@jat/design-system/theme.css";` and its JS entry imports `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`. Run the §8 accessibility checklist before committing a UI task.
- If `pnpm` is missing: run `corepack enable`. If that fails without admin rights, run `npm i -g pnpm@10`.

## Review Focus

1. **Sheets edited by hand.** Date cells come back as `Date` objects; statuses are typed in any case (`applied`), are unknown (`Ghosted`) or are blank; rows are fully blank. Expected: dates become `YYYY-MM-DD`, statuses match case-insensitively, unknown or blank statuses read as `Applied` (or `Saved` if `date_applied` is blank), blank rows are skipped. Pinned in Task 5.
2. **Columns reordered or extra columns added by the user.** Expected: the script maps by header name, keeps extra columns untouched, and appends missing headers on repair. Pinned in Task 5.
3. **The wrong address pasted in setup.** This might be the spreadsheet URL, a `/dev` URL, or a deployment that returns a Google login HTML page. Expected: a clear "this isn't a Job Tracker web app address" message, not a JSON parse crash. Pinned in Tasks 4 and 11.
4. **Zero applications, or only Saved ones.** Expected: no `NaN`; rates and medians are `null` and shown as "—"; the charts are empty but render. Pinned in Tasks 2 and 13.
5. **Links that differ only in tracking.** For example, LinkedIn `/jobs/search?currentJobId=…` vs `/jobs/view/…`, Indeed `viewjob?jk=…&from=…`, or `utm_*` parameters. Expected: they're detected as duplicates. Pinned in Task 7.

---

## Branch `docs/design-spec` (exists)

The spec is already committed there. Commit this plan on it (`docs(plan): add implementation plan`), then merge it into `main` before Task 1.

## Branch `feat/shared-core`

### Task 1: Monorepo scaffold + shared schema and dates

**Files:**
- Include the existing `packages/design-system` package (already created) in the workspace; its `test` script runs the contrast check, so CI covers it.
- Create: `package.json` (private root, scripts `test`, `build`, `typecheck` running `pnpm -r`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `tsconfig.base.json` (strict, `moduleResolution: bundler`, `target: ES2022`), `.gitignore` (node_modules, dist), `.gitattributes` (`* text=auto eol=lf`), `.nvmrc` (`22`), `.github/workflows/ci.yml` (on pull_request and push: pnpm install, typecheck, test)
- Create: `packages/shared/package.json` (name `@jat/shared`, `"type": "module"`, exports `./src/index.ts`, so consumers compile the source and there's no build step), `packages/shared/tsconfig.json`, `packages/shared/vitest.config.ts`
- Create: `packages/shared/src/schema.ts`, `packages/shared/src/dates.ts`, `packages/shared/src/index.ts`
- Test: `packages/shared/test/schema.test.ts`, `packages/shared/test/dates.test.ts`, `packages/shared/test/fixtures.ts`

**Interfaces:**
- Produces (`@jat/shared`):
  - `type Status = 'Saved'|'Applied'|'Screening'|'Interviewing'|'Offer'|'Accepted'|'Rejected'|'Withdrawn'`
  - `interface Application { id; company; role; link; source; location; salary_range; date_applied; status: Status; interview_stage; follow_up_date; reply_date; notes; furthest_status: Status }` (all others `string`)
  - `type NewApplication = Omit<Application, 'id'|'furthest_status'>`
  - `type EditableField = 'status'|'interview_stage'|'follow_up_date'|'reply_date'|'notes'|'date_applied'`
  - consts `SCHEMA_VERSION`, `SHEET_NAME`, `COLUMNS: readonly (keyof Application)[]`, `STATUSES`, `TERMINAL_STATUSES`, `PROGRESSION`, `EDITABLE_FIELDS`
  - `parseStatus(raw: string): Status | null` (trimmed, case-insensitive)
  - `advanceFurthest(current: Status | null, next: Status): Status`
  - `todayISO(now?: Date): string`, `daysBetween(fromISO: string, toISO: string): number`, `isoWeekKey(iso: string): string` (e.g. `'2026-W50'`), `lastNWeekKeys(n: number, todayIso: string): string[]` (oldest first, ends with the current week)
  - `test/fixtures.ts`: `app(overrides?: Partial<Application>): Application` with blank defaults, `status: 'Applied'`, `furthest_status: 'Applied'`, `source: 'LinkedIn'`

- [ ] **Step 1: Scaffold the root and the shared package**, then run `pnpm install`. Expected: the lockfile is created and there are no errors.
- [ ] **Step 2: Write the failing tests**

```ts
// schema.test.ts
expect(COLUMNS).toEqual(['id','company','role','link','source','location','salary_range','date_applied','status','interview_stage','follow_up_date','reply_date','notes','furthest_status']);
expect(parseStatus(' interviewing ')).toBe('Interviewing');
expect(parseStatus('Ghosted')).toBeNull();
expect(parseStatus('')).toBeNull();
expect(advanceFurthest('Applied', 'Interviewing')).toBe('Interviewing');
expect(advanceFurthest('Interviewing', 'Screening')).toBe('Interviewing'); // never backwards
expect(advanceFurthest('Screening', 'Rejected')).toBe('Screening');        // terminal-negative doesn't move
expect(advanceFurthest(null, 'Rejected')).toBe('Applied');
expect(advanceFurthest(null, 'Saved')).toBe('Saved');
expect(advanceFurthest('Saved', 'Applied')).toBe('Applied');
// dates.test.ts
expect(todayISO(new Date(2026, 11, 10, 23, 30))).toBe('2026-12-10'); // local time, not UTC
expect(daysBetween('2026-11-10', '2026-11-20')).toBe(10);
expect(isoWeekKey('2026-11-01')).toBe('2026-W44');
expect(isoWeekKey('2026-12-10')).toBe('2026-W50');
expect(isoWeekKey('2027-01-01')).toBe('2026-W53'); // year boundary
const weeks = lastNWeekKeys(12, '2026-12-10');
expect(weeks).toHaveLength(12); expect(weeks[0]).toBe('2026-W39'); expect(weeks[11]).toBe('2026-W50');
```

- [ ] **Step 3: Run** `pnpm --filter @jat/shared test`. Expected: FAIL (modules not found).
- [ ] **Step 4: Implement `schema.ts` and `dates.ts`.** `daysBetween` parses both dates as UTC midnight to avoid daylight-saving drift. `lastNWeekKeys` steps back 7 days at a time from today.
- [ ] **Step 5: Run the tests.** Expected: PASS. Also run `pnpm typecheck`. Expected: no errors.
- [ ] **Step 6: Commit** `chore(repo): scaffold pnpm monorepo and ci` (scaffold files), then `feat(shared): add sheet schema and date helpers`.

### Task 2: Statistics

**Files:**
- Create: `packages/shared/src/stats.ts` (export from `index.ts`)
- Test: `packages/shared/test/stats.test.ts`

**Interfaces:**
- Consumes: `Application`, `PROGRESSION`, `TERMINAL_STATUSES`, the date helpers, and `app()` (Task 1).
- Produces:
  - `isResponded(row: Application): boolean`
  - `computeStats(rows: Application[], opts: { today: string; ghostedAfterDays: number }): Stats`
  - `interface Stats { total: number; responded: number; responseRate: number|null; medianDaysToReply: number|null; ghosted: number; activeInterviews: number; perWeek: {week: string; count: number}[]; pipeline: {stage: Status; count: number}[]; rejected: number; withdrawn: number; bySource: {source: string; total: number; responded: number; rate: number}[] }`
  - `followUpsDue(rows, today): Application[]` (sorted by follow_up_date ascending), `awaitingReply(rows): Application[]` (oldest date_applied first), `savedToApply(rows): Application[]` (spreadsheet order reversed, newest first), `daysWaiting(row, today): number`

- [ ] **Step 1: Write the failing tests** using this fixture (today `2026-12-10`, threshold 21):

```ts
const rows = [
  app({ id:'A', date_applied:'2026-11-01' }),                                                    // ghosted
  app({ id:'B', date_applied:'2026-12-01' }),                                                    // awaiting
  app({ id:'C', status:'Rejected', date_applied:'2026-11-10', reply_date:'2026-11-20' }),
  app({ id:'D', status:'Interviewing', furthest_status:'Interviewing', source:'Indeed', date_applied:'2026-11-15', reply_date:'2026-11-19', follow_up_date:'2026-12-09' }),
  app({ id:'E', status:'Withdrawn', source:'Indeed', date_applied:'2026-11-20' }),               // not a response
  app({ id:'F', status:'Saved', furthest_status:'Saved', date_applied:'' }),                     // excluded
  app({ id:'G', status:'Rejected', furthest_status:'Screening', source:'Greenhouse', date_applied:'2026-11-25' }),
];
const s = computeStats(rows, { today:'2026-12-10', ghostedAfterDays:21 });
expect(s.total).toBe(6); expect(s.responded).toBe(3); expect(s.responseRate).toBe(0.5);
expect(s.medianDaysToReply).toBe(7); expect(s.ghosted).toBe(1); expect(s.activeInterviews).toBe(1);
expect(s.pipeline).toEqual([{stage:'Applied',count:6},{stage:'Screening',count:2},{stage:'Interviewing',count:1},{stage:'Offer',count:0},{stage:'Accepted',count:0}]);
expect(s.rejected).toBe(2); expect(s.withdrawn).toBe(1);
expect(s.bySource).toEqual([{source:'LinkedIn',total:3,responded:1,rate:1/3}]);
expect(s.perWeek).toHaveLength(12);
const wk = Object.fromEntries(s.perWeek.map(w => [w.week, w.count]));
expect(wk['2026-W44']).toBe(1); expect(wk['2026-W46']).toBe(2); expect(wk['2026-W49']).toBe(1); expect(wk['2026-W50']).toBe(0);
expect(followUpsDue(rows, '2026-12-10').map(r => r.id)).toEqual(['D']);
expect(awaitingReply(rows).map(r => r.id)).toEqual(['A','B']);
expect(savedToApply(rows).map(r => r.id)).toEqual(['F']);
// Review Focus 4: empty and Saved-only
for (const input of [[], [app({ status:'Saved', furthest_status:'Saved', date_applied:'' })]]) {
  const e = computeStats(input, { today:'2026-12-10', ghostedAfterDays:21 });
  expect(e.total).toBe(0); expect(e.responseRate).toBeNull(); expect(e.medianDaysToReply).toBeNull();
  expect(e.perWeek.every(w => w.count === 0)).toBe(true); expect(e.bySource).toEqual([]);
}
```

  Also test that a terminal row with a past `follow_up_date` is not in `followUpsDue`, and that the median of an even count is the mean of the two middle values (already covered by 10 and 4 → 7).
- [ ] **Step 2: Run** `pnpm --filter @jat/shared test stats`. Expected: FAIL.
- [ ] **Step 3: Implement `stats.ts`** following the spec's "Statistic definitions" exactly. `Saved` rows are filtered out first. Pipeline counts a row for each stage at or below its `furthest_status` index in `PROGRESSION`, and `Saved` isn't a pipeline stage.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): add application statistics`.

### Task 3: Edit rules

**Files:**
- Create: `packages/shared/src/edits.ts`
- Test: `packages/shared/test/edits.test.ts`

**Interfaces:**
- Produces:
  - `type EditAction = {kind:'replyReceived'} | {kind:'markApplied'} | {kind:'setStatus'; status: Status} | {kind:'setFollowUp'; date: string} | {kind:'setText'; field:'interview_stage'|'notes'; value: string}`
  - `planEdit(row: Application, action: EditAction, today: string): Partial<Pick<Application, EditableField>>`
  - `applyLocally(row: Application, changes: Partial<Application>): Application` (merges and recomputes `furthest_status` with `advanceFurthest`; used for optimistic UI)

- [ ] **Step 1: Write the failing tests**

```ts
const T = '2026-12-10';
expect(planEdit(app(), {kind:'replyReceived'}, T)).toEqual({ reply_date: T });
expect(planEdit(app({ reply_date:'2026-12-01' }), {kind:'replyReceived'}, T)).toEqual({}); // keep the first reply
expect(planEdit(app({ status:'Saved', date_applied:'' }), {kind:'markApplied'}, T)).toEqual({ status:'Applied', date_applied: T });
expect(() => planEdit(app(), {kind:'markApplied'}, T)).toThrow();
expect(planEdit(app(), {kind:'setStatus', status:'Interviewing'}, T)).toEqual({ status:'Interviewing', reply_date: T });
expect(planEdit(app(), {kind:'setStatus', status:'Withdrawn'}, T)).toEqual({ status:'Withdrawn' });
expect(planEdit(app({ reply_date:'2026-12-01' }), {kind:'setStatus', status:'Rejected'}, T)).toEqual({ status:'Rejected' });
expect(planEdit(app(), {kind:'setFollowUp', date:''}, T)).toEqual({ follow_up_date:'' });
expect(planEdit(app(), {kind:'setText', field:'notes', value:'hi'}, T)).toEqual({ notes:'hi' });
expect(applyLocally(app(), { status:'Offer' }).furthest_status).toBe('Offer');
```

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement `edits.ts`.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): add website edit rules`.

### Task 4: HTTP client for the Apps Script web app

**Files:**
- Create: `packages/shared/src/api.ts`
- Test: `packages/shared/test/api.test.ts`

**Interfaces:**
- Produces:
  - `type TrackerErrorCode = 'network'|'not_tracker'|'schema_mismatch'|'duplicate'|'not_found'|'bad_request'|'server'`
  - `class TrackerError extends Error { code: TrackerErrorCode; existing?: Application }`
  - `isWebAppUrl(url: string): boolean`: true only for `https://script.google.com/macros/s/<id>/exec` (an optional `/a/<domain>` segment after `macros` is allowed)
  - `createClient(url: string, fetchImpl: typeof fetch = fetch): TrackerClient`
  - `interface TrackerClient { list(): Promise<Application[]>; add(row: NewApplication, opts?: {force?: boolean}): Promise<Application>; update(id: string, changes: Partial<Pick<Application, EditableField>>): Promise<Application> }`
  - `TRACKER_ERROR_MESSAGES: Record<TrackerErrorCode, string>`: user-facing text. `not_tracker` = "This address isn't a Job Tracker web app. Copy the Web app URL from Deploy → Manage deployments." `schema_mismatch` = "Your sheet's script is out of date. Follow the update steps in the README."

- [ ] **Step 1: Write the failing tests** with a fake `fetchImpl`:
  - `list()` calls `${url}?action=list` with GET and returns `data.rows` when `data.schemaVersion === 1`.
  - When `schemaVersion` is `2` → rejects with code `schema_mismatch`.
  - A response body of `'<!DOCTYPE html><html>Sign in</html>'` → `not_tracker` (Review Focus 3).
  - `fetchImpl` rejects → `network`.
  - `add(row, {force:true})` POSTs with header `Content-Type: text/plain;charset=utf-8` and the body `JSON.stringify({action:'add', row, force:true})`.
  - `{ok:false, error:{code:'duplicate', message:'x', existing: app({id:'Z'})}}` → a `TrackerError` with `code 'duplicate'` and `existing.id 'Z'`.
  - `isWebAppUrl` returns true for `'https://script.google.com/macros/s/AKfycbx123/exec'`, and false for `'https://docs.google.com/spreadsheets/d/1abc/edit'`, `'https://script.google.com/macros/s/AKfycbx123/dev'` and `'not a url'`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement `api.ts`.** Read the body as text, then `JSON.parse` inside a try/catch; a parse failure or a non-object becomes `not_tracker`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): add apps script http client`. Then finish the branch (merge into `main`).

## Branch `feat/apps-script`

### Task 5: Script core (pure, testable)

**Files:**
- Create: `apps/apps-script/package.json` (`@jat/apps-script`, depends on `@jat/shared`), `tsconfig.json`, `vitest.config.ts`
- Create: `apps/apps-script/src/core.ts`
- Test: `apps/apps-script/test/core.test.ts`, `apps/apps-script/test/memoryTable.ts`

**Interfaces:**
- Consumes: the schema, `advanceFurthest`, `parseStatus` and `SCHEMA_VERSION` from `@jat/shared`.
- Produces:
  - `type Cell = string | number | boolean | Date`
  - `interface Table { getHeaders(): string[]; setHeaders(h: string[]): void; getRows(): Cell[][]; appendRow(v: Cell[]): void; setRow(i: number, v: Cell[]): void }` (`i` is the 0-based data-row index)
  - `interface Deps { newId(): string; formatDate(d: Date): string }`
  - `readAll(t: Table, deps: Deps): { rows: Application[]; indexById: Map<string, number> }`
  - `handleGet(t, params: Record<string,string>, deps): Response`, `handlePost(t, body: string, deps): Response` where `type Response = {ok:true; data:unknown} | {ok:false; error:{code:string; message:string; existing?: Application}}`
  - `repair(t: Table, deps): void`: appends missing headers (in `COLUMNS` order) after the existing ones, fills empty `id`s, and fills empty `furthest_status` with `advanceFurthest(null, status)`
  - `onStatusEdited(t: Table, rowIndex: number, deps): void`
  - `test/memoryTable.ts`: `memoryTable(headers: string[], rows: Cell[][]): Table & { dump(): Cell[][] }`

- [ ] **Step 1: Write the failing tests:**
  - **Header mapping (Review Focus 2):** headers `['company','id','role','My extra', ...the rest]` → `list` returns objects keyed correctly. After an `update`, the `My extra` cell is unchanged in `dump()`.
  - **Hand-edited cells (Review Focus 1):** `new Date(2026,10,1)` in `date_applied` → `'2026-11-01'` (via `deps.formatDate`). Status `'applied'` → `'Applied'`. Status `'Ghosted'` → `'Applied'`. A blank status with a blank `date_applied` → `'Saved'`. A fully blank row is skipped.
  - `handleGet(t, {action:'list'})` → `data.schemaVersion === 1`.
  - `add` appends a row with `id` from `deps.newId()` and `furthest_status: 'Applied'`. Adding the same `link` again → `{ok:false, error:{code:'duplicate', existing}}`. With `force: true` → appended.
  - `update` with `{status:'Interviewing'}` sets `furthest_status 'Interviewing'`. A later `{status:'Rejected'}` keeps `'Interviewing'`. `{company:'x'}` → `bad_request`. An unknown id → `not_found`.
  - A body of `'not json'` → `bad_request`. An unknown action → `bad_request`.
  - `repair`: on a table missing the `notes`, `furthest_status` and `id` headers with two rows, the headers are appended, every row gets an id, and `furthest_status` is filled.
  - `onStatusEdited` advances `furthest_status` for that row only.
- [ ] **Step 2: Run** `pnpm --filter @jat/apps-script test`. Expected: FAIL.
- [ ] **Step 3: Implement `core.ts`.** Map by header name. Writes put values at the header's column index and preserve unknown columns.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(apps-script): add sheet request handling core`.

### Task 6: Apps Script adapter, build to `Code.gs`, and setup docs

**Files:**
- Create: `apps/apps-script/src/gas.ts` (the `SpreadsheetApp` `Table` adapter plus the exported `doGet`, `doPost`, `onOpen`, `onEdit` and `setupOrRepair`), `apps/apps-script/scripts/build.mjs`, `apps/apps-script/appsscript.json` (timeZone placeholder, `"webapp": {"executeAs":"USER_DEPLOYING","access":"ANYONE_ANONYMOUS"}`, runtime V8)
- Create: `apps/apps-script/README.md`, which covers how to build, how to paste the result, and how the maintainer creates the public template sheet
- Test: `apps/apps-script/test/build.test.ts`

**Interfaces:**
- Consumes: Task 5's `handleGet`, `handlePost`, `repair`, `onStatusEdited` and `Table`.
- Produces: `apps/apps-script/dist/Code.gs`, a single file with global functions `doGet(e)`, `doPost(e)`, `onOpen()`, `onEdit(e)` and `setupOrRepair()`.

- [ ] **Step 1: Write the failing test.** Run the build, read `dist/Code.gs`, and assert that it contains `function doGet(`, `function doPost(`, `function onOpen(`, `function onEdit(` and `function setupOrRepair(`, and that it contains no `import ` or `export ` statements.
- [ ] **Step 2: Run** it. Expected: FAIL (no build script).
- [ ] **Step 3: Implement `gas.ts` and `build.mjs`.** esbuild bundles `src/gas.ts` with `format: 'iife'` and `globalName: 'JobTracker'`, then appends wrappers such as `function doGet(e){return JobTracker.doGet(e)}` for each entry point. In `gas.ts`:
  - `deps.newId = Utilities.getUuid`.
  - `deps.formatDate` uses `Utilities.formatDate(d, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd')`.
  - `doPost` wraps `handlePost` in `LockService.getScriptLock().waitLock(10000)`.
  - Responses use `ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON)`.
  - `onOpen` adds the menu **Job Tracker → Set up / repair**.
  - `onEdit` calls `onStatusEdited` only when the edited column header is `status` on the `Applications` sheet.
  - Date columns are written as text (`setNumberFormat('@')` on the date columns in `setupOrRepair`), so they round-trip as `YYYY-MM-DD`.
  - Add `"build": "node scripts/build.mjs"` to the package.
- [ ] **Step 4: Run** the tests and the build. Expected: PASS, and `dist/Code.gs` exists.
- [ ] **Step 5: Manual verification (needs a Google account, so ask the user).** Paste `Code.gs` into a blank sheet's Apps Script, run `setupOrRepair`, and deploy it as a web app. Then:
  - `curl -L "<url>?action=list"` → `{"ok":true,"data":{"schemaVersion":1,"rows":[]}}`
  - `curl -L -H "Content-Type: text/plain;charset=utf-8" -d '{"action":"add","row":{...}}' <url>` → a row with an id appears in the sheet.

  Record the outcome in the commit message body.
- [ ] **Step 6: Commit** `feat(apps-script): add apps script adapter and build`. Then finish the branch.

## Branch `feat/extension`

### Task 7: Link canonicalisation and source detection

**Files:**
- Create: `apps/extension/package.json` (`@jat/extension`; dependencies react, react-dom, `@jat/shared`; `@jat/design-system`, lucide-react, @fontsource-variable/geist; dev dependencies vite, @vitejs/plugin-react, tailwindcss, @tailwindcss/vite, esbuild, @types/chrome, jsdom), `tsconfig.json`, `vitest.config.ts` (environment `jsdom`)
- Create: `apps/extension/src/link.ts`
- Test: `apps/extension/test/link.test.ts`

**Interfaces:**
- Produces: `canonicalizeLink(url: string): string`, `detectSource(url: string): string`

- [ ] **Step 1: Write the failing tests (Review Focus 5)**

```ts
expect(canonicalizeLink('https://www.linkedin.com/jobs/search/?currentJobId=123&keywords=dev')).toBe('https://www.linkedin.com/jobs/view/123/');
expect(canonicalizeLink('https://www.linkedin.com/jobs/view/123/?trk=abc&refId=x')).toBe('https://www.linkedin.com/jobs/view/123/');
expect(canonicalizeLink('https://pt.indeed.com/viewjob?jk=ab12&from=serp&tk=zz')).toBe('https://pt.indeed.com/viewjob?jk=ab12');
expect(canonicalizeLink('https://jobs.lever.co/acme/uuid?utm_source=x&lever-source=y#apply')).toBe('https://jobs.lever.co/acme/uuid');
expect(canonicalizeLink('https://boards.greenhouse.io/acme/jobs/1?gh_src=abc&gh_jid=1')).toBe('https://boards.greenhouse.io/acme/jobs/1?gh_jid=1');
expect(detectSource('https://www.linkedin.com/jobs/view/1/')).toBe('LinkedIn');
expect(detectSource('https://uk.indeed.com/viewjob?jk=1')).toBe('Indeed');
expect(detectSource('https://job-boards.greenhouse.io/acme/jobs/1')).toBe('Greenhouse');
expect(detectSource('https://jobs.lever.co/acme/1')).toBe('Lever');
expect(detectSource('https://acme.wd5.myworkdayjobs.com/en-US/careers/job/1')).toBe('Workday');
expect(detectSource('https://www.careers.acme.com/x')).toBe('careers.acme.com');
```

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement `link.ts`.** Tracking parameters to drop: anything matching `/^utm_/`, `/^trk/`, plus `refId`, `trackingId`, `gh_src`, `lever-source`, `source`, `ref` and `from`. Always drop the hash.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(extension): add link canonicalisation and source detection`.

### Task 8: Generic extraction (JSON-LD, fallback, merge)

**Files:**
- Create: `apps/extension/src/extract/types.ts`, `jsonld.ts`, `fallback.ts`, `clean.ts`, `index.ts`
- Test: `apps/extension/test/jsonld.test.ts`, `apps/extension/test/extract.test.ts`

**Interfaces:**
- Produces:
  - `type Extracted = Partial<Pick<Application,'company'|'role'|'location'|'salary_range'>>`
  - `interface SiteExtractor { matches(url: URL): boolean; extract(doc: Document, url: URL): Extracted }`
  - `clean(s: string | null | undefined): string` (collapses whitespace, trims)
  - `fromJsonLd(doc: Document): Extracted`, `fromFallback(doc: Document): Extracted` (`role` = title up to the first `' | '` or `' - '`)
  - `extractJob(doc: Document, url: string, sites?: SiteExtractor[]): Extracted`: merges site, then JSON-LD, then fallback; the first non-empty value per field wins. Never throws: each source is wrapped in try/catch.
  - The `index.ts` entry, when bundled as IIFE, sets `globalThis.__jatExtract = () => extractJob(document, location.href, SITES)`.

- [ ] **Step 1: Write the failing tests:**
  - A single `JobPosting` with `hiringOrganization {name:'Acme'}`, `jobLocation.address {addressLocality:'Lisbon', addressCountry:'PT'}` and `baseSalary {currency:'EUR', value:{minValue:40000, maxValue:55000, unitText:'YEAR'}}` → `{role, company:'Acme', location:'Lisbon, PT', salary_range:'EUR 40,000–55,000 / year'}`.
  - A JobPosting inside `@graph`, and inside a top-level array → found.
  - `hiringOrganization: 'Acme'` (a string) → company `'Acme'`.
  - `jobLocationType: 'TELECOMMUTE'` with no `jobLocation` → `'Remote'`.
  - A single salary `value: 50000` → `'EUR 50,000 / year'`.
  - One `<script type="application/ld+json">` containing broken JSON, next to a valid one → the valid one is used.
  - A title of `'  Senior   Engineer \n'` → `'Senior Engineer'`.
  - `extractJob` on a document with only `<title>Backend Dev | Acme Careers</title>` → `{role:'Backend Dev'}`.
  - A site extractor that throws → the JSON-LD result is still returned.
  - Site `company: 'X'` plus JSON-LD `company: 'Y'` → `'X'`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(extension): add json-ld and fallback job extraction`.

### Task 9: Site extractors

**Files:**
- Create: `apps/extension/src/extract/sites/{linkedin,indeed,greenhouse,lever,workday}.ts`, `apps/extension/src/extract/sites/index.ts` (exports `SITES: SiteExtractor[]`)
- Test: `apps/extension/test/sites.test.ts`, `apps/extension/test/fixtures/{linkedin,indeed,greenhouse,lever,workday}.html`

**Interfaces:**
- Consumes: `SiteExtractor`, `Extracted`, `clean` (Task 8).
- Produces: `SITES`.

The fixtures are small, hand-written HTML mirroring each site's real markup. Use your knowledge of current markup. Suggested starting selectors:
- **LinkedIn:** `.job-details-jobs-unified-top-card__job-title`, `.job-details-jobs-unified-top-card__company-name`, the first segment of `.job-details-jobs-unified-top-card__primary-description-container`, salary from the preferences pills.
- **Indeed:** `[data-testid="jobsearch-JobInfoHeader-title"]`, `[data-testid="inlineHeader-companyName"]`, `[data-testid="inlineHeader-companyLocation"]`, `#salaryInfoAndJobType`.
- **Greenhouse:** `.app-title`/`h1`, `.company-name` (strip a leading "at "), `.location`.
- **Lever:** `.posting-headline h2`, `.posting-categories .location`; company from the title text before `' - '`.
- **Workday:** `[data-automation-id="jobPostingHeader"]`, `[data-automation-id="locations"] dd`; company from the subdomain before `.wd<n>.`, first letter capitalised.

Each extractor's `matches` uses the same host rules as `detectSource`.

- [ ] **Step 1: Write the failing tests.** For each fixture, `extractJob(doc, url, SITES)` returns the fixture's expected `company`, `role` and `location` (plus `salary_range` for Indeed and LinkedIn). An unrelated host → no site matches.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement the five extractors.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(extension): add linkedin, indeed, greenhouse, lever and workday extractors`.

### Task 10: Popup, manifest and build

**Files:**
- Create: `apps/extension/public/manifest.json` (MV3, name "Job Application Tracker", `action.default_popup: "popup.html"`, permissions and hosts exactly as in Global Constraints, icons 16/48/128 in `public/icons/`), `apps/extension/popup.html`, `apps/extension/vite.config.ts`
- Create: `apps/extension/src/popup/main.tsx`, `App.tsx`, `draft.ts`, `storage.ts`, `config.ts` (`WEBSITE_URL`)
- Test: `apps/extension/test/draft.test.ts`, `apps/extension/test/App.test.tsx`

**Interfaces:**
- Consumes: `extractJob` via the injected `extract.js`; `canonicalizeLink`, `detectSource`; `createClient`, `isWebAppUrl`, `TrackerError` and `TRACKER_ERROR_MESSAGES`; `todayISO`.
- Produces:
  - `type Draft = NewApplication`
  - `buildDraft(extracted: Extracted, tabUrl: string, today: string): Draft` (status `'Applied'`, `date_applied` today, link canonicalised, source detected)
  - `toggleSaved(draft: Draft, today: string): Draft` (Applied → Saved clears `date_applied`; Saved → Applied sets it to today)
  - `findDuplicate(rows: Application[], link: string): Application | undefined` (compares canonicalised links)
  - `getWebAppUrl(): Promise<string|null>`, `setWebAppUrl(url: string): Promise<void>` (key `webAppUrl` in `chrome.storage.local`)

**Popup states:** `setup` → `loading` → `preview` → `saving` → `saved`, plus `duplicate` and `error`. On open:
1. `chrome.tabs.query({active:true, currentWindow:true})`.
2. `chrome.scripting.executeScript({target:{tabId}, files:['extract.js']})`, then `executeScript({target:{tabId}, func: () => (globalThis as any).__jatExtract()})`.
3. Fetch `list()` in parallel for the duplicate check. A failed injection (for example on `chrome://` pages) still shows an empty preview with the tab URL.
4. Save calls `add(draft)`. On a `duplicate` error it shows "Already in your tracker (applied <date_applied or 'saved'>)" with **Save anyway** (`force:true`) and **Cancel**.
5. On a network or server error, keep the form and show **Retry**.
6. The `saved` state shows a link to `WEBSITE_URL`.

The setup panel validates with `isWebAppUrl`, then **Test connection** (`list()`) before saving.

- [ ] **Step 1: Write the failing tests.**
  - `buildDraft` produces the defaults above.
  - `toggleSaved` round-trips: Applied → Saved → Applied, with `date_applied` restored to today.
  - `findDuplicate` matches `?trk=` variants.
  - `App.test.tsx`, with a mocked `chrome` global and client:
    - no stored URL → setup panel;
    - pasting a spreadsheet URL shows the `not_tracker` message without calling fetch;
    - a stored URL plus extracted data → the preview fields are filled;
    - clicking Save with a duplicate response → the "Already in your tracker" text and a "Save anyway" button.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement the popup and the build.** Use `"build": "vite build && esbuild src/extract/index.ts --bundle --format=iife --outfile=dist/extract.js"`. Vite builds `popup.html` into `dist/` and copies `public/`. Layout, states and motion follow `docs/design-system.md` §4 (popup sketch) and §6 (Applied/Saved toggle, saved check-draw); width `var(--popup-width)`; follow the browser's colour scheme (`prefers-color-scheme` → `dark` class).
- [ ] **Step 4: Run** the tests and `pnpm --filter @jat/extension build`. Expected: PASS, and `dist/` contains `manifest.json`, `popup.html` and `extract.js`.
- [ ] **Step 5: Manual check (ask the user).** Load `apps/extension/dist` unpacked in Chrome and open a LinkedIn or Greenhouse job. The preview should be filled and Save should add a row to the test sheet from Task 6.
- [ ] **Step 6: Commit** `feat(extension): add popup with preview, duplicate check and setup`. Then finish the branch.

## Branch `feat/web`

### Task 11: Web scaffold, settings and Connect screen

**Files:**
- Create: `apps/web/package.json` (`@jat/web`; react, react-dom, react-router, recharts, `@jat/shared`, `@jat/design-system`, lucide-react, @fontsource-variable/geist, @fontsource-variable/geist-mono; dev: tailwindcss, @tailwindcss/vite), `vite.config.ts` (`base: process.env.BASE_PATH ?? '/'`), `index.html`, `tsconfig.json`, `vitest.config.ts` (jsdom)
- Create: `apps/web/src/main.tsx`, `src/App.tsx` (hash router: `/` dashboard, `/applications`, `/settings`; shows `Connect` when no URL is stored), `src/settings.ts`, `src/theme.ts` (Light/Dark/System, key `jat.theme`), `src/pages/Connect.tsx`, `src/pages/Settings.tsx`, `src/components/ui/` (Button, Input, Select, Card, StatusBadge, Menu, Toast, Banner, EmptyState, Skeleton — specs in `docs/design-system.md` §5; later tasks reuse them), `src/styles.css`. `index.html` has the inline no-flash theme script from §5.
- Test: `apps/web/test/settings.test.ts`, `apps/web/test/Connect.test.tsx`

**Interfaces:**
- Produces:
  - `interface Settings { webAppUrl: string | null; ghostedAfterDays: number }`
  - `loadSettings(): Settings` (key `jat.settings`; defaults `{webAppUrl: null, ghostedAfterDays: 21}`; corrupt JSON → defaults)
  - `saveSettings(s: Settings): void`
  - `useSettings(): [Settings, (s: Settings) => void]`

- [ ] **Step 1: Write the failing tests.**
  - `loadSettings` returns the defaults on empty storage and on `'{broken'`, and round-trips with `saveSettings`.
  - Connect: entering a `docs.google.com/spreadsheets` URL shows `TRACKER_ERROR_MESSAGES.not_tracker` (Review Focus 3).
  - Connect: a valid URL plus a mocked successful `list()` saves the settings.
  - Settings: **Disconnect** clears `webAppUrl`.
  - Settings: changing "ghosted after" to `30` persists it. Values below `1` are rejected.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The Connect screen links to the README setup section on GitHub. Build the app shell (top bar, sliding nav underline, theme toggle) and the shared `ui/` components to the design system, with their motion from §6.
- [ ] **Step 4: Run** the tests and `pnpm --filter @jat/web build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add app shell, settings and connect screen`.

### Task 12: Data hook with optimistic edits

**Files:**
- Create: `apps/web/src/data/useApplications.ts`, `apps/web/src/data/ClientContext.tsx`
- Test: `apps/web/test/useApplications.test.tsx`

**Interfaces:**
- Consumes: `TrackerClient`, `planEdit`, `applyLocally`, `EditAction`, `todayISO`.
- Produces:
  - `ClientProvider` / `useClient(): TrackerClient` (the client is built from the settings URL)
  - `useApplications(): { rows: Application[]; loading: boolean; error: TrackerError | null; refresh(): Promise<void>; edit(id: string, action: EditAction): Promise<void> }`
  - `edit` applies `applyLocally(row, planEdit(...))` at once, calls `update`, replaces the row with the server row on success, and on failure restores the previous row and sets `error`.

- [ ] **Step 1: Write the failing tests** with a fake client:
  - loads rows on mount;
  - `edit(id, {kind:'setStatus', status:'Interviewing'})` shows the new status before `update` resolves;
  - when `update` rejects, the row is restored and `error.code` is set;
  - a `schema_mismatch` on load is exposed as `error`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add applications data hook with optimistic edits`.

### Task 13: Dashboard

**Files:**
- Create: `apps/web/src/pages/Dashboard.tsx`, `src/components/{NeedsAttention,StatTiles,WeeklyChart,PipelineChart,SourceChart,RowActions,ErrorBanner}.tsx`
- Test: `apps/web/test/Dashboard.test.tsx`

**Interfaces:**
- Consumes: `useApplications`, `useSettings`, `computeStats`, `followUpsDue`, `awaitingReply`, `savedToApply`, `daysWaiting`.
- Produces:
  - `RowActions` (props `{row: Application; onEdit(action: EditAction): void}`): **Reply received**, a status select, a follow-up date input, **Mark as applied** (only for `Saved`), and inline editing of interview stage and notes. Task 14 reuses it.
  - `ErrorBanner` (props `{error: TrackerError | null}`): `schema_mismatch` shows its message with a link to the README update steps.

**Layout follows the spec's dashboard section, top to bottom:**
1. Needs attention: follow-ups due, then awaiting reply with "N days", then saved to apply.
2. Five stat tiles: total, response rate as a %, median days to reply, ghosted, active interviews. A `null` value displays as `—`.
3. The weekly bar chart, the pipeline funnel with Rejected and Withdrawn alongside it, and response rate by source.

There's a Refresh button in the header. Visuals follow `docs/design-system.md` (§4 dashboard sketch, §5 components, chart colours in §3) and motion follows its §6 catalogue: first-load stagger and stat count-up (not on Refresh), row-leave animation on Reply received / Mark as applied, rollback flash, Recharts animation only on first mount.

- [ ] **Step 1: Write the failing tests** with a mocked hook returning the Task 2 fixture rows:
  - the tiles show `6`, `50%`, `7 days`, `1` and `1`;
  - the awaiting list shows the A row before the B row;
  - the saved section shows the F row with a "Mark as applied" button, and clicking it calls `edit('F', {kind:'markApplied'})`;
  - with zero rows → the tiles show `—` and an empty-state message (Review Focus 4);
  - a `schema_mismatch` error → the banner text.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS. Run `pnpm --filter @jat/web dev` and check against a test sheet in the browser (ask the user for the URL), or against a temporary mocked client if none is available.
- [ ] **Step 5: Commit** `feat(web): add dashboard with stats and needs-attention lists`.

### Task 14: Applications list

**Files:**
- Create: `apps/web/src/pages/Applications.tsx`, `src/data/filterRows.ts`
- Test: `apps/web/test/filterRows.test.ts`, `apps/web/test/Applications.test.tsx`

**Interfaces:**
- Produces: `filterRows(rows: Application[], q: { search: string; status: Status | 'all'; source: string | 'all'; sort: 'date_desc'|'date_asc'|'company' }): Application[]`

- [ ] **Step 1: Write the failing tests.**
  - The search `'acm'` matches company `'Acme'` and role `'ACME tools'`, case-insensitively.
  - The status filter works.
  - `date_desc` puts rows with an empty `date_applied` (Saved) last.
  - The table renders the company as a link to `row.link` with `target="_blank"` and `rel="noopener noreferrer"`.
  - The `RowActions` status change calls `edit`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The source filter options come from the distinct sources in the rows. Table, toolbar and mobile stacked-card layout per `docs/design-system.md` §5; filtering, search and sorting are instant (no animation, §6 rule 5).
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add filterable applications list`.

### Task 15: GitHub Pages deploy and README

**Files:**
- Create: `.github/workflows/deploy-web.yml`
- Modify: `README.md` (full rewrite)

**The deploy workflow:**
- Runs on push to `main` and on `workflow_dispatch`.
- Steps: `pnpm install --frozen-lockfile` → `pnpm -r test` → `BASE_PATH=/job-application-tracker/ pnpm --filter @jat/web build` → `actions/upload-pages-artifact` (path `apps/web/dist`) → `actions/deploy-pages`.
- Permissions: `pages: write`, `id-token: write`.

**The README sections:**
1. What it is, with a screenshot placeholder.
2. **Setup in about 10 minutes:**
   1. Make a copy of the template sheet (a `TEMPLATE_SHEET_URL` placeholder, plus a TODO for the maintainer).
   2. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone. Approve access, including the "Google hasn't verified this app" warning: click Advanced → Go to….
   3. Copy the web app URL.
   4. Open the website and paste it.
   5. Install the extension: download or clone, `pnpm i && pnpm --filter @jat/extension build`, open `chrome://extensions` → Developer mode → Load unpacked → `apps/extension/dist`, then paste the same URL.
3. **The fallback without the template:** a blank sheet → Extensions → Apps Script → paste `apps/apps-script/dist/Code.gs` → run `setupOrRepair`.
4. **Moving your existing sheet:** paste your rows under the matching headers, then run **Job Tracker → Set up / repair**.
5. **Updating the script** when the website says it's out of date.
6. **Security:** "Anyone with this address can read and write your tracker; don't share it."
7. **Supported job sites.**
8. **Development:** workspace commands, and the commit convention (git-cz, feature branches).

- [ ] **Step 1: Write the workflow.** Validate the YAML with `pnpm dlx @action-validator/cli .github/workflows/deploy-web.yml`, or by careful review if that tool isn't available.
- [ ] **Step 2: Rewrite the README.**
- [ ] **Step 3: Run** `pnpm -r test && pnpm -r build`. Expected: everything passes and builds.
- [ ] **Step 4: Commit** `ci(web): deploy website to github pages`, then `docs(readme): add setup and usage guide`. Then finish the branch.
- [ ] **Step 5: Tell the user about the manual steps left for them:**
  - enable GitHub Pages (Settings → Pages → Source: GitHub Actions);
  - create the public template sheet from `dist/Code.gs` and put its copy link into the README.
