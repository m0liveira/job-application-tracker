# Job Application Tracker — Design

Date: 2026-12-10
Status: Draft, awaiting approval

## Intent and why

Tracking job applications in a Google Sheet has two pains:

1. **Typing every application in by hand is tiring.** A browser extension removes it: on a job posting, click the icon, review a pre-filled preview, click Save, and the row lands in the sheet.
2. **The sheet is visually poor.** A website reads the same sheet and shows it well: what's waiting on a reply, follow-ups that are due, and statistics that tell you something.

The Google Sheet stays the single source of truth. The website and the extension are views and inputs over it. Nobody's data is stored anywhere else.

It's open source and for anyone who finds the GitHub mono-repo. There is **one** hosted website on GitHub Pages, run by the maintainer. Users don't fork it or host their own copy. Each user connects their own sheet once, and the connection is remembered in their browser.

## Goals

- An extension that fills a preview from the job page the user is on, when they click it. Saving happens only on an explicit Save.
- A website showing a dashboard (statistics plus things to act on) and a list of all applications. It allows small edits.
- Each user's data stays in their own Google Sheet. There's no backend server and no shared database.
- Setup from finding the repo to the first saved application takes about 10 minutes or less, following the README.

## Non-goals (v1)

- Browsers outside the Chrome family. Chrome, Edge and Brave are in scope; Firefox and Safari are not.
- Publishing on the Chrome Web Store. Users load the extension unpacked from the repo.
- Adding, deleting or fully editing applications from the website. Use the extension or the sheet for that.
- Multiple sheets per user, sharing a tracker between people, notifications or email reminders.
- Automatically detecting that an application was submitted.

## Anti-goals (failure even if it technically works)

- Setup so long or confusing that people give up, well beyond about 10 minutes.
- The extension asking for permission to "read and change all your data on all websites".
- Any user data sent anywhere other than the user's own sheet: no analytics, no third-party servers.
- The extension writing wrong data silently. The user always sees and can correct the preview before saving.

## Approaches considered

The key decision is how each user's website and extension get permission to read and write their own private sheet.

| Approach | Trade-offs |
|---|---|
| **A. Apps Script inside each user's sheet (chosen)** | The user copies a template sheet that contains a small script, deploys it as a web app, and pastes the resulting web app address into the website and the extension once. No Google Cloud project for anyone, no Google review, free, and the connection never expires. It matches the "paste a link once" mental model. Costs: about 5 minutes of one-time setup, including Google's "this app isn't verified" warning, and script updates must be redeployed by each user. |
| B. "Sign in with Google" with an app the maintainer registers | The smoothest onboarding. But the maintainer has to own and maintain a Google Cloud project and consent screen, access tokens expire hourly ("Reconnect" clicks), and sharing access between the website and the extension is unproven and fiddly. |
| C. Sheet shared as "anyone with the link can view" | Rejected. It's read-only, so the extension can't save, and anyone holding the link can read the data. |

The user picked **A**.

## Decided by the user

- The website tracks applications stored in the user's Google Sheet. The extension saves job data into that sheet.
- One website hosted on GitHub Pages. Each user's connection is stored in their own browser's local storage.
- The extension fills an **editable preview with a Save button** whenever the user clicks it on a job page, whether or not they've applied yet.
- The website allows **small edits**.
- Statistics include **response rate, time to reply and applications per week**, plus others the builder sees fit (proposed below and accepted).
- The main daily use is checking **pending replies**.
- Approach A.
- Git: a feature-branch workflow, commit messages in **git-cz / conventional commit** format, and **no `Co-Authored-By` trailer**.

## Data model: the sheet

A single tab named `Applications`. Row 1 holds the headers in this order:

