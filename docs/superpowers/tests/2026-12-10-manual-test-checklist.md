# Manual test checklist

The things automated tests can't cover: a real Google Sheet, a real Apps Script deployment, real job pages in Chrome, and the website in a real browser. Do these before pushing `main` (pushing deploys the public website) and before tagging a release.

How to do each one is in [the test guide](2026-12-10-manual-test-guide.md). The IDs match its sections.

Tick each box when the result matches. If one doesn't, note what you saw next to it.

## A. Apps Script backend

- [ ] **A1 Setup.** `setupOrRepair` creates the `Applications` tab with the 14 headers in order and shows "Job Tracker is ready". A **Job Tracker** menu appears in the sheet.
- [ ] **A2 Deploy.** A web app deployment (Execute as **Me**, access **Anyone**) gives a URL ending in `/exec`.
- [ ] **A3 List.** `curl -L "<url>?action=list"` returns `{"ok":true,"data":{"schemaVersion":1,"rows":[]}}`.
- [ ] **A4 Add.** The curl add returns `ok:true` with a generated `id`, and the row appears in the sheet.
- [ ] **A5 Duplicate.** Sending the same link again returns `ok:false` with code `duplicate`. No second row is added.
- [ ] **A6 Furthest status.** Typing a later status (e.g. `Interviewing`) in a row's `status` cell updates `furthest_status`. Changing it back to `Applied` leaves `furthest_status` at `Interviewing`.
- [ ] **A7 Typed rows get ids.** A row typed by hand (company and role only, no id) gets an `id` on the next list. A row copied with its id gets a new, different id.
- [ ] **A8 Formulas survive.** A formula in an extra column (e.g. `=TODAY()-H2`) and a `=HYPERLINK(...)` cell are still formulas after editing that row from the website.
- [ ] **A9 Formula injection.** Adding a row whose company is `=1+1` stores the text `=1+1` (shown as text, not `2`).
- [ ] **A10 Typed dates.** Typing a date in your locale's format (e.g. `10/12/2026`) in `date_applied` turns into a real date shown as `2026-12-10` (or your locale's reading of it). The website shows it as a date, never "NaN".
- [ ] **A11 Full sheet.** On a sheet with no empty rows below the data (delete them all), adding an application still works and the sheet grows by one row.

## B. Extension

- [ ] **B1 Load.** Load unpacked works with no errors on `chrome://extensions`. The icon shows in the toolbar.
- [ ] **B2 Setup.** The first open asks for the web app URL. A wrong URL shows a clear message; the right one is accepted.
- [ ] **B3 LinkedIn.** On a LinkedIn job page, the preview fills company, role, location (and salary when shown). Source is `LinkedIn`. The link is the clean `https://www.linkedin.com/jobs/view/<id>/` form.
- [ ] **B4 Other sites.** Same check on at least one of Greenhouse, Lever, Indeed or Workday.
- [ ] **B5 Fallback.** On a page that isn't a known job site, the role falls back to the page title and the other fields can be filled by hand.
- [ ] **B6 Editing.** Every field, including Link and Source, can be edited before saving.
- [ ] **B7 Saved toggle.** Status defaults to **Applied** with today's date. Switching to **Saved** saves with status Saved.
- [ ] **B8 Save.** Save adds the row to the sheet with the edited values, and the popup shows the saved state.
- [ ] **B9 Duplicate.** Opening the popup again on the same job shows the duplicate notice.
- [ ] **B10 Wrong access.** With the deployment's access set to "Only myself", the popup shows "Couldn't open your tracker script…", not a connection error.

## C. Website

- [ ] **C1 Connect.** The website asks for the URL, accepts it, and loads your rows. Reloading the page keeps you connected.
- [ ] **C2 Dashboard tiles.** Applications, Response rate, Median reply time, Ghosted and Active interviews look right for your data. With no rows: an empty state that points to the extension.
- [ ] **C3 Needs attention.** Follow-ups due, Awaiting reply and Saved to apply list the right rows. "Show all (n)" appears past 5.
- [ ] **C4 Charts.** The weekly, pipeline and response-by-source charts render with tooltips, in light and dark.
- [ ] **C5 Row actions.** From the ⋯ menu: Reply received… (pick a status), Change status, Set follow-up (and Clear), Edit stage & notes, Mark as applied. Each change shows in the sheet after a refresh of the sheet tab.
- [ ] **C6 Failed edit.** With the network off, an edit is undone, the row flashes, and a toast offers Retry. Retry works once the network is back.
- [ ] **C7 Applications list.** Search, status filter, source filter and the three sorts work instantly. The filters survive a page reload. `/` focuses the search box.
- [ ] **C8 Mobile.** Below 768 px wide the list turns into cards with the same actions.
- [ ] **C9 Settings.** The theme (light, dark, system) applies right away and survives a reload. Changing "ghosted after" days updates the Ghosted tile.
- [ ] **C10 Out-of-date script.** (Optional.) A script reporting a different schema version shows the out-of-date banner with the README link.

## D. Publishing

- [ ] **D1 Pages.** After enabling GitHub Pages (Source: GitHub Actions) and pushing `main`, the deploy workflow succeeds and the website opens at `https://m0liveira.github.io/job-application-tracker/`.
- [ ] **D2 Release.** Pushing a `v*` tag creates a Release with `job-tracker-extension.zip` and `Code.gs`. The zip loads unpacked as-is.
- [ ] **D3 Template.** The template sheet's "Make a copy" link works for a signed-in stranger, and the README link points to it.
