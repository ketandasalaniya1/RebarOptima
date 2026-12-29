# RebarOptima redesign plan

Most people use RebarOptima on an Android phone or an iPhone, standing on a site.
The new design starts from that phone and grows to tablets and computers.

`preview.html` in this folder is a working preview with sample data. It is not
connected to the real app. Its "What changes" page lists what is kept, merged and
removed in every module.

**No saved data is deleted at any stage.** Only screens change.

## What we found

| | Now | New |
|---|---|---|
| Screens and tabs | 76 | 33 |
| Menu entries at first sight | 19 | 5 |
| Fields on the issue form | 12 | 5 |
| Places to create a project | 8 | 1 |

- Phones show headers and number cards first. The work starts below the first screen.
- The same job lives in several modules: projects in 8 places, crews in 2, stock in 2,
  approvals in 7.
- Two screens open blank: BBS Reports and the BBS wizard.
- "Create project" in Site Inventory and BBS never works. The server refuses it.
- "Forgot password?" does nothing.
- Text is often smaller than 12 px, too small to read outdoors.

## Rules for every screen

1. One main job on each screen, reachable with a thumb.
2. The project is chosen once, at the top. No module asks again.
3. Home shows what needs this person today, by role.
4. Colour means something: green is the action, amber needs attention soon, red is
   late or wrong. Everything else is neutral.
5. Any amount with a limit is drawn as a steel bar. The mark is the reorder level.
6. Lists, not walls of cards. No number cards unless the number leads to an action.
7. Plain words, sentence case, no emoji, no codes unless people use them on site.
8. Buttons at least 44 px tall. Text at least 13 px, normal text 17 px.
9. Never show a made-up value. If something is missing, say so or leave it out.
10. Undo after an entry, instead of "are you sure?" before it. Deleting still asks.
11. The person taking material or paying cash is never filled in by default.

## Devices

| Width | Layout |
|---|---|
| Up to 639 px, phones | Buttons at the bottom, one column, forms slide up |
| 640 to 1039 px, tablets and phones on their side | Buttons on the left, two columns |
| 1040 px and up, computers | Full menu on the left, list and details side by side |

Checked at 320, 360, 390, 768, 844, 1280 and 1920 px wide, in light and dark.

## Look

- Font: Anek Latin. The same family has Gujarati and Hindi versions, so the app
  can be offered in those languages later.
- Colours: green `#0A5C3F`, top bar `#0A4F37`, ink `#14201A`, quiet fields
  `#EDF1ED`, amber `#D98A00`, red `#B3261E`. Dark mode follows the phone.

## Stages

Each stage is tested and can go live on its own. Old screens keep working until
their new version is ready.

1. **Frame**: menu, top bar, bottom buttons, shared buttons, lists and forms, Home.
2. **Daily jobs**: Stock, Attendance, Petty cash, Workers.
3. **Site work**: Approve, Tasks, Daily reports, Casting, Drawings.
4. **Steel**: Steel stock, Cut plan, Scrap, Bar schedule.
5. **Office**: Customers, Units, Bookings, Visits, Reports, Projects, Team, Settings, Chat.
6. **Clean-up**: remove the old screens, after a check that nothing uses them.

Role permissions stay as they are. Every new screen uses the same server checks.

## Owner decisions

These change how the business works, so they need a yes first.

- One stock book for casting and site stock, instead of two. (Suggested. Needs a
  careful, tested move of existing entries.)
- One list of workers for Tasks and Workers. (Suggested. Same care needed.)
- Shape drawing on computers only. Phones show shapes but do not draw them. (Suggested.)

## Screens no menu opens

13 files, 4,561 lines. Not deleted yet; planned for stage 6.

- `ProjectManagementPage/components/`: PmCostProductivityView
- `DrawingsPage/components/`: InternalProjectsView, DrawingDetailsView,
  DocumentTransmittalsView, DrawingsDashboard, DrawingRegisterView, ActivityLogView,
  RevisionHistoryView, DisciplineLibraryView, ModuleSettingsView, CADViewer,
  ModulePermissionsView, ReviewApprovalQueueView

## Already done

Made-up information was removed from the live screens: company GSTIN, RERA number and
address on receipts, PAN, Aadhaar and notes on customers, "Rahul Singh" as the author
of every drawing entry, invented blocks and transmittal recipients, the sample cutting
plan, and the demo data buttons.

Entries saved before this change keep the old values.
