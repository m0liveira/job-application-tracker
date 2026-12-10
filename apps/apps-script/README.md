# Job Tracker: Apps Script backend

A single Google Apps Script file (`Code.gs`) that turns a Google Sheet into the tracker's backend. It exposes the sheet as a small JSON web app that the browser extension and the website talk to. The data stays in your own Google account.

The sheet's own time zone (File → Settings → Time zone) is what the script uses for dates. The date columns are real dates shown as `YYYY-MM-DD`; a date you type in your own format (for example `10/12/2026`, read in the sheet's locale under File → Settings) becomes a date too. A date cell Sheets couldn't read as a date counts as blank in the dashboard.

The script never rewrites columns it doesn't change, so you can add your own columns, formulas and `HYPERLINK`s next to the tracker's. Text starting with `=`, `+`, `-` or `@` is stored with a leading apostrophe so it never runs as a formula. Rows you type or paste in the sheet get their own `id` the next time the tracker loads (or right away, when the edit allows it).

## Build

```sh
pnpm --filter @jat/apps-script build
```

This writes `dist/Code.gs` and `dist/appsscript.json`. `dist/` is not committed. `Code.gs` is generated; don't edit it, edit `src/` and rebuild.

Every GitHub Release (pushed `v*` tag) also has the built `Code.gs` attached, so users can download it instead of building.

## Set up by pasting the script

1. Create a blank Google Sheet.
2. Open Extensions → Apps Script.
3. Replace the contents of `Code.gs` with the contents of `dist/Code.gs`, then save.
4. In the function dropdown pick `setupOrRepair` and click Run. Authorize when asked. This creates the `Applications` tab and its headers, and shows "Job Tracker is ready".
5. Click Deploy → New deployment → gear icon → Web app.
   - Execute as: Me
   - Who has access: Anyone
6. Click Deploy and authorize. If you see "Google hasn't verified this app", click Advanced → Go to (project name) (unsafe) → Allow. The script is your own copy, so this is expected.
7. Copy the Web app URL. It ends in `/exec`. Paste it into the extension or website setup.

**Anyone with this address can read and write your tracker; don't share it.**

## Maintainer: create the public template sheet

1. Do the setup above in a fresh sheet, including `setupOrRepair`, so the `Applications` tab and script are in place.
2. Share the sheet: Share → General access → Anyone with the link → Viewer.
3. Build the "Make a copy" link from the sheet ID (the part of the sheet URL between `/d/` and `/edit`):

   `https://docs.google.com/spreadsheets/d/<ID>/copy`

Users who open that link get their own copy of the sheet with the script attached. They still need to run `setupOrRepair` and deploy it as a web app (steps 4 to 7 above).

## Updating

1. Download the new `Code.gs` from the latest GitHub Release (or rebuild `dist/Code.gs`) and paste it over the old one in the Apps Script editor, then save.
2. Deploy → Manage deployments → pencil icon on your deployment → Version: New version → Deploy.
3. Reload the sheet and choose Job Tracker → Set up / repair (or run `setupOrRepair`). This adds any new columns and applies the current date format. A sheet set up by an older version keeps its date columns as plain text until you do.

Editing the existing deployment keeps the same URL. Creating a new deployment gives a new URL.

## Verifying a deployment

Replace `<url>` with the Web app URL (ending in `/exec`). `-L` is needed because Google redirects.

```sh
curl -L "<url>?action=list"
```

Expected on a fresh sheet: `{"ok":true,"data":{"schemaVersion":1,"rows":[]}}`

```sh
curl -L -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"action":"add","row":{"company":"Acme","role":"Engineer","link":"https://example.com/job/1","status":"Applied","date_applied":"2026-01-15"}}' \
  "<url>"
```

Expected: `{"ok":true,"data":{...}}` with a generated `id`, and a new row in the `Applications` tab. Running `?action=list` again returns that row. Sending the same `link` again returns an `ok:false` `duplicate` error.

Also check by hand: change a row's `status` cell in the sheet and confirm `furthest_status` updates.
