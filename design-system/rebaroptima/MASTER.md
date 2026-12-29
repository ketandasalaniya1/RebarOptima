# RebarOptima design system

**Status:** approved. Rollout step 1 is done: the app uses these tokens, shared components and sidebar. Pages still have their old layouts.

| File | What it is |
|------|------------|
| `MASTER.md` | The rules. Read this before changing any screen. |
| `frontend/src/tokens.css` | The values. The source of truth for every colour, size and space. |
| `preview.html` | What it looks like. Open it in a browser and switch theme, mode and touch size. It holds a copy of `tokens.css`, so update both together. |
| `pages/<page>.md` | Exceptions for one page. Add one only when a page needs to break a rule here. It overrides this file. |

## Who it's for

The same people use RebarOptima in two places:

- **Office:** a mouse, a large screen, long tables of stock, bills and batches. They need to scan and compare.
- **Site:** a phone, sunlight, dusty or gloved hands. They need to record one thing quickly.

Both get the same design. Touch screens get larger targets, not a different app.

## Direction

- **Character:** exact, sturdy, quick to read.
- **World:** the steel yard and the cutting bench.
- **Where the detail goes:** the daily scrap chart on Overview, and the cutting plan in Batch History and batch reports. Everything around them stays plain.
- **Signature:** the to-scale dot beside every bar diameter.

## Principles

1. **The data is the loudest thing on the page.** No gradients, glows, coloured card edges or decorative icons.
2. **Colour always means something.** It marks the main action, the current page, a status or a chart series. If it means none of these, use a neutral.
3. **Borders separate, shadows lift.** Things on the page have a 1px border and no shadow. Only menus, dialogs and tooltips cast one.
4. **One primary button per screen area.**

## Kept from today

- The Inter font.
- Light and dark mode.
- The slate-emerald, steel-blue and classic-purple themes, with the same names and switching method.
- Every existing CSS variable name.
- The six components in `frontend/src/components/ui`, and Lucide icons.

## Colour

Use the variables in `frontend/src/tokens.css`. Never write a hex value in a page's CSS or JSX.

| Need | Use |
|------|-----|
| Button fill, selected fill with white text | `--accent` with `--on-accent` |
| Accent-coloured text, links, icons, focus ring | `--accent-text` |
| Background of the current page or selected row | `--accent-subtle` |
| Main, secondary and label text | `--text-primary`, `--text-secondary`, `--text-label` |
| Status text and icon | `--success`, `--warning`, `--danger`, `--info` |
| Status background | the matching `-subtle` variable |
| Solid delete button | `--danger-fill` |
| Input outline | `--input-border` |
| Dividers and panel edges | `--card-border` |
| Chart bars that are only background | `--chart-muted` |
| Cut pieces in a cutting plan | `--steel` with `--on-accent` |

**Why `--accent-text` exists.** Today `--accent` is used for both text and button fills. In dark mode no single colour works for both: a shade dark enough for white button text is too dark to read as text on a dark panel.

**Contrast.** Text needs at least 4.5:1. Input borders and chart marks need at least 3:1. All 258 pairs checked across the three themes and two modes pass. Recheck after changing any value.

## Type

Inter only. Numbers use Inter with `font-variant-numeric: tabular-nums`, not a monospaced font. `JetBrains Mono` is named in the current CSS but never loaded, so people see their device's fallback font.

| Variable | Size | Weight | Use |
|----------|------|--------|-----|
| `--fs-xl` | 28px | 600 | One headline figure per page |
| `--fs-lg` | 20px | 600 | Page titles, summary figures |
| `--fs-md` | 16px | 600 | Section titles. Also inputs on touch screens, at 400 |
| `--fs-base` | 14px | 400 | Tables, body text. Buttons at 600 |
| `--fs-sm` | 13px | 500 | Navigation, secondary text |
| `--fs-xs` | 12px | 500 | Table headers, status, captions |

- Nothing is smaller than 12px.
- Use weights 400, 500 and 600 only. `<b>` and `<strong>` are 600, not the browser's 700.
- Use sentence case. No all-capitals labels.
- Use `px` through these variables, not `rem`. The app sets the root size to 14px, so `0.6875rem` renders at 9.6px.
- Inputs are 16px on touch screens. iPhones zoom the page when a focused input is smaller.

## Space, shape and size

