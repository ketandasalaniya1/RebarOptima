# RebarOptima redesign plan

Second version. The first design was tidy lists and forms, and it was rejected as
too ordinary for the product we want. This one starts from what the best products
in this field do, and from the one thing our data can show that lists cannot.

Most people use RebarOptima on an Android phone or an iPhone, standing on a site.
The design starts from that phone and grows to tablets and computers.

The working preview is in `preview/` (open it through a local web server). It uses
sample data and is not connected to the real app.

**No saved data is deleted at any stage.** Only screens change.

## The idea: the building is the app

Home is the project's own tower, drawn in 3D from real progress. The floor being
built shows its shuttering and how much steel is fixed. The floor below is blue
because it is curing. Block work rises where block work is done.

- The same building has three layers: Work, Quality and Sales.
- Tap a floor to see its stages, steel, concrete, tests, drawings and tasks.
- Tap a flat in the Sales layer to see its price and buyer.
- A white panel under the picture says what to do next, in one sentence.

## What competitors do

Looked at on their App Store pages and product pages.

| Product | What we learn |
|---|---|
| [Procore](https://apps.apple.com/us/app/id374930542) | Drawings and models fill the screen, lists slide up over them. Its [iPad layout](https://www.procore.com/whats-new/modern-multi-column-experience-for-ipad) uses several columns. Some [reviewers](https://www.trustradius.com/reviews/procore-2019-01-11-09-55-56) find it cluttered. |
| [Fieldwire](https://apps.apple.com/us/app/id780165517) | The plan is the workplace. Pins on it show where each job is. |
| [Autodesk Construction Cloud](https://apps.apple.com/us/app/id498795789) | A dark tool rail beside a full-screen sheet or 3D model. |
| [Powerplay](https://apps.apple.com/in/app/id1552606148) | Attendance in one tap, a daily report people are proud to share. Its store pictures show lists and forms, no building or drawing view. |
| [Onsite](https://apps.apple.com/in/app/id6443621595) | Clear money in and out, approvals. Also lists and forms. |
| [Linear](https://linear.app/now/behind-the-latest-design-refresh) | Calm menus, few lines and icons, so the work stands out. |

The gap: we found no Indian site app in this group that shows the building, and none
that joins steel, casting, tests, stock and sales on one picture. RebarOptima already
stores what that needs: blocks, levels, bar schedules, pours, cube results and flats.

## Ideas worth being known for

1. **Ready to cast.** Before a slab is poured, one list checks shuttering, steel,
   drawing approval, cement in store and the bar check. Each line is read from its
   own module, and each has the button that fixes it.
2. **Bars you can see.** The bar schedule draws the real cage. Tap a bar mark and
   those bars stay coloured.
3. **Days left.** Stock says how many days it will last, not only how much there is.
4. **A cut plan people trust.** Every bar is drawn, with what it saves against
   cutting each length on its own.
5. **The report writes itself** from what the team entered that day.
6. **Drawings with pins**, a cloud around what changed, and a measuring tool.

## What we found in the current app

| | Now | New |
|---|---|---|
| Screens and tabs | 76 | about 33 |
| Menu entries at first sight on a phone | 19 | 5 |
| Fields to issue material | 12 | 3 |
| Places to create a project | 8 | 1 |

- Phones show headers and number cards first. The work starts below the first screen.
- The same job lives in several modules: projects in 8 places, crews in 2, stock in 2,
  approvals in 7.
- Two screens open blank: BBS Reports and the BBS wizard.
- "Create project" in Site Inventory and BBS never works. The server refuses it.
- "Forgot password?" does nothing.
- Text is often smaller than 12 px, too small to read outdoors.

## Rules for every screen

1. Show the thing itself first: the building, the drawing, the bar. Then the list.
2. The headline is a sentence that tells the person what is going on.
3. One black button on a screen. It is the main job, reachable with a thumb.
4. Colour comes from site materials and always means the same: plywood yellow is
   shuttering, rust is steel or late, blue is curing, green is passed. Each colour
   also has its own pattern or a word, so it works without colour.
5. The project is chosen once, at the top. No module asks again.
6. Plain words, sentence case, no emoji, no codes unless people use them on site.
7. Tap areas at least 44 px. Text at least 12 px, normal text 15 px.
8. Never show a made-up value. If something is missing, say so or leave it out.
9. Undo after an entry, instead of "are you sure?" before it. Deleting still asks.
10. The person taking material is never filled in by default.
11. Nobody approves their own work.

## Devices

| Width | Layout |
|---|---|
| Up to 699 px, phones | Picture on top, panel slides over it, floating buttons at the bottom |
| 700 to 1099 px, tablets | Buttons on the left. Upright: picture on top, two columns below. On its side: picture and panel side by side |
| 1100 px and up, computers | Full menu, picture in the middle, details on the right |

If a phone cannot draw 3D, a flat drawing of the same building is shown.

Checked at 320, 360, 390, 768, 844, 1024, 1440 and 1920 px wide in a browser, light
and dark. Not yet checked on real phones.

## Look

- Font: Mona Sans, wide and heavy for headlines, normal for text. It has no Gujarati
  or Hindi letters, so those languages will use Anek, which sits well beside it.
- Colours are in `preview/style.css`, at the top. Concrete grey behind the picture,
  white panels, near-black text and buttons. The brand green stays in the logo.

## Stages

Each stage is tested and can go live on its own. Old screens keep working until
their new version is ready.

1. **Frame and Site**: menu, buttons, panels, forms, and the 3D building with real
   project data.
2. **Daily jobs**: Stock, Attendance, Petty cash, Inbox.
3. **Site work**: floor page, Tasks, Casting and Quality, Drawings, daily report.
4. **Steel**: Cut plan, Bar schedule with 3D bars, steel stock, scrap.
5. **Office**: Flats, Customers, Bookings, Projects, Team, Chat.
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
