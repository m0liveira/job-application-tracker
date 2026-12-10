# Job application tracker

Track your job applications in a Google Sheet you own. A browser extension saves a posting in one click, and a website shows your dashboard and applications list. There is no backend, no account and no analytics. Your data lives in your sheet, and the only server the website and extension talk to is your own Apps Script address.

<!-- screenshot: docs/screenshot.png -->

Website: <https://m0liveira.github.io/job-application-tracker/>

## Setup

About 10 minutes, no coding needed.

1. **Copy the template sheet.** Open the [template sheet](TEMPLATE_SHEET_URL) and click **Make a copy**.
   <!-- TODO(maintainer): replace TEMPLATE_SHEET_URL with the public "Make a copy" link (https://docs.google.com/spreadsheets/d/<ID>/copy). See "Maintainer: create the public template sheet" in apps/apps-script/README.md. -->
2. **Deploy it as a web app.** In your copy, open Extensions → Apps Script. Click Deploy → New deployment → gear icon → Web app, then set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click Deploy and approve access. Google will warn "Google hasn't verified this app". That is expected, because the script is your own copy. Click **Advanced → Go to (project name) (unsafe)**, then Allow.
3. **Copy the web app URL.** It ends in `/exec`.
4. **Open the [website](https://m0liveira.github.io/job-application-tracker/)** and paste the URL when it asks.
5. **Install the extension.** It is not on the Chrome Web Store yet, so you build it once:
   1. Download or clone this repo.
   2. Install [Node 22](https://nodejs.org/) and pnpm (`npm i -g pnpm`, or `corepack enable`).
   3. Run `pnpm i`, then `pnpm --filter @jat/extension build`.
   4. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `apps/extension/dist`.
   5. Open the extension and paste the same web app URL.

You're done. Open a job posting and click the extension to save it.

### If you can't use the template

Use a blank sheet instead.

1. Build the script: `pnpm i && pnpm --filter @jat/apps-script build`. This creates `apps/apps-script/dist/Code.gs`.
2. In a blank Google Sheet, open Extensions → Apps Script and paste the contents of `Code.gs` over the existing code. Save.
3. Pick `setupOrRepair` in the function dropdown and click Run.
4. Continue from step 2 of Setup above.

More detail is in [apps/apps-script/README.md](apps/apps-script/README.md).

### Moving your existing sheet

Paste your existing rows under the matching headers on the `Applications` tab, then choose **Job Tracker → Set up / repair** from the sheet menu. Columns can be in any order, and extra columns are left alone.

## Updating the script

When the website says your script is out of date:

1. Get the new `Code.gs` (pull the repo and run `pnpm --filter @jat/apps-script build`) and paste it over the old one in the Apps Script editor. Save.
2. Click Deploy → Manage deployments → pencil icon → Version: **New version** → Deploy.

Edit the existing deployment rather than creating a new one, so your URL stays the same.

## Security

Anyone with this address can read and write your tracker; don't share it. If it leaks, create a new deployment (which gives a new URL) and delete the old one under Manage deployments.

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

The website's Pages build uses `BASE_PATH=/job-application-tracker/`. Pushes to `main` deploy it through `.github/workflows/deploy-web.yml`.

UI follows the [design system](docs/design-system.md).

Work on feature branches and write commits in the [conventional commits](https://www.conventionalcommits.org/) style, for example `feat(web): add filter`. `git-cz` (commitizen) helps.

## License

See [LICENSE](LICENSE).
