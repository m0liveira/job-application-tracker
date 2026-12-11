# Job application tracker

Track your job applications in a Google Sheet you own. A browser extension saves a posting in one click, and a website shows your dashboard and applications list. There is no backend, no account and no analytics. Your data lives in your sheet, and the only server the website and extension talk to is your own Apps Script address.

<!-- screenshot: docs/screenshot.png -->

Website: <https://m0liveira.github.io/job-application-tracker/>. The home page walks you through setup; your dashboard is at [`#/dashboard`](https://m0liveira.github.io/job-application-tracker/#/dashboard).

## What you get

- **Save from the job page.** Click the extension on a posting. Company, role, location and salary are filled in for you to check, and it warns you before saving the same job twice.
- **See what needs you.** Follow-ups that are due, applications waiting on a reply and saved jobs you haven't applied to yet, on one screen.
- **Statistics that mean something.** Response rate, median time to reply, ghosted applications, applications per week, your pipeline and which sources get replies.
- **Every detail in one place.** Click any application to see all of it: dates, interview stage, salary, notes and the posting. Each one has its own link.
- **Small edits without the sheet.** Record a reply, change a status, set a follow-up date or add notes from the website.
- **Ghosted, automatically.** An application still Applied with no reply after the ghosted-after setting (21 days by default, in Settings) is marked Ghosted in your sheet when you open the website, and leaves Awaiting reply. If they write back later, Reply received moves it on as usual.
- **Works with your sheet.** Bring your existing rows, and add your own columns and formulas; the tracker never touches them.
- **No account, no tracking.** No sign-up and no analytics.

## Setup

About 10 minutes. Nothing to install or build: you copy a sheet, click through Google's deploy screen and load the extension from a download.

1. **Copy the template sheet.** Open the [template sheet](TEMPLATE_SHEET_URL) and click **Make a copy**.
   <!-- TODO(maintainer): replace TEMPLATE_SHEET_URL with the public "Make a copy" link (https://docs.google.com/spreadsheets/d/<ID>/copy), and set TEMPLATE_SHEET_URL in apps/web/src/links.ts so the home page links to it too. See "Maintainer: create the public template sheet" in apps/apps-script/README.md. -->
2. **Deploy it as a web app.** In your copy, open Extensions → Apps Script. Click Deploy → New deployment → gear icon → Web app, then set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click Deploy and approve access. Google will warn "Google hasn't verified this app". That is expected, because the script is your own copy. Click **Advanced → Go to (project name) (unsafe)**, then Allow.
3. **Copy the web app URL.** It ends in `/exec`.
4. **Connect the website.** Open the [website](https://m0liveira.github.io/job-application-tracker/), click **Connect your sheet** and paste the URL. It's kept in this browser only.
5. **Install the extension.** It is not on the Chrome Web Store yet, so you load it yourself:
   1. Download `job-tracker-extension.zip` from the [latest release](https://github.com/m0liveira/job-application-tracker/releases/latest) and unzip it into a folder you'll keep.
   2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the unzipped folder.
   3. Open the extension and paste the same web app URL.

You're done. Open a job posting and click the extension to save it.

### If you can't use the template

Use a blank sheet instead.

1. Download `Code.gs` from the [latest release](https://github.com/m0liveira/job-application-tracker/releases/latest).
2. In a blank Google Sheet, open Extensions → Apps Script and paste the contents of `Code.gs` over the existing code. Save.
3. Pick `setupOrRepair` in the function dropdown and click Run.
4. Continue from step 2 of Setup above.

More detail is in [apps/apps-script/README.md](apps/apps-script/README.md).

### Moving your existing sheet

Paste your existing rows under the matching headers on the `Applications` tab, then choose **Job Tracker → Set up / repair** from the sheet menu. Columns can be in any order, and extra columns are left alone.

## Updating the script

When the website says your script is out of date:

1. Download the new `Code.gs` from the [latest release](https://github.com/m0liveira/job-application-tracker/releases/latest) and paste it over the old one in the Apps Script editor. Save.
2. Click Deploy → Manage deployments → pencil icon → Version: **New version** → Deploy.
3. Back in the sheet, reload it and choose **Job Tracker → Set up / repair**. This brings the sheet's columns and date formats up to date.

Edit the existing deployment rather than creating a new one, so your URL stays the same.

## Security

Anyone with this address can read and write your tracker; don't share it. If it leaks, create a new deployment (which gives a new URL) and delete the old one under Manage deployments.

The website keeps the address in this browser's local storage only; it is never sent anywhere but your own script. All GitHub Pages sites on the same `github.io` account share one browser storage origin, so other sites under `m0liveira.github.io` could read it.

## Supported job sites

- LinkedIn
- Indeed
- Greenhouse
- Lever
- Workday
- Any page with schema.org `JobPosting` data
- Everywhere else, the page title is used as a fallback so you can fill in the rest by hand

## Development

Requires Node 22 and pnpm.

```sh
pnpm i                              # install
pnpm -r test                        # run all tests
pnpm typecheck                      # typecheck all packages
pnpm --filter @jat/web dev          # run the website locally
pnpm --filter @jat/web build        # build the website
pnpm --filter @jat/extension build  # build the extension
pnpm --filter @jat/apps-script build # build dist/Code.gs
```

To try the extension from source, build it and load `apps/extension/dist` with **Load unpacked**. To build `Code.gs` yourself, run the apps-script build and use `apps/apps-script/dist/Code.gs`.

Pushing a `v*` tag (for example `git tag v0.2.0 && git push origin v0.2.0`) runs `.github/workflows/release.yml`: it tests, builds, and attaches `job-tracker-extension.zip` and `Code.gs` to a GitHub Release.

This repository uses SHA-256 commit ids, which `actions/checkout` can't fetch. The workflows check out with plain `git` instead (`git init --object-format=sha256`, then fetch the event's ref by name). Keep that step if you add a workflow.

The website's Pages build uses `BASE_PATH=/job-application-tracker/`. Pushes to `main` deploy it through `.github/workflows/deploy-web.yml`.

The website uses hash routes, because GitHub Pages has no fallback for deep links: `#/` is the home page, and `#/dashboard`, `#/applications` and `#/settings` are the app.

UI follows the [design system](docs/design-system.md).

Work on feature branches and write commits in the [conventional commits](https://www.conventionalcommits.org/) style, for example `feat(web): add filter`. `git-cz` (commitizen) helps.

## License

See [LICENSE](LICENSE).
