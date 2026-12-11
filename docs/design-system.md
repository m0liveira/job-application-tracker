# Design System — Job Application Tracker

The visual and motion language for the website (`apps/web`) and the extension popup (`apps/extension`).
Source of truth for values: `packages/design-system/tokens.json`. Everything below references tokens by name; **components never use raw hex, px font sizes, or ad-hoc easings.**

Built with the `ui-ux-pro-max:design-system` skill (three-layer tokens: primitive → semantic → component). Motion rules follow the `emil-design-eng` skill; implementers load that skill when building animated components.

## 1. Principles

1. **Calm, data-first.** Neutral slate canvas, one blue accent. The only loud colours are **status colours**, so a glance tells you where each application stands.
2. **Readable at a glance.** Big tabular numbers for stats, short labels, generous whitespace, nothing decorative that competes with data.
3. **Flat with depth where it helps.** Flat surfaces; soft layered shadow on cards in light mode, hairline borders + inner highlight in dark mode. No gradients, no glassmorphism.
4. **Motion is felt, not seen.** Fast, ease-out, interruptible. Animations confirm actions and show cause → effect; they never make you wait.
5. **Private by construction.** No third-party requests: fonts are self-hosted, icons are bundled.

## 2. Packages and wiring

- `packages/design-system/tokens.json` — edit this.
- `pnpm --filter @jat/design-system build` regenerates `tokens.css` (CSS variables) and `theme.css` (Tailwind v4 `@theme inline` mapping + base layer + reduced-motion rule).
- `pnpm --filter @jat/design-system test` rebuilds and runs the WCAG AA contrast check (`scripts/check-contrast.mjs`, every text/background pair plus the glass layers at their worst tint, light + dark). It must pass before committing token changes.
- Apps consume it with one line in their CSS entry: `@import "tailwindcss"; @import "@jat/design-system/theme.css";`
- Fonts: `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`, imported in each app's entry (`import '@fontsource-variable/geist'`). **Never** load Google Fonts.
- Icons: `lucide-react`, 16 px (`size={16}`), `strokeWidth={1.75}`; 20 px only in empty states. Decorative icons get `aria-hidden`.

## 3. Tokens

All semantic tokens are exposed as Tailwind utilities via `theme.css`; CSS variable form is `--ds-<group>-<name>`.

### Colour (semantic)

| Token (Tailwind) | Light | Dark | Use |
|---|---|---|---|
| `background` | slate-50 | slate-950 | Page canvas |
| `surface` | white | slate-900 | Cards, table, popup body |
| `surface-raised` | white | slate-850 | Popovers, menus, toasts |
| `surface-sunken` | slate-100 | slate-950 | Inputs on cards, table header, skeletons |
| `foreground` | slate-900 | slate-100 | Primary text |
| `muted-foreground` | slate-550 | slate-400 | Secondary text, labels, axis ticks |
| `subtle-foreground` | slate-400 | slate-500 | Placeholders, disabled text only (not for body text: below AA) |
| `border` / `border-strong` | slate-200 / 300 | slate-800 / 700 | Hairlines / input borders, hover borders |
| `primary` / `primary-hover` / `primary-foreground` | sky-700 / 800 / white | sky-400 / 300 / sky-950 | Primary buttons, links, active nav, focus accents |
| `primary-soft` / `primary-soft-foreground` | sky-50 / sky-800 | sky-950 / sky-300 | Selected rows, active tab background, info banner |
| `success`, `warning`, `danger`, `danger-soft` | emerald-700, amber-700, rose-700, rose-100 | lighter 300s, rose-950 | Inline feedback, error banner, rollback flash |
| `ring` | sky-500 | sky-400 | Focus outline (2 px, 2 px offset — set globally) |

### Status colours

Every status renders as a **badge**: `bg-status-<s>-bg text-status-<s>-fg`, pill radius, 12 px medium text, 6 px dot in `currentColor` before the label.

| Status | Hue | Note |
|---|---|---|
| Saved | slate | Bookmark icon instead of dot |
| Applied | sky | |
| Screening | violet | |
| Interviewing | amber | |
| Offer | emerald | |
| Accepted | green | Check icon instead of dot |
| Rejected | rose | |
| Withdrawn | slate (lighter) | Dashed 1 px border in `border-strong` to tell it apart from Saved |
| Ghosted | stone (warm grey) | Ghost icon instead of dot. Set by the website, not by hand: an Applied row with no reply past the ghosted-after setting |