- Space: 4, 8, 12, 16, 24, 32 (`--space-1` to `--space-6`). Smaller steps are only for dividers (1px) and gaps inside dense lists and charts (2px).
- Corners: 6px for controls, 8px for panels, 12px for dialogs.
- Controls are 40px tall with a mouse and 48px on touch, through `--touch-min`. Small buttons are 32px with a mouse only.
- Icons are 16px, or 18px in the sidebar and in icon-only touch buttons. No other sizes.
- Table rows are 36px with a mouse and 48px on touch, through `--row-h`. Icon buttons inside rows are 32px and 44px.

## Page layout

From top to bottom:

1. **Page header:** title, project name, one primary action.
2. **Summary strip**, if the page has key figures. One bordered panel split by thin lines, not separate cards.
3. **Toolbar:** search, filters, then a count of what's showing.
4. **Table or charts.** Charts are never two equal halves. One leads at about two thirds of the width, and the other is a short list or table.

Breakpoints: 900px (the sidebar becomes a drawer, panels stack) and 560px (phone layout). Move pages to these two as they are redesigned.

### Sidebar

Group the pages under short headings so the list can be scanned. This only changes grouping. Pages, routes and permissions stay the same, and a heading is hidden when the person can't see any page under it.

| Heading | Pages |
|---------|-------|
| (none) | Overview, Projects, Projects & Tasks, Project Chat |
| Steel | Inventory, Ledger & Procurement, Run Optimizer, Batch History, BBS |
| Site | Casting Management, Site Inventory, Drawings |
| People | Contractors, Manpower, Attendance |
| Business | Real Estate CRM, Petty Cash, Reports |
| Admin | User Management, Roles & Permissions, Activity Logs, Settings |

Drawings, Manpower and Attendance keep their sub-pages.

Links are 32px tall with 2px between them. Headings have 16px above and 4px below, so each one sits with its own links. The sidebar scrolls by itself when the list is taller than the screen.

### Summary strip

- The first figure is the largest. The rest share one size.
- A figure that opens a page is a link with a small arrow, as the Overview cards are today.
- Each caption fits on one line at 1440px.

## Components

### Bar section mark

A dot beside every bar diameter, drawn at half a pixel per millimetre, so 8 mm is a 4px dot and 32 mm is 16px. It makes sizes quick to tell apart in a long list. Use it wherever a diameter appears: stock tables, filters, BBS and cutting results. Always show the number too.

### Tables

- Numbers and their headers align right. Text aligns left.
- Put the unit in the header, not in every cell: `Total weight (kg)`.
- Use Indian digit grouping (`toLocaleString('en-IN')`) and `₹`.
- Keep the first column in view when the table scrolls sideways. Let the table scroll, never the page.
- Only thin lines between rows. No zebra stripes or vertical lines.
- Each row state looks different:

| State | Look |
|-------|------|
| Pointer over it | `--row-hover` background |
| Selected | `--accent-subtle` background and a 3px `--accent-text` bar on the left. Set `aria-selected` |
| Keyboard focus | 2px `--accent-text` outline |
| Being edited | An outlined input in the cell |

- Sortable headers are buttons and set `aria-sort`.
- Put totals in the table footer.
- On phones, turn everyday tables into a list showing the two or three facts people check first. Keep a scrolling table where people need to compare columns.
- Show only the visible rows once a list passes about 100.

### Buttons

`primary`, `secondary`, `ghost` and `danger`, as in `Button.jsx`. Name the action: "Add inward", not "Submit". While saving, disable the button, show a spinner and say "Saving".

### Status badges

12px, sentence case, always an icon and a word.

| Tone | Icon | Statuses |
|------|------|----------|
| Success | `circle-check` | Approved, Active, Completed |
| Warning | `clock` | Pending, Held |
| Danger | `triangle-alert` | Overdue, Rejected |
| Info | `calendar` | Planned |
| Neutral | `file-pen-line` | Draft, Inactive |

Inactive is neutral, not red, because it isn't an error. `StatusBadge.jsx` picks the tone and icon from the status.

### Forms

- Every field has a visible label. A placeholder is not a label.
- Show the error under its field, say how to fix it, and link it with `aria-describedby`.
- On long forms, also list the errors at the top after a failed save and move focus there.
- Where there are two to four fixed choices, use buttons instead of a dropdown.
- Where there are more, use buttons for the common ones and a dropdown for the rest. Mark Attendance shows Present, Half day and Absent as buttons, with Leave, Weekly off and Holiday under Other.

### Dialogs

The title is the question: "Delete this stock entry?" The text says exactly what will be lost. Buttons name the outcome: "Keep entry" and "Delete entry".

### Empty, loading and error states