| Column | Type | Filled by | Notes |
|---|---|---|---|
| `id` | string (UUID) | script | Stable row identity used by edits. Never shown to the user. |
| `company` | text | extension / user | |
| `role` | text | extension / user | |
| `link` | URL | extension | Canonical posting URL, used to detect duplicates. |
| `source` | text | extension | Derived from the hostname: LinkedIn, Indeed, Greenhouse, Lever, Workday, or the bare domain. |
| `location` | text | extension / user | |
| `salary_range` | text | extension / user | Free text, as shown on the page. |
| `date_applied` | date (YYYY-MM-DD) | extension (today) | Editable in the preview. |
| `status` | enum | extension (`Applied`) / website | See below. |
| `interview_stage` | text | user / website | Free text detail such as "Technical round 2". |
| `follow_up_date` | date | user / website | |
| `reply_date` | date | website / user | Date of the first reply of any kind, including a rejection. |
| `notes` | text | extension / user / website | |
| `furthest_status` | enum | script | Furthest point reached in Applied → Screening → Interviewing → Offer → Accepted. The script keeps it up to date on `add` and `update`, and an `onEdit` trigger does the same when the user changes `status` directly in the sheet. It never moves backwards. Used by the pipeline funnel, so an application rejected after interviews still counts as having reached Interviewing. *(Builder's call, added after the builder check.)* |

`status` is one of: `Saved`, `Applied`, `Screening`, `Interviewing`, `Offer`, `Accepted`, `Rejected`, `Withdrawn`. Terminal statuses are `Accepted`, `Rejected` and `Withdrawn`.

**Saved** means a job saved to apply to later. A `Saved` row has an empty `date_applied` and `furthest_status` of `Saved`, and it is **left out of every statistic**. New rows from the extension still default to `Applied`, because that's the common case and keeps saving quick. The user picks `Saved` in the preview when they're bookmarking a job instead. *(The user decided this.)*

The user's previous columns (company, role, link, date applied, status, salary range, location, follow-up date, interview stage) all map directly. `source`, `reply_date`, `notes` and `id` are new. The README explains how to paste existing rows into the template; the script fills in missing `id`s.

The column definitions, status list and date format live **once**, in a shared package used by the website, the extension and (copied at build time, or kept in sync by a test) the Apps Script.

## Component 1: Apps Script bridge

Plain Apps Script (`Code.gs`) bound to the template sheet and deployed as a web app with "Execute as: me" and "Who has access: Anyone".

- `GET ?action=list` → `{ schemaVersion, rows: [...] }`
- `POST` with a `text/plain` body containing JSON, which avoids a CORS preflight that Apps Script can't answer:
  - `{ action: "add", row }` → appends the row, generates `id`, returns the row. Rejects a `link` that already exists unless `force: true`.
  - `{ action: "update", id, changes }` → updates only the allowed fields (`status`, `interview_stage`, `follow_up_date`, `reply_date`, `notes`, and `date_applied`). Returns the row.
- All responses are JSON `{ ok, data | error }`.
- `schemaVersion` is an integer. The website and the extension declare the version they need. On a mismatch they show "Your sheet's script is out of date" with a link to the README update steps.
- A sheet menu (**Job Tracker → Set up / repair**) creates the tab and headers if they're missing and fills in missing `id`s.
- Writes use `LockService`, so simultaneous saves from the extension and the website don't collide.

**Security:** the web app address is long and unguessable, and it works as the user's secret. It's stored only in the user's browser (`localStorage`) and extension storage (`chrome.storage.local`). The README says plainly: "anyone with this address can read and write your tracker; don't share it."

**Distribution:** the maintainer creates one public template Google Sheet from the repo's `Code.gs` (a manual step), and the README links to its "Make a copy" URL. Fallback documented in the README: create a blank sheet, open Extensions → Apps Script, paste `Code.gs`, and run Set up.

## Component 2: Browser extension (Manifest V3)

**Flow:** the user is on a job page → clicks the icon → the popup opens, injects an extractor into the active tab, and shows the preview → the user edits → **Save** → POST `add` → a success state with a link to the website.

- **Permissions:** `activeTab` + `scripting` (inject on click only, with no broad site access), `storage`, and host permissions limited to `https://script.google.com/*` and `https://script.googleusercontent.com/*` (Apps Script redirects there).
- **Preview fields:** company, role, link, source, location, salary range, date applied (today), status (default `Applied`; a one-click toggle to `Saved`, which clears date applied), notes. All are editable.
- **Extraction order:**
  1. A site-specific extractor for LinkedIn, Indeed, Greenhouse, Lever and Workday, matched by hostname.
  2. Generic: schema.org `JobPosting` JSON-LD on the page.
  3. Last resort: page title for the role, hostname for the source, and the URL for the link. The rest is left blank.

  The fields are merged in that order: earlier sources win, and gaps are filled by later ones.
- **Link canonicalisation:** strip tracking query parameters (`utm_*`, `trk`, `refId` and similar) so duplicate detection works.
- **Duplicates:** before saving, the popup checks the sheet's list of links. If the link already exists, it shows "Already in your tracker (applied <date>)" with **Save anyway** and **Cancel**.
- **First run:** if no connection is stored, the popup shows a short setup panel: paste the web app address, then Test connection, then Save.
- **Failure:** if extraction throws or finds nothing, the preview still opens with what's known, and the user fills in the rest. Network or script errors keep the form contents and show a retry.

## Component 3: Website (GitHub Pages)

React + Vite + TypeScript, a static build deployed to GitHub Pages by a GitHub Actions workflow on push to `main`.

**Connect screen** (shown when nothing is stored): a short explanation, a link to the README setup, a field for the web app address, and Test and Save. A Settings page allows changing or disconnecting the connection and setting the "ghosted after N days" threshold (default 21). Settings are stored in `localStorage`.

**Dashboard**, top to bottom:

1. **Needs attention:** follow-ups due (`follow_up_date` ≤ today and status not terminal), then **awaiting reply** (status `Applied`, no `reply_date`, sorted oldest first, showing days waiting), then **saved to apply** (status `Saved`, newest first, each with a **Mark as applied** action).
2. **Stat tiles:** total applications, response rate, median time to first reply, ghosted count, active interviews (`Screening` + `Interviewing`).
3. **Charts:** applications per week (bars, last 12 weeks), pipeline funnel (count of applications that reached each status, with `Rejected` and `Withdrawn` shown alongside), and response rate by source.

**Applications list:** a table of all rows with search (company or role), filters (status, source) and sorting (date applied by default, newest first). Rows link to the posting.

**Small edits**, from the dashboard and the list, are each a single action:
- **Reply received:** sets `reply_date` to today. The user then optionally picks a new status.
- **Mark as applied** (`Saved` rows only): sets status to `Applied` and `date_applied` to today.
- **Change status:** if the new status isn't `Saved`, `Applied` or `Withdrawn` and `reply_date` is empty, `reply_date` is set to today.
- **Set or clear the follow-up date.**
- **Edit interview stage and notes.**

Edits update the screen right away and roll back with an error message if the script call fails.

**Data loading:** fetch `list` on load and on manual refresh. There's no polling.

### Statistic definitions

Every statistic below excludes rows whose status is `Saved`.

- **Responded:** `reply_date` is set, or `furthest_status` is past `Applied`, or status is `Rejected`. Edits made directly in the sheet may change the status without setting a reply date; those rows still count as responded. A `Withdrawn` row with no reply date and nothing past `Applied` doesn't count as a response. *(Builder's call.)*
- **Response rate:** responded ÷ total.
- **Time to first reply:** the median of (`reply_date` − `date_applied`) in days, over rows that have both.
- **Ghosted:** status `Applied`, no `reply_date`, and `date_applied` more than N days ago.
- **Applications per week:** count by ISO week of `date_applied`.
- **Pipeline:** for each stage in Applied → Screening → Interviewing → Offer → Accepted, the count of rows whose `furthest_status` reached that stage or beyond. This is a real conversion funnel. Rejected and Withdrawn totals are shown alongside it.
- **Response rate by source:** the response rate grouped by `source`. Only sources with 3 or more applications are shown.