All 9 pairs pass AA in both modes (checked by the contrast script).

### Charts

`chart-1` (sky) is the default series colour. Categorical order: `chart-1` … `chart-5` (sky, violet, amber, emerald, rose). `chart-muted` for "other"/comparison bars, `chart-grid` for gridlines. The **pipeline funnel uses the status hues** of its stages (Applied → sky, Screening → violet, Interviewing → amber, Offer → emerald, Accepted → green), with Rejected, Withdrawn and Ghosted shown as a separate muted group ("Closed or no reply").

Recharts accepts CSS variables directly: `fill="var(--ds-color-chart-1)"`.

### Typography

| Token | Size | Use |
|---|---|---|
| `text-xs` | 12 | Badges, axis ticks, table meta |
| `text-sm` | 13 | Table cells, secondary text, labels |
| `text-base` | 14 | Body default, inputs, buttons |
| `text-md` | 16 | Card titles |
| `text-lg` | 20 | Page section headings |
| `text-xl` | 24 | Page title |
| `text-2xl` | 32 | Stat tile values |
| `text-3xl` | 40 | Empty-state / connect-screen headline |
| `text-4xl` | 56 | Home hero headline only (`text-3xl` below 768 px) |

- Family: `font-sans` (Geist) everywhere; `font-mono` (Geist Mono) only for the web app URL field and dates in the table.
- Weights: 400 body, 500 labels/buttons/badges, 600 headings and stat values. Never 700+.
- Numbers that change or align (stats, counts, days waiting, chart tooltips): add the `tabular` utility.
- Headings: `tracking-tight` (−0.01em); stat values `tracking-tight` + `leading-none`.
- Text wraps with `text-pretty`; long company/role names truncate with `truncate` + `title` attribute.

### Space, radius, elevation

- Spacing scale: 4 px base (`1`=4, `2`=8, `3`=12, `4`=16, `5`=20, `6`=24, `8`=32, `10`=40, `12`=48, `16`=64). Gaps between cards `gap-4` (mobile) / `gap-6` (≥1024).
- Radius: `rounded-sm` 6 (badges inside inputs, checkboxes), `rounded-md` 8 (buttons, inputs), `rounded-lg` 12 (cards, table container, popup sections), `rounded-xl` 16 (dialogs, connect card), `rounded-full` (badges, avatars, icon buttons).
- Elevation: `shadow-glass` on website cards (see Glass), `shadow-card` on solid cards (extension), `shadow-popover` on menus/toasts. In dark mode these become an inner top highlight; separation comes from `border`.

### Glass (website)

The website sits on an **ambient background**: three soft radial glows (`ambient-1` sky top-left, `ambient-2` violet top-right, `ambient-3` emerald bottom), fixed behind everything on `body::before`. They are plain gradients, with no blur filter, so scrolling costs nothing. Their strength is capped by the contrast check: text set straight on the page stays AA even where all three glows overlap.

- **`glass-card`** (cards, stat tiles, the table container, the connect card, home cards): `glass-card` fill (76% surface in light, 66% in dark), a `glass-border` rim and `shadow-glass` (top highlight plus a faint hairline in light). **No backdrop blur.** What's behind a card is a smooth gradient, so blur would change nothing, cost a compositing layer, and trap the blur of popovers opened inside the card. Hoverable cards lift with `shadow-glass-hover`.
- **`glass-float`** (sticky headers): `glass` fill (68% / 62%) with `backdrop-filter: blur(var(--ds-blur-glass)) saturate(1.5)` (16 px) and a `border-border/60` edge. Content scrolling under the header shows through as soft shapes.
- **`glass-popover`** (menus, row-action popovers, chart tooltips, toasts): denser `glass-popover` fill (86% in both modes; dark uses `surface-raised`) and a stronger `blur(var(--ds-blur-popover))` (28 px), so text underneath turns into colour rather than competing with the popup's own text. Edge `border-border/60`, plus `shadow-popover`.
- Fallbacks: without `backdrop-filter` support, headers and popovers use solid `surface-raised`. With `prefers-reduced-transparency: reduce`, both utilities turn solid.
- Inner panels (inputs, badges, the theme toggle thumb, setup step numbers) stay solid.
- The home page band (Setup) is `surface-sunken` at 60% so the glows show through. It's included in the contrast check.
- The extension popup keeps solid surfaces: it has no page behind it.

