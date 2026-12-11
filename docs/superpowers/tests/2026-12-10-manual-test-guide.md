# Manual test guide

Step-by-step instructions for every check in [the checklist](2026-12-10-manual-test-checklist.md). Section IDs match it. Plan for about an hour.

Nothing is released yet, so you test from source builds and run the website locally. Section D covers the published versions.

## 0. Before you start

You need Node 22, pnpm, Chrome (or another Chromium browser) and a Google account.

```sh
cd job-application-tracker
pnpm i
pnpm --filter @jat/apps-script build   # writes apps/apps-script/dist/Code.gs
pnpm --filter @jat/extension build     # writes apps/extension/dist
```

Use a **throwaway Google Sheet** for testing, not your real tracker. Some steps add junk rows.

## A. Apps Script backend

### A1 Setup

1. Create a blank Google Sheet named "Tracker test".
2. Extensions → Apps Script. Delete everything in `Code.gs` and paste the contents of `apps/apps-script/dist/Code.gs`. Save (Ctrl+S).
3. In the function dropdown at the top, pick `setupOrRepair` and click **Run**. Authorise when asked (Advanced → Go to … (unsafe) → Allow; it's your own script).
4. Back in the sheet: there's an `Applications` tab with the headers `id, company, role, link, source, location, salary_range, date_applied, status, interview_stage, follow_up_date, reply_date, notes, furthest_status`, and "Job Tracker is ready" was shown.
5. Reload the sheet. A **Job Tracker** menu appears next to Help.

### A2 Deploy

1. In the Apps Script editor: Deploy → New deployment → gear icon → **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**. Click Deploy.
3. Copy the Web app URL. It ends in `/exec`. Keep it handy; below it's `<url>`.

### A3 List

```sh
curl -L "<url>?action=list"
```

Expect `{"ok":true,"data":{"schemaVersion":2,"rows":[]}}`.

### A4 Add

```sh
curl -L -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"action":"add","row":{"company":"Acme","role":"Engineer","link":"https://example.com/job/1","status":"Applied","date_applied":"2026-12-01"}}' \
  "<url>"
```

Expect `ok:true` and an `id`. The row shows up in the sheet.

### A5 Duplicate

Run the same command again. Expect `"ok":false` with `"code":"duplicate"`, and still only one Acme row.

### A6 Furthest status

1. In the sheet, change Acme's `status` cell to `Interviewing`. `furthest_status` becomes `Interviewing` within a second or two.
2. Change it back to `Applied`. `furthest_status` stays `Interviewing`.

### A7 Typed rows get ids

1. Type a new row by hand: only `company` = `Typed Co` and `role` = `Designer`.
2. Copy the whole Acme row and paste it into the next empty row (same id).
3. Run the A3 list command. Both new rows have ids. The pasted copy has a different id from the original, and the sheet shows it.

### A8 Formulas survive

1. In the first empty column to the right of `furthest_status`, put the header `days` and, in Acme's row, `=TODAY()-H2` (H is `date_applied`; adjust the row number).
2. In the next column, put `=HYPERLINK("https://example.com","Posting")`.
3. After connecting the website (C1), change Acme's status there.
4. Click those two cells in the sheet. They still show the formulas in the formula bar, not plain values.

### A9 Formula injection

```sh
curl -L -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"action":"add","row":{"company":"=1+1","role":"Test","link":"https://example.com/job/2","status":"Applied"}}' \
  "<url>"
```

The new row's company shows `=1+1` as text, not `2`.

### A10 Typed dates

1. Check File → Settings → Locale (e.g. Portugal reads `10/12/2026` as 10 December).
2. Type `10/12/2026` into `date_applied` on the `Typed Co` row.
3. It right-aligns and shows as `2026-12-10` (or 2026-10-12 for a US locale), meaning it's a real date.
4. In the website (after C1), that row shows the date, and Awaiting reply shows a number of days, never "NaN".

### A11 Full sheet

1. Select every empty row below your data (click the first empty row number, Shift-click the last one at the bottom), right-click → **Delete rows**. The sheet now ends right after your last row.
2. Run the A4 command with a new link (`https://example.com/job/3`).
3. Expect `ok:true`, and the new row appears at the bottom of the sheet.

## B. Extension

### B1 Load

1. Open `chrome://extensions`, turn on **Developer mode** (top right).
2. **Load unpacked** → pick `apps/extension/dist`.
3. There's no error card on the extension. Pin it from the puzzle-piece menu.

### B2 Setup

1. Click the extension icon. It asks for your web app URL.
2. Paste `https://example.com` first. A message says it isn't a valid web app address.
3. Paste `<url>`. It's accepted and moves on.

### B3 LinkedIn

1. Open a LinkedIn job, for example from the jobs search page; the split view is fine.
2. Click the extension. Company, role and location are filled. Salary appears when the posting shows one.
3. Source says `LinkedIn`. Link is `https://www.linkedin.com/jobs/view/<number>/` with no tracking parameters.

### B4 Other sites

Repeat B3 on one or more of these:
- a Greenhouse posting (`boards.greenhouse.io/...` or `job-boards.greenhouse.io/...`);
- a Lever posting (`jobs.lever.co/...`);
- an Indeed posting, opened from search, where the URL has `vjk=`. The link should become `.../viewjob?jk=...`;
- a Workday posting (`*.myworkdayjobs.com/...`).

### B5 Fallback

Open any non-job page, such as a company blog post, and click the extension. The role is the page title, and you can fill in the rest.

### B6 Editing

In any preview, change every field, including **Link** and **Source**. Your edits stay as typed.

### B7 Saved toggle

1. The status shows **Applied**, and "Applied on" is today.
2. Switch to **Saved**, then Save. In the sheet, that row's status is `Saved`.

### B8 Save

Save a posting as Applied. The popup shows the saved state, and the row is in the sheet with your edited values.

### B9 Duplicate

Close and reopen the popup on the same job page. A duplicate notice shows the existing application.

### B10 Wrong access

1. Apps Script editor: Deploy → Manage deployments → pencil → Who has access: **Only myself** → Deploy.
2. Open the popup in a **guest window** (or with another Google account) and save. Expect "Couldn't open your tracker script. Check "Who has access" is set to Anyone…".
3. Set access back to **Anyone**.

## C. Website

Run it locally (the public one isn't deployed yet):

```sh
pnpm --filter @jat/web dev
```

Open the address it prints, usually `http://localhost:5173/`.

### C1 Connect

Paste `<url>` and connect. Your rows load. Reload the page; you're still connected.

### C2 Dashboard tiles

Check the five tiles against your test rows by hand:
- **Applications** counts every row except Saved ones.
- **Response rate** counts rows with a reply date or a status past Applied, or Rejected.
- **Median reply time** is the middle number of days from applied to reply.
- **Ghosted** counts rows still Applied, more than 21 days old, with no reply.
- **Active interviews** counts Screening plus Interviewing.

For the empty state, connect a second blank deployment, or check before adding rows.

### C3 Needs attention

1. Give one row a follow-up date in the past. It shows under **Follow-ups due**.
2. A row Applied with no reply shows under **Awaiting reply** with its days waiting.
3. A Saved row shows under **Saved to apply**.
4. Add rows until one list has more than 5. "Show all (n)" expands it in place.

### C4 Charts

Hover each chart's bars for tooltips. Switch to dark mode (C9) and check they're still readable.

### C5 Row actions

On an Awaiting reply row, open ⋯ and try each item, checking the sheet after each:
1. **Reply received…** → pick Interviewing. Status is Interviewing and `reply_date` is today. Try once with **Esc** too: nothing changes.
2. **Change status** → a status. The status cell changes.
3. **Set follow-up** → a date. `follow_up_date` is set. Then **Clear** empties it.
4. **Edit stage & notes**. Both cells update.
5. On a Saved row, **Mark as applied**. Status is Applied and `date_applied` is today.

### C6 Failed edit

1. DevTools (F12) → Network → throttling → **Offline**.
2. Change a row's status. It switches, then switches back, the row flashes red, and a toast says "Couldn't save — change undone" with **Retry**.
3. Set throttling back to **No throttling** and click **Retry**. The change saves.

### C7 Applications list

1. Open Applications from the top bar.
2. Type in search: rows filter as you type, by company or role.
3. Try the status and source filters and the three sorts.
4. Reload the page. The filters are still applied, because they're in the URL.
5. Click outside the inputs and press `/`. The search box gets focus.

### C8 Mobile

DevTools → device toolbar (Ctrl+Shift+M) → a phone such as iPhone 12. The list shows cards with the same data and a working ⋯ menu.

### C9 Settings

1. Open Settings. Switch the theme between Light, Dark and System; it changes at once. Reload; it sticks.
2. Change the "ghosted after" days, e.g. to 1. Go back to the dashboard; the Ghosted tile updates.

### C10 Out-of-date script (optional)

This needs a script that reports another schema version. Skip it unless you're changing the schema; it's covered by automated tests.

## D. Publishing

Only after sections A to C pass.

### D1 Pages

1. On GitHub: Settings → Pages → Source: **GitHub Actions**.
2. Push `main`. Actions → "Deploy website" succeeds.
3. Open `https://m0liveira.github.io/job-application-tracker/` and repeat C1 quickly.

### D2 Release

1. `git tag v0.1.0 && git push origin v0.1.0`.
2. Actions → "Release" succeeds. The Release has `job-tracker-extension.zip` and `Code.gs`.
3. Remove the source-built extension, unzip the download, and Load unpacked from it. B3 still works.

### D3 Template

1. Follow "Maintainer: create the public template sheet" in `apps/apps-script/README.md`.
2. Replace `TEMPLATE_SHEET_URL` in `README.md` with the `.../copy` link.
3. Open the link in a guest window, signed into another account. **Make a copy** works and the copy has the script.

## When you're done

- Delete the test sheet's deployment (Manage deployments → archive) or the whole sheet, since its URL gives full access.
- Note any failed check in the checklist and bring it back to me.