All statistics are pure functions in the shared package and are unit-tested.

## Repository layout

A pnpm-workspace TypeScript mono-repo:

```
apps/web           React + Vite site
apps/extension     MV3 extension (built with Vite; output loaded unpacked)
apps/apps-script   Code.gs + setup notes
packages/shared    column schema, types, statuses, statistics, date helpers
docs/              specs, plans
```

## Constraints

- No backend server. Everything runs in the browser, the extension or the user's Apps Script.
- Apps Script web apps: POST bodies must be `text/plain` to avoid a CORS preflight. Responses arrive after a redirect to `script.googleusercontent.com`. Latency is about 1–2 seconds per call, so the interface shows loading states.
- The extension must not request broad host permissions.
- Git: one feature branch per piece of work, git-cz conventional commit messages (`feat(extension): …`, `docs(readme): …`), and no `Co-Authored-By` line.

## Left to the builder

- ~~The visual design~~ Now defined by `docs/design-system.md` and `packages/design-system` (added at the user's request). Implementers use the `ui-ux-pro-max:design` and `emil-design-eng` skills, following that system.
- The chart and UI component libraries.
- The internal structure of each site-specific extractor, plus HTML fixtures and tests for them.
- The README's structure and screenshots, as long as the setup path stays within the 10-minute goal.
- Test tooling. Vitest for the shared package and extractors is expected; anything else is optional.