### Component tokens

`--button-height` 36 px, `--button-height-sm` 30 px, `--button-padding-x` 16 px, `--button-press-scale` 0.97; `--input-height` 36 px; `--card-padding` 20 px; `--badge-height` 22 px; `--popup-width` 380 px.

## 4. Layout

**Website shell** (max content width 1200 px, centred, `px-4 md:px-6`):

```
┌──────────────────────────────────────────────────────────────────────┐
│ ◆ Job Tracker     Dashboard  Applications            ⟳   ☾   ⚙      │  ← top bar, 56px, sticky, surface + bottom border
├──────────────────────────────────────────────────────────────────────┤
│ Needs attention                                                      │
│ ┌ Follow-ups due (2) ─────────────────┐ ┌ Awaiting reply (7) ───────┐│
│ │ Acme · Backend Eng   due today  ⋯   │ │ Globex · SRE   23 days ⋯ ││
│ └─────────────────────────────────────┘ └───────────────────────────┘│
│ ┌ Saved to apply (3) ─────────────────────────────────────────────── ┐│
│ │ Initech · Frontend Dev            [Mark as applied]               ││
│ └────────────────────────────────────────────────────────────────────┘│
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                          │
│ │  48  │ │ 31%  │ │ 6 d  │ │  9   │ │  3   │   stat tiles             │
│ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘                          │
│ ┌ Applications per week ──────────┐ ┌ Pipeline ───────────────────┐  │
│ │ ▂▃▅▂▆▇▃▅▆▄▃▅                    │ │ Applied ████████████ 48     │  │
│ └─────────────────────────────────┘ │ Screening █████ 15  …       │  │
│ ┌ Response rate by source ────────┐ └─────────────────────────────┘  │
│ │ LinkedIn ███ 28%  Indeed ██ 19% │                                  │
│ └─────────────────────────────────┘                                  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Dashboard cards with nothing to show are left out**, and the cards that shared their row widen to fill it. That covers an empty needs-attention list (after its last row's exit), a stat tile that would read "—", and a chart with nothing to draw: the weekly chart with no applications in 12 weeks, the pipeline with none at all, and the source chart until a source has 3. If all three lists are empty, one "Nothing needs you right now" card stands in. Real zeros (0 ghosted) are data and stay.
- **Pointer cursor on everything clickable**: buttons, links, selects, tabs, menu items, clickable rows and cards (a base rule in `styles.css`; disabled controls keep the arrow).
- Breakpoints to check: 375, 768, 1024, 1440. Below 768 everything is one column; the five stat tiles become a 2-column grid (last tile spans 2); the table becomes stacked cards.
- Needs-attention lists show at most 5 items each with a "Show all (n)" ghost button that expands in place.
- Nav: text tabs; the active tab has `text-foreground` and a 2 px `primary` underline that **slides** between tabs (see Motion).

**Extension popup** (380 px wide, auto height, max 560 px):

```
┌──────────────────────────────────────┐
│ ◆ Save application        LinkedIn  │  header: wordmark + source badge
├──────────────────────────────────────┤
│ [ Applied ● | Saved ]                │  segmented toggle
│ Company   [Acme                    ] │
│ Role      [Senior Backend Engineer ] │
│ Location  [Lisbon, PT              ] │
│ Salary    [EUR 40,000–55,000 / year] │
│ Applied   [2026-12-10]               │
│ Link      [www.linkedin.com/jobs/v…] │  editable; re-runs the duplicate check
│ Source    [LinkedIn                ] │  editable, prefilled from the site
│ Notes     [                        ] │
├──────────────────────────────────────┤
│              [ Cancel ] [ Save  ⏎ ]  │  sticky footer
└──────────────────────────────────────┘
```

Every field is editable (spec: "All are editable"). If the duplicate-check list fails because the script is out of date or the address isn't a Job Tracker web app, a `danger-soft` alert sits above the footer buttons and Save is disabled; when the script can't be opened (`unreachable_script`) the alert shows but Save stays enabled; plain network failures stay silent.

Duplicate state replaces the footer with a `warning` inline banner ("Already in your tracker — applied 2 Dec") and `Save anyway` / `Cancel`. Saved state: a centred check that draws in, "Saved to your tracker", and an `Open dashboard` link.

**Home page** (`#/`, open to everyone; the app lives under `#/dashboard`, `#/applications`, `#/settings`):