- **Empty:** say what will appear here and offer the action that creates it.
- **Loading:** grey shapes that match the content's layout. Use a spinner only inside buttons.
- **Error:** say what failed and offer a way to try again. Keep anything the person typed.

### Cutting plan

This refines the plan Batch History and batch reports already draw.

- Draw each stock bar to scale, 32px tall, with a 2px gap at each cut.
- Every piece is `--steel` with its length on it. Pointing at a piece outlines the same length in the other bars. This replaces a different colour per length.
- A remnant is outlined in `--chart-2`, the same orange as remnants everywhere else. Scrap has a dashed outline.
- The remnant limit comes from the diameter's rule in Settings, 1,000 mm by default. Never hard-code it.
- Repeat the cuts and the leftover as text under the bar, because short pieces have no room for a label.
- Stock that must be bought gets a Warning badge with an icon, not an emoji.

## Charts

- Series 1 is `--chart-1` and follows the theme. Series 2 is `--chart-2`, an orange that never changes.
- Standard stock is always series 1. Remnants are always series 2.
- In a single-series chart, bars are `--chart-muted` and only the one that matters has colour, with its value on it. The highest scrap day is `--warning`, not `--chart-1`, because green would read as good news.
- Use bars for daily totals. Don't draw a smoothed line, because it suggests values between days that don't exist.
- No gradients, glows or dashed gridlines. A dashed line is only for an average or a limit, with its value beside it.
- Add a legend for two or more series, exact values on hover and keyboard focus, and a "Show as table" option.

## Motion

- 150ms for hover and press, 200ms for drawers and dialogs.
- One curve for everything, `--ease-out`.
- Animate colour, opacity and transform only. A pressed button shrinks to 98%.
- Only the loading shapes and the saving spinner repeat.
- No scroll effects, counting numbers or page entrance animations.
- Respect the reduced motion setting. `index.css` already does.

## Accessibility

- Everything works with a keyboard, with a visible 2px focus ring.
- Icon-only buttons have an `aria-label` that names the item: "Delete 16 mm, 12 m entry".
- Never rely on colour alone.
- Dialogs keep focus inside while open and return it when closed. `AppModal.jsx` does both, so build new dialogs with it.

## What was rejected from the plugin's draft

The first draft came from the `ui-ux-pro-max` plugin. Its page structure, plain style and dense spacing were kept. These parts were not:

| Suggested | Why not |
|-----------|---------|
| Playfair Display for body text | A decorative serif, hard to read in tables, and Inter was to stay |
| A new grey and orange palette | The three existing themes were to stay. The orange became chart series 2 |
| Scroll animations using GSAP | Slows down repeated work and adds a dependency |
| "Avoid 2D-only layouts" | Advice for architecture showcase sites, not a work tool |

## What was checked with unslop

The design was then checked with [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), CC BY 4.0. It led to the single main chart, the grey bars, the sidebar spacing, the two icon sizes and the row states. These suggestions were not taken:

| Suggested | Why not |
|-----------|---------|
| Nearly grey dark backgrounds | The three existing themes were to stay. It can still be done later in `tokens.css` alone |
| 24px above sidebar headings | 22 links need the height, so it's 16px |
| Weight 500 for titles and figures | 600 is easier to read in sunlight |

## Rollout

1. **Shared parts, no page redesigns.** Done.
   - The tokens are in `frontend/src/tokens.css`, imported by `index.css`.
   - Accent-coloured text uses `--accent-text` everywhere.
   - `components/ui`, the sidebar, project selector, breadcrumbs and theme switch follow this document.
   - Receipts, slips and printed reports always use the light values. The list of white areas is at the end of `tokens.css`, so add new ones there.
2. **Overview**, as the trial page.
3. **Projects and Inventory.**
4. **Attendance, Petty Cash and Ledger.** Check the Ledger PDF.
5. **Casting, Results and CRM.** Check the batch report PDF.
6. **The remaining pages.**
7. **The BBS CAD editor last.** Restyle its panels only, not the drawing canvas.

One pull request per step or page. Don't change data, permissions or behaviour in a redesign pull request.

## Check before merging a page

- [ ] No hex colours, new font sizes or new inline styles
- [ ] Checked in all three themes, light and dark
- [ ] Checked at 375, 768 and 1440px, with no sideways page scroll
- [ ] Works with the keyboard alone, with focus always visible
- [ ] Touch targets are at least 48px, or 44px inside tables
- [ ] Every feature on the current page is still there: buttons, links, tabs, filters and columns
- [ ] Empty, loading and error states exist
- [ ] Long names and large numbers don't break the layout
- [ ] Print and PDF output still correct, where the page has them