```
┌──────────────────────────────────────────────────────────────────────┐
│ ◆ Job Tracker   Features  Setup  GitHub ↗          ☾  [Connect ▸]   │  ← same 56px sticky bar; CTA = "Open dashboard" once connected
├──────────────────────────────────────────────────────────────────────┤
│ Free and open source                 ┌ dashboard preview (static) ┐ │
│ Track every application              │ tiles · weekly bars ·      │ │
│ in a sheet you own (text-4xl)        │ awaiting-reply rows        │ │
│ [Connect your sheet ▸] [See how…]    └────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────┤
│ Features: 6 cards, 3 / 2 / 1 columns                                 │
│ Setup (surface-sunken band): numbered steps 1–5 on a hairline rail   │
│ Supported sites (pills) · Private by design (check list)             │
│ Footer: wordmark · Source code · Updating the script · Report        │
└──────────────────────────────────────────────────────────────────────┘
```

Section jumps are buttons that scroll (smooth unless reduced motion) and focus the section heading; hash routing rules out `#anchor` links. Headings carry `scroll-target` so the sticky bar never covers them.

## 5. Components

States follow the design-system priority: disabled > loading > active > focus > hover > default. Hover styles apply only under `@media (hover: hover) and (pointer: fine)` (Tailwind v4 `hover:` already does this).

| Component | Spec |
|---|---|
| **Button** | Variants `primary` (bg-primary, text-primary-foreground, hover bg-primary-hover), `secondary` (bg-surface, border-border-strong, hover bg-surface-sunken), `ghost` (transparent, hover bg-surface-sunken), `danger` (text-danger, hover bg-danger-soft). Heights 36 / 30 (`sm`). Radius md. Weight 500. Icon-only buttons are square, `rounded-full`, with `aria-label`. Loading: spinner replaces the icon / leading position, label stays, `aria-busy`. Disabled: 50% opacity, no pointer events. Press: `scale(0.97)`. |
| **Input / Select / Date** | 36 px, `bg-surface` (on page) or `bg-surface-sunken` (inside cards), `border-border-strong`, radius md, focus ring global. Label above in `text-sm font-medium text-muted-foreground`. Error: border `danger` + message below in `text-xs text-danger`, `aria-describedby`. |
| **Card** | `glass-card rounded-lg p-5` on the website (see Glass); `bg-surface border border-border shadow-card` in the extension. Title row: `text-md font-semibold` + optional count in `text-muted-foreground tabular`. |
| **StatTile** | Card with label (`text-sm text-muted-foreground`), value (`text-2xl font-semibold tabular tracking-tight`), optional sub-line (`text-xs`, e.g. "of 48 applications"). `null` → `—` in `subtle-foreground`. |
| **StatusBadge** | See Status colours. Interactive version (status select trigger) adds a chevron and opens a menu. |
| **AttentionRow** | 48 px row: company (500) · role (muted), right side meta (`days waiting` tabular, `due today` in warning) and a `⋯` actions trigger. Hover `bg-surface-sunken`. |
| **RowActions menu** | Popover from the `⋯` trigger: View details · Reply received · Change status ▸ · Set follow-up · Edit stage & notes · (Saved only) Mark as applied. `surface-raised`, `shadow-popover`, radius lg, 4 px inner padding, items 32 px radius md. Keyboard: arrow keys, Enter, Esc. |
| **Table** | Container card with `overflow-hidden`; header `bg-surface-sunken text-xs uppercase tracking-wide text-muted-foreground`; rows 44 px, `border-b border-border`, hover `bg-surface-sunken`; company cell is the posting link (`target="_blank" rel="noopener noreferrer"`) with an external-link icon that appears on row hover. Sticky header. |
| **Application details** | Modal opened by clicking a table row, list card or needs-attention row anywhere except the posting link, the ⋯ menu or a button, or by **View details** in the ⋯ menu (the keyboard and screen reader route). Native `<dialog>` (focus trap, Esc, inert page): `glass-popover`, `border-border/60`, `shadow-popover`, radius xl, max 34 rem wide. Header: company (`text-lg`), role, status badge, "Got as far as …" when `furthest_status` differs, the row's ⋯ menu (without View details) and Close. Body: Applied (· N days ago), Reply (· N days after applying), Follow-up (warning when due), Interview stage, Source, Location, Salary, then Notes (`whitespace-pre-wrap`). Footer: **Open posting** when the link is a web address. Kept in the URL as `?app=<id>`: Back closes it, a link opens it, an unknown id is dropped. Focus starts on Close and returns to the row's ⋯ button. Under 640 px it's a bottom sheet and the page behind can't scroll. |
| **Toolbar (list)** | Search input with leading search icon (`/` focuses it), source select, sort select. Filters apply instantly. |
| **Status tabs (list)** | Below the toolbar: All plus one tab per status, each with a count pill of what search and source let through (`primary-soft` when selected, `surface-sunken` otherwise). Selected tab: `foreground` text and one 2 px `primary` underline on the `border` rule that slides to a clicked tab (see Motion); the count pill's colour eases. ARIA tablist; ←/→, Home and End move and select instantly (rule 5), one tab stop. Scrolls sideways on narrow screens with the selected tab kept in view. Kept in the URL as `?status=`. |
| **Toast** | Bottom-right (bottom-centre on mobile), `glass-popover`, `shadow-popover`, radius lg, max 360 px. Used for edit failures ("Couldn't save — change undone") with a Retry action. Auto-dismiss 5 s, pause on hover. |
| **Banner** | Full-width inside content: `primary-soft` (info), `danger-soft` (schema mismatch / connection error) with icon, text, action link. |
| **EmptyState** | Centred: 20 px icon in a 40 px `surface-sunken` circle, `text-md font-semibold` title, `text-sm text-muted-foreground` line, one action. |
| **Skeleton** | `bg-surface-sunken rounded-md` blocks matching final layout sizes (prevents layout shift); shimmer is a slow 1.5 s opacity pulse 0.6↔1, disabled under reduced motion. |
| **Theme toggle** | Icon button cycling Light / Dark / System; stored in `localStorage` key `jat.theme`; an inline script in `index.html` applies the `dark` class before first paint (no flash). |

## 6. Motion

Tokens: `ease-out` = `cubic-bezier(0.23, 1, 0.32, 1)`, `ease-in-out` = `cubic-bezier(0.77, 0, 0.175, 1)`, `ease-drawer` = `cubic-bezier(0.32, 0.72, 0, 1)`; durations `instant` 100, `fast` 150, `base` 200, `slow` 300 ms.

**Rules** (from `emil-design-eng`; load that skill when implementing):

1. **Animate only `transform` and `opacity`** (plus colour for hover). Never width/height/top/left.
2. **Ease-out for anything entering or responding to the user; ease-in-out for things moving on screen; never ease-in** for UI.
3. **UI animations stay ≤ 300 ms.** Most are 150–200 ms.
4. **Prefer CSS transitions over keyframes** so animations can be interrupted and retargeted mid-flight.
5. **Don't animate what the keyboard does repeatedly**: typing in search, changing filters, tab-key focus, sort changes → instant.
6. **Popovers scale from their trigger**: `transform-origin` at the trigger side; enter from `scale(0.96) opacity 0`, never from `scale(0)`.
7. **Exit faster than enter** (exit ≈ 70% of enter duration).
8. **Reduced motion**: `theme.css` collapses durations globally; components that move should fall back to opacity-only.

**Catalogue — use these, don't invent new ones:**

| Moment | Animation |
|---|---|
| Button press | `transform: scale(var(--button-press-scale))` on `:active`, `transition: transform 150ms var(--ease-out)` |
| Hover colour/background | `transition: background-color, color, border-color 150ms var(--ease-out)` |
| Card hover (only hoverable cards) | shadow `card` → `card-hover` + `translateY(-1px)`, 200 ms ease-out |
| Menu / popover / select | enter `opacity 0, scale(0.96)` → `1`, 150 ms ease-out, origin = trigger; exit 100 ms |
| Toast | enter `translateY(16px) opacity 0` → `0`, 300 ms `ease-drawer`; exit 200 ms; stacked toasts shift with transform |
| Route/page change | content `opacity 0, translateY(6px)` → `0`, 200 ms ease-out; no exit animation |
| First dashboard load | sections stagger in (opacity + `translateY(6px)`), 40 ms apart, max 6 steps, 200 ms each. Only on first load after connecting or page open — **not** on Refresh |
| Stat values | first load only: count up from 0, 600 ms ease-out, `tabular` so width doesn't jump; on refresh the number cross-fades (150 ms) instead |
| Application details | enter `opacity 0, scale(0.96)` → `1`, 200 ms ease-out, centred; backdrop fades to `slate-950 / 35%`; exit 150 ms. Under 640 px a bottom sheet: `translateY(100%)` → `0`, 300 ms `ease-drawer`, exit 200 ms. Reduced motion: opacity only. |
| Status tab underline | one element, `translateX() scaleX()` to the clicked tab, 250 ms ease-in-out; instant for arrow keys, first placement, resizes and count changes |
| Nav underline | single element moved with `transform: translateX() scaleX()`, 250 ms ease-in-out |
| Status change (optimistic) | badge cross-fades old → new colour, 150 ms; row gets nothing else |
| Edit rollback | row background flashes `danger-soft` → transparent over 600 ms ease-out, plus toast |
| Reply received / mark as applied | the row leaves its list: `opacity → 0, translateX(8px)` 200 ms ease-out, then the list closes the gap with a 200 ms height transition handled by a FLIP-style transform (or `@starting-style` / view transitions where supported) |
| Show all (n) expand | items fade in with 30 ms stagger, max 8; no stagger beyond |
| Charts | Recharts `isAnimationActive` only on first mount, `animationDuration={500}`, `animationEasing="ease-out"`; off on refresh and under reduced motion |
| Skeleton → content | content fades in 150 ms; skeleton removed without animation |
| Popup open | body fades in 150 ms (no movement; Chrome already animates the popup frame) |
| Popup Applied/Saved toggle | thumb slides with `translateX`, 200 ms ease-out; the Applied date field collapses with opacity + `grid-template-rows: 0fr→1fr` 200 ms |
| Popup saved | check icon stroke draws (`stroke-dashoffset`), 300 ms ease-out, after a 50 ms delay |
| Home hero | the page-change animation, staggered: each block of the first view rises in (opacity + `translateY(6px)`, 200 ms ease-out) on uneven delays 0/50/90/130/170 ms, so it reads as one motion |
| Home section reveal | a section that starts below the fold rises in once as it scrolls into view: opacity + `translate 0 8px`, 300 ms ease-out, as a transition so a fast scroll retargets; never hidden without IntersectionObserver; opacity only under reduced motion |

## 7. Copy and tone

Plain and short. Sentence case for everything (buttons, headings, menu items). Numbers with units: "23 days", "31%", "6 days" (median), "—" when unknown. Dates in UI: `2 Dec` this year, `2 Dec 2025` otherwise; ISO `YYYY-MM-DD` only in inputs and the sheet. Errors say what happened and what to do: "Couldn't reach your sheet. Check your connection and try again."

## 8. Accessibility checklist (pre-delivery)

- [ ] All text pairs ≥ 4.5:1 (`pnpm --filter @jat/design-system test`).
- [ ] Visible focus on every interactive element (global `:focus-visible` ring; don't remove it).
- [ ] Every icon-only button has `aria-label`; decorative icons `aria-hidden`.
- [ ] Status is never colour-only: badges always have the text label.
- [ ] Menus and dialogs are keyboard-operable (arrow keys, Enter, Esc) and return focus to their trigger.
- [ ] Charts have a text alternative (`aria-label` summary or a visually-hidden table).
- [ ] `prefers-reduced-motion` respected (global rule + opacity-only fallbacks).
- [ ] Touch targets ≥ 32 px on desktop, ≥ 44 px under 768 px.
- [ ] Layouts verified at 375 / 768 / 1024 / 1440, light and dark.
- [ ] No emoji as icons; `cursor-pointer` on clickable non-button elements.
