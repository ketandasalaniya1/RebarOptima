# RebarOptima — Full Optimizer Logic & System Specification

> **Purpose of this document:** Complete, code-verified technical specification of RebarOptima's 1D Rebar Cutting Stock Optimizer, written as deep context for an AI engineering assistant (Claude AI) to understand, audit, debug, or extend the optimization pipeline end to end.

---

## 1. High-Level Overview

RebarOptima's Optimizer solves the **1-Dimensional Cutting Stock Problem (1D-CSP)** for deformed steel reinforcement bars (`rebar`). Given:
1. A set of **required cut parts** (diameter, cut length in `mm`, quantity, optional structural label),
2. Available **inventory stock** per diameter — partitioned into **reusable remnants** (leftover pieces from prior cutting batches) and **standard stock bars** (typically `12,000 mm`),
3. Physical **cutting constraints**: saw blade **kerf** (`kerf`, mm lost per saw cut) and **end trim margin** (`trimMargin`, mm trimmed from both ends of raw standard bars),

the optimizer produces a grouped **Cutting Plan** (`layouts` + `summary`) that:
- Separates and solves each **bar diameter independently**,
- **Prioritizes consuming existing reusable remnants first** (shortest fitting remnant first) before touching full-length standard bars,
- Falls back to **virtual `12,000 mm` bars** (`isVirtual: true`) when physical stock is exhausted (flagging steel that must be purchased),
- Calculates exact **saw cuts**, **net waste/offcut length (`mm`)**, and **bar utilization (`%`)**,
- Integrates with **per-diameter Scrap Rules** upon batch commit to classify leftover offcuts as either **Reusable Remnants** (re-stocked into live inventory) or **Scrap** (expensed and logged).

All optimizer calculations strictly use **Metric units**:
- Lengths: **millimeters (`mm`)** internally (formatted as meters `m` via `/ 1000` in some UI summaries).
- Weights: **kilograms (`kg`)** / metric tonnes (`MT`), computed using standard steel weight density:
  $$\text{Single Bar Weight (kg)} = \frac{\text{Length (mm)}}{1000} \times \frac{d^2}{162}$$

---

## 2. File & Architecture Map

### Core Solver & Backend Endpoints
| File | Role |
| :--- | :--- |
| `backend/src/batches/optimizer.engine.ts` | **Core 1D-CSP solver (`solve1DCSP`)**. Pure TypeScript function containing all sorting, bin-packing, kerf/trim math, virtual bar fallback, layout grouping, and summary aggregation. |
| `backend/src/main.ts` | **Active runtime HTTP server (Express + Socket.IO)**. Imports `solve1DCSP` and serves `/api/batches/optimize`, `/api/batches`, `GET /api/batches`, `PUT /api/batches/:id`, `DELETE /api/batches/:id`, `/api/batches/scrap-records`, `/api/batches/stats`, `/api/inventory`, and `/api/inventory/scrap-rules`. |
| `backend/src/batches/batches.controller.ts` | Parallel NestJS controller exposing `/batches/*` routes (mirrors `main.ts` logic, not booted by `main.ts`). |
| `backend/src/batches/batches.service.ts` | Parallel NestJS service using Mongoose `bulkWrite` / `insertMany` for `commitBatch`, `deleteBatch`, `getDashboardStats`, `getBatchScrapRecords`, and `optimizeBatch`. |
| `backend/src/batches/batch.schema.ts` | Mongoose schema for the `batches` collection. |
| `backend/src/inventory/stock-item.schema.ts` | Mongoose schema for `stockitems` (standard bars `isRemnant: false` and reusable remnants `isRemnant: true`). |
| `backend/src/inventory/scrap-rule.schema.ts` | Mongoose schema for `scraprules` (per-company, per-diameter threshold in `mm`). |
| `backend/src/inventory/inventory-transaction.schema.ts` | Mongoose schema for `inventorytransactions` (`INWARD`, `OUTWARD`, `REMNANT`, `SCRAP`). |
| `backend/src/inventory/inventory.service.ts` | Mongoose inventory helpers (`getSingleBarWeight`, `getInventory`, `getScrapRules`, etc.). |

### Frontend Integration & UI
| File | Role |
| :--- | :--- |
| `frontend/src/utils/optimizer.js` | Empty stub (`export {};`). Client-side solver was moved server-side (`POST /api/batches/optimize`). |
| `frontend/src/utils/api.js` | Fetch wrapper (`batchesApi`, `inventoryApi`) injecting `Authorization: Bearer <token>` and `X-Project-Id` headers. |
| `frontend/src/pages/NewBatchPage/NewBatchPage.jsx` | Input workspace: auto-loads live inventory, accepts manual stock overrides, cut parts table, CSV import, BBS MTO payload (`sessionStorage`), and calls `batchesApi.optimize()`. |
| `frontend/src/pages/BBSPage/BbsReportsPage.jsx` | Bar Bending Schedule MTO page: `"Push to Optimizer"` converts project rebars into `requiredParts` via `sessionStorage['bbs_optimizer_payload']` and navigates to `inputs`. |
| `frontend/src/pages/ResultsPage/ResultsPage.jsx` | Visualizes `layouts` as proportional bar rulers, applies `scrapRulesMap` for remnant-vs-scrap classification and ₹ financials, exports CSV/PDF/Print, and commits batches via `batchesApi.commitBatch()`. |
| `frontend/src/pages/BatchHistoryPage/BatchHistoryPage.jsx` | Lists committed batches, supports renaming, editing (re-populating `NewBatchPage`), deleting (report-only vs. restore-stock), and A4 printing. |
| `frontend/src/pages/SettingsPage/SettingsPage.jsx` | Manages global default `kerf` & `trimMargin` (Redux + `localStorage`) and per-diameter `scrapLengthThreshold` rules in MongoDB. |
| `frontend/src/store/slices/settingsSlice.js` | Redux slice persisting `defaultKerf` and `defaultTrimMargin` in `localStorage`. |
| `frontend/src/App.jsx` | Holds in-memory `optimizationData` and `editBatchParams` state connecting `inputs` (`NewBatchPage`), `results` (`ResultsPage`), and `history` (`BatchHistoryPage`). |

---

## 3. End-to-End Lifecycle & Data Flow

```mermaid
flowchart TD
    A["1. Inputs Gathering (NewBatchPage)"] -->|"Auto-load GET /api/inventory?projectId=..."| B["Stock Rows (Standard + Remnants)"]
    A1["BBS MTO / CSV Paste / Manual Entry / History Edit"] --> C["Required Cut Parts Rows"]
    A2["Settings (localStorage + Overrides)"] --> D["Options: kerf, trimMargin"]

    B --> E["2. POST /api/batches/optimize"]
    C --> E
    D --> E

    E --> F["solve1DCSP() in optimizer.engine.ts (Stateless)"]
    F --> G["3. ResultsPage Visualization"]
    H["GET /api/inventory/scrap-rules"] --> G

    G -->|"User clicks Save & Commit"| I["4. POST /api/batches"]
    I --> J["Deduct stockitems (or delete if qty == 0)"]
    I --> K["Log OUTWARD in inventorytransactions"]
    I --> L{"waste > 0?"}
    L -->|"waste < threshold"| M["Log SCRAP transaction + accumulate totalScrapKg"]
    L -->|"waste >= threshold (non-virtual)"| N["Upsert isRemnant:true in stockitems + Log REMNANT"]
    I --> O["Save Batch doc + Audit Log"]

    O --> P["5. Optional Delete & Restore (DELETE /api/batches/:id?restoreStock=true)"]
    P -->|"Verify batch remnants still exist"| Q["Restore stockitems, remove generated remnants, clean transactions"]
```

### Phase 1: Input Preparation (`NewBatchPage.jsx`)
1. **Live Stock Auto-Load**: On mount or project change, `NewBatchPage` fetches `inventoryApi.getInventory(projectId)` and `batchesApi.getHistory(projectId)`.
   - `standardStock` items are sorted **descending** by length.
   - `remnantsStock` items are sorted **ascending** by length.
   - Both are merged into `stock.rows` with `{ id, dbId: s._id, diameter, length, quantity, isRemnant, costPerKg }`.
   - The stock table is collapsed by default (`isStockExpanded = false`) so users operate directly against live DB stock unless they expand it to override/simulate custom stock.
2. **Required Parts Input Sources**:
   - **Manual table** (diameter dropdown `[8, 10, 12, 16, 20, 25, 32]`, length in mm, quantity in pcs, optional label).
   - **CSV Import Modal**: Parses lines split by `,`, `\t`, or `;` in column order `Diameter, Length, Quantity, Label`.
   - **Push from BBS (`BbsReportsPage.jsx`)**: Reads project rebars via `bbsApi.getProjectRebars(activeProjectId)`, maps each `{ diameter, length: cut_length, quantity: bar_count, label: description || 'Shape ' + shape_id }`, stores `{ batchName, requiredParts, inputStock: [] }` in `sessionStorage['bbs_optimizer_payload']`, and redirects to `inputs`.
   - **Edit Batch (`BatchHistoryPage.jsx`)**: Passes the saved batch as `editParams` to `NewBatchPage`, pre-filling `batchName`, `inputStock`, `requiredParts`, and `settings` (if present).
3. **Margins (`kerf` & `trimMargin`)**: Initialized from Redux `settingsSlice` (`defaultKerf` and `defaultTrimMargin` in `localStorage`, defaulting to `0`), editable per batch inside the collapsible "Cutting Margins" panel.

### Phase 2: Optimization Request (`POST /api/batches/optimize`)
- Frontend sends:
  ```json
  {
    "stockRows": [{ "diameter": "12", "length": "12000", "quantity": "10", "dbId": "...", "isRemnant": false }],
    "partsRows": [{ "diameter": "12", "length": "3500", "quantity": "5", "label": "Beam-B1" }],
    "options": { "kerf": 5, "trimMargin": 25 }
  }
  ```
- Endpoint requires `authMiddleware` and permission `('optimizer', 'create')`.
- Calls `solve1DCSP(stockRows, partsRows, options)`.
- Returns `OptimizationResult` (`{ layouts, summary }`) with HTTP `200`, or HTTP `400` with `{ message }` if validation / physical feasibility fails. **No database state is modified during optimization.**

---

## 4. Deep Dive: Core Solver Algorithm (`solve1DCSP`)

Implemented in `backend/src/batches/optimizer.engine.ts` (lines 53–338).

### Step 1: Input Parsing & Sanitization (lines 58–83)
1. Parse global cutting options:
   - `kerf = parseFloat(String(options.kerf || 0)) || 0`
   - `trimMargin = parseFloat(String(options.trimMargin || 0)) || 0`
2. Normalize `stockRows` into `stocks`:
   - `diameter`: `Number(s.diameter)`
   - `length`: `parseFloat(String(s.length))`
   - `quantity`: `parseInt(String(s.quantity), 10) || 0`
   - `dbId`: `s.dbId` (preserved for DB stock deduction on commit)
   - `isRemnant`: `!!s.isRemnant`
   - Filter out invalid rows where `!(length > 0 && quantity > 0)`. (Note: `NaN > 0` is `false`, so invalid/blank rows are safely dropped.)
3. Normalize `partsRows` into `parts`:
   - `diameter`: `Number(p.diameter)`
   - `length`: `parseFloat(String(p.length))`
   - `quantity`: `parseInt(String(p.quantity), 10) || 0`
   - `label`: `p.label || ''`
   - Filter out rows where `!(length > 0 && quantity > 0)`.
4. If `parts.length === 0`, throw:
   `'Please enter at least one valid required part with length and quantity greater than 0.'`

### Step 2: Physical Feasibility Pre-Check (lines 85–103)
For every part row in `parts`:
- Find all valid stock rows matching `part.diameter` (`diaStocks`).
- Determine `maxStockLength`:
  - If `diaStocks.length > 0`: `Math.max(...diaStocks.map(s => s.length))`
  - Otherwise (no stock specified for that diameter): `12000` (default virtual stock length).
- Compute `requiredLength = part.length + trimMargin * 2` (trim margin is deducted from **both** ends of a bar).
- If `requiredLength > maxStockLength`, throw a descriptive error immediately preventing impossible packing loops.

### Step 3: Diameter Partitioning & Part Expansion (lines 105–150)
- Collect unique diameters across `stocks` and `parts`: `diameters = Array.from(new Set([...stocks.map(s => s.diameter), ...parts.map(p => p.diameter)]))`.
- Solve each diameter `dia` **strictly independently** (a 12 mm part can never be cut from a 16 mm bar):
  - Skip `dia` if `diaParts.length === 0`.
  - Extract `sortedUniquePartLengths` sorted **descending** (`b - a`) to assign consistent visual colors from a 13-color palette (`colors[lengthIdx % 13]`).
  - Accumulate global `totalPartsLength += p.length * p.quantity`.
  - Expand each `PartInputRow` by `p.quantity` into individual unit items (`flatParts`), each `{ length, label, color }`.
  - Sort `flatParts` in **descending order of length** (`b.length - a.length`). This implements the **Decreasing** phase of **First-Fit Decreasing (FFD)**.

### Step 4: Dual Stock Pool Separation & Sorting (lines 152–171)
Expand each `StockInputRow` for `dia` by `s.quantity` into individual unit bar descriptors `{ length, dbId, isRemnant }` split into two pools:
1. **`availableRemnants`** (`s.isRemnant === true`):
   - Sorted in **ASCENDING order** (`a.length - b.length`).
   - *Design Rationale:* Consumes the **shortest fitting remnant first** (Best-Fit / shortest-sufficient remnant) so shorter offcuts are cleared out of yard inventory and longer remnants stay preserved for larger cuts.
2. **`availableStandards`** (`s.isRemnant === false`):
   - Sorted in **DESCENDING order** (`b.length - a.length`).
   - *Design Rationale:* Consumes the **longest standard bar first** (typically `12,000 mm` before shorter custom lengths) to maximize multi-part packing flexibility.

### Step 5: First-Fit Decreasing (FFD) Bin-Packing Loop (lines 185–251)
Iterate sequentially over each individual `part` in `flatParts` (longest → shortest):

1. **Search Existing Open Bars (`usedBars`, in order of creation — First-Fit):**
   For each `bar` already in `usedBars`:
   - End trim allowance:
     $$\text{barTrim} = \begin{cases} 0 & \text{if } \text{bar.isRemnant} = \text{true} \\ 2 \times \text{trimMargin} & \text{if } \text{bar.isRemnant} = \text{false} \end{cases}$$
     *(Remnants were already cut in prior batches, so raw mill-end trimming is skipped for remnants.)*
   - Current occupied cut length:
     $$\text{currentPartsLength} = \sum_{p \in \text{bar.parts}} p.\text{length}$$
   - Saw kerfs required between existing parts and the candidate new part:
     $$\text{neededKerfs} = |\text{bar.parts}| \times \text{kerf}$$
     *(If `bar.parts` already has $k$ pieces, adding the $(k+1)$-th piece creates $k$ inter-part saw cuts.)*
   - **Fit condition:**
     $$\text{currentPartsLength} + \text{part.length} + \text{neededKerfs} + \text{barTrim} \le \text{bar.stockLength}$$
   - The **first** open bar satisfying this inequality is selected (`targetBar = bar; break`).

2. **Open a New Bar if No Existing Bar Fits (`!targetBar`):**
   Search in strict 3-tier priority:
   - **Tier 1 — Reusable Remnants (`availableRemnants`, ascending length):**
     Find first index `i` where `availableRemnants[i].length >= part.length`. (Note: no `trimMargin` applied.)
     If found, splice out of `availableRemnants` and open a bar with `isVirtual: false, isRemnant: true`.
   - **Tier 2 — Standard Stock (`availableStandards`, descending length):**
     Find first index `i` where `availableStandards[i].length >= part.length + trimMargin * 2`.
     If found, splice out of `availableStandards` and open a bar with `isVirtual: false, isRemnant: false`.
   - **Tier 3 — Virtual Stock Fallback:**
     If neither physical pool can supply a bar, allocate a virtual bar with `stockLength: 12000`, `isVirtual: true`, `dbId: undefined`, `isRemnant: undefined`.
   - Push `targetBar` onto `usedBars`.

3. **Assign Part:** Push `part` into `targetBar.parts`.

### Step 6: Per-Bar Cuts, Kerf, Waste, and Utilization Math (lines 253–278)
After all parts for `dia` are packed, compute exact physical metrics for each `bar` in `usedBars`:

- `cutsLength` $= \sum_{p \in \text{bar.parts}} p.\text{length}$
- `barTrim` $= \text{bar.isRemnant} \ ? \ 0 \ : \ 2 \times \text{trimMargin}$
- Minimum inter-part cuts (assuming the last part finishes flush at the end of the usable bar):
  $$\text{minKerfs} = \max(0, |\text{bar.parts}| - 1)$$
  $$\text{minConsumed} = \text{cutsLength} + (\text{minKerfs} \times \text{kerf}) + \text{barTrim}$$
  $$\text{preliminaryWaste} = \text{bar.stockLength} - \text{minConsumed}$$

- **Trailing End-Cut Detachment Rule:**
  - Initially assume an extra saw cut is needed to detach the trailing offcut/remnant from the last part:
    $$\text{totalCuts} = |\text{bar.parts}|$$
    $$\text{actualKerfLoss} = |\text{bar.parts}| \times \text{kerf}$$
    $$\text{rawWaste} = \text{bar.stockLength} - (\text{cutsLength} + \text{actualKerfLoss} + \text{barTrim})$$
  - **Flush / Near-Flush Exception (`preliminaryWaste <= 0.1 || rawWaste < 0`)**:
    If the parts + inter-part kerfs + trim consume the entire bar (within `0.1 mm` tolerance) OR deducting the trailing cut's kerf would make `rawWaste < 0`:
    - No trailing cut is executed:
      $$\text{totalCuts} = \max(0, |\text{bar.parts}| - 1)$$
      $$\text{actualKerfLoss} = \text{totalCuts} \times \text{kerf}$$
      $$\text{rawWaste} = \max(0, \text{bar.stockLength} - (\text{cutsLength} + \text{actualKerfLoss} + \text{barTrim}))$$

- **Final Bar Metrics:**
  - `bar.cutsCount = totalCuts`
  - `bar.waste = Math.round(rawWaste * 100) / 100` *(rounded to 2 decimal places in `mm`)*
  - `bar.utilization = Math.min(100, Math.round((cutsLength / bar.stockLength) * 10000) / 100)`
    *(Ratio of useful cut part length to gross stock bar length, in `%`, rounded to 2 decimal places.)*

### Step 7: Layout Grouping / Deduplication (lines 280–317)
Collapse identical individual bars into pattern groups (`BarLayout` with `repetition` count):
- Two bars merge into the same `BarLayout` if **all** of these match:
  - `diameter`, `stockLength`, `isVirtual`, `dbId`, `isRemnant`
  - `parts.length` and `parts[idx].length` for every index `idx`
- If matched: `match.repetition += 1`.
- Otherwise, push a new `BarLayout` (`repetition: 1`).
- For `isVirtual === true`, every part's display color is overridden to `'#ffb3b3'` (pinkish-red) to flag unstocked bars in the UI.

### Step 8: Global Summary & Output Shape (lines 319–337)
Across all grouped layouts in `allLayouts`:
- `totalUsedStockLength` $= \sum (\text{l.stockLength} \times \text{l.repetition})$
- `totalCutsCount` $= \sum (\text{l.cutsCount} \times \text{l.repetition})$
- `totalRemnant` $= \sum (\text{l.waste} \times \text{l.repetition})$ *(Note: despite the field name `totalRemnant`, this holds the **total leftover waste length in `mm`** across all bars prior to Scrap Rule classification.)*
- `avgUtilization` $= \text{totalUsedStockLength} > 0 \ ? \ (\text{totalPartsLength} / \text{totalUsedStockLength}) \times 100 \ : \ 0$
- Sequential string `id` (`"1"`, `"2"`, ...) assigned to each layout.

---

## 5. Scrap vs. Reusable Remnant Classification & Financial Logic

After `solve1DCSP` returns `{ layouts, summary }`, **Scrap Rules** determine whether each bar's leftover `waste` (`mm`) is salvageable steel or scrap.

### Scrap Rules Configuration
- Stored in `scraprules` collection (`{ companyId, diameter, scrapLengthThreshold }`).
- `ensureScrapRules()` automatically seeds defaults for standard diameters `[8, 10, 12, 16, 20, 25, 32]` with `scrapLengthThreshold = 1000` mm.
- Editable in `SettingsPage.jsx` (`POST /api/inventory/scrap-rules`), clamped in UI between `100` mm and `12000` mm.

### Classification Rule (per layout, where `waste > 0`)
Let `threshold = rulesMap.get(diameter) ?? 1000` (`mm`):
- **Scrap:** `waste < threshold`
  - Weight: $\text{wasteWeight} = \frac{\text{waste}}{1000} \times \frac{d^2}{162} \times \text{repetition}$
- **Reusable Remnant:** `waste >= threshold`
  - Weight: $\text{wasteWeight} = \frac{\text{waste}}{1000} \times \frac{d^2}{162} \times \text{repetition}$

### Frontend Results Calculations (`ResultsPage.jsx`)
- **Required Stocks Table**: Groups layouts by `${diameter}-${stockLength}-${isVirtual ? 'v' : isRemnant ? 'rem' : 'std'}`, summing `quantity` (`repetition`), total length (`m`), and weight (`kg` & `MT`).
- **Diameter-wise Wastage & Utilisation Table**:
  - `totalStockKg` $= (\text{totalStockLength} / 1000) \times \text{round}_2(d^2 / 162)$
  - `utilisationKg` $= (\text{totalPartsLength} / 1000) \times \text{round}_2(d^2 / 162)$
  - `remnantKg`, `scrapKg`, `totalWastageKg = remnantKg + scrapKg`
- **Financial Summary (`₹`)**:
  - `costPerKg` is resolved via `data.inputStock.find(s => String(s.diameter) === String(diameter))?.costPerKg`, falling back to `60` (`₹60/kg`).
  - `totalScrapLossCost` $= \sum (\text{scrapKg} \times \text{costPerKg})$
  - `totalRemnantsSavings` $= \sum (\text{remnantKg} \times \text{costPerKg})$
  - `totalYieldValue` $= \sum (\text{utilisationKg} \times \text{costPerKg})$

---

## 6. Batch Commit, Inventory Ledger & Rollback Logic

### Committing a Batch (`POST /api/batches` in `backend/src/main.ts` lines 3122–3209)
Triggered when the user clicks **"Save & Commit Batch"** on `ResultsPage.jsx`.

1. Fetch company's `scraprules` into `rulesMap`.
2. Initialize `totalScrapKg = 0`, `totalRemnantKg = 0`.
3. Loop through each `layout` in `layouts`:
   - Compute `singleWeight = getSingleBarWeight(diameter, stockLength)`, `layoutWeight = singleWeight * repetition`.
   - **Case A — Physical Stock (`!layout.isVirtual && layout.dbId`)**:
     1. Look up `original` in `stockitems` by `_id: ObjectId(layout.dbId)`.
     2. Deduct bar count & weight:
        - `newQty = Math.max(0, original.quantity - repetition)`
        - `newWeight = Math.max(0, original.weightInKgs - layoutWeight)`
        - If `newQty === 0`, **delete** the `stockitems` document; otherwise `$set` `{ quantity: newQty, weightInKgs: newWeight }`.
     3. Insert an `OUTWARD` record into `inventorytransactions` carrying `brandName`, `vendorName`, `typeOfBar`, and `referenceName: batchName || 'Cutting Batch'`.
     4. If `waste > 0`:
        - Compute `wasteWeight = getSingleBarWeight(diameter, waste) * repetition`.
        - **If `waste < threshold` (Scrap)**:
          - Add `wasteWeight` to `totalScrapKg`.
          - Insert `SCRAP` record into `inventorytransactions`.
        - **If `waste >= threshold` (Reusable Remnant)**:
          - Add `wasteWeight` to `totalRemnantKg`.
          - Upsert into `stockitems` matching `{ companyId, diameter, length: waste, isRemnant: true, costPerKg, typeOfBar, brandName, vendorName, [projectId] }` with `$inc: { quantity: repetition, weightInKgs: wasteWeight }`.
          - Insert `REMNANT` record into `inventorytransactions`.
   - **Case B — Virtual Stock (`layout.isVirtual || !layout.dbId`)**:
     - Does **not** deduct `stockitems` and does **not** insert `OUTWARD` or `REMNANT` transactions or create `stockitems` remnants.
     - If `waste > 0`:
       - If `waste < threshold`: adds to `totalScrapKg` and inserts a `SCRAP` transaction.
       - If `waste >= threshold`: adds to `totalRemnantKg` in summary only (no physical remnant created).
4. Insert batch document into `batches` with `summary: { ...summary, totalScrapKg, totalRemnantKg }` and write an audit log (`module: 'optimizer', action: 'BATCH_CREATED'`).

*(Note: `backend/src/batches/batches.service.ts` implements an equivalent NestJS version using in-memory aggregation maps + `bulkWrite` + `insertMany`, which avoids per-layout race issues if the same `dbId` appears in multiple layouts.)*

### Deleting & Restoring a Batch (`DELETE /api/batches/:id?restoreStock=true` in `backend/src/main.ts` lines 3269–3382)
Users can choose **"Delete Report Only"** (`restoreStock=false`, deletes only the `batches` document) or **"Delete & Restore Stock"** (`restoreStock=true`):
1. **Safety Guard (Prevent Negative/Phantom Remnants)**:
   - For every non-virtual layout where `waste >= threshold`, checks `stockitems` for `{ companyId, diameter, length: waste, isRemnant: true, [projectId] }`.
   - If missing or `existingRem.quantity < repetition`, aborts with **HTTP 400 (`code: 'REMNANTS_ALREADY_CONSUMED'`)** because downstream batches have already cut those remnants.
2. **Stock Restoration & Remnant Deduction**:
   - Re-increments `stockitems` (`isRemnant: false`) by `{ quantity: repetition, weightInKgs: restoredWeight }` (`upsert: true`).
   - Decrements/deletes generated remnant documents (`isRemnant: true`, `length: waste`) by `repetition` / `wasteWeight`.
3. **Transaction & Document Cleanup**:
   - Deletes `inventorytransactions` matching `{ companyId, referenceName: batch.batchName || 'Cutting Batch' }`.
   - Deletes the batch document and logs `BATCH_DELETED`.

---

## 7. Known Implementation Nuances, Edge Cases & Gotchas

When reviewing, debugging, or upgrading the optimizer, be aware of these exact behaviors observed in the current codebase:

1. **Active Express Server vs. Parallel NestJS Modules**:
   - `backend/src/main.ts` runs an Express app directly (`solve1DCSP` is called on line 3114). The NestJS files (`app.module.ts`, `batches.controller.ts`, `batches.service.ts`) exist alongside it and duplicate commit/delete/stats logic, but are not the active entrypoint started by `node backend/dist/main.js`. Changes to API behavior must update `main.ts` (and keep `batches.service.ts` aligned if maintained).
2. **Algorithm Selector UI vs. Actual Heuristic**:
   - `ProfilePage.jsx` (lines 698–711) allows selecting `defaultAlgorithm` (`genetic` vs `first-fit`), and `ResultsPage.jsx` displays an `"Optimal"` badge. However, `NewBatchPage.jsx` only forwards `{ kerf, trimMargin }` to `POST /api/batches/optimize`, and `solve1DCSP` exclusively runs a single-pass deterministic **First-Fit Decreasing (FFD)** heuristic (no genetic algorithm, ILP, or column-generation solver exists yet).
3. **`projectId` Scoping Mismatch on `POST /api/batches` vs `GET /api/batches`**:
   - `frontend/src/utils/api.js` injects `X-Project-Id` in HTTP headers for all requests.
   - `GET /api/batches` (`main.ts` line 3215) reads `req.query.projectId || req.headers['x-project-id']` and **requires** `projectId` to return batches.
   - `POST /api/batches` (`main.ts` line 3127) reads `projectId` **only** from `req.body`, and `ResultsPage.jsx` (lines 231–252) does not send `projectId` inside the JSON body. As a result, batches committed via `ResultsPage.jsx` via `main.ts` may lack `projectId` and not appear in project-scoped `GET /api/batches` queries unless `req.headers['x-project-id']` is also checked in `POST /api/batches`.
4. **Same `dbId` Across Multiple Layouts in `main.ts` Commit Loop**:
   - In `main.ts` lines 3140–3147, if two layouts draw from the exact same `stockitems` `dbId` (e.g., two different cutting patterns off 12,000 mm bars from the same inventory lot), the `for` loop queries `findOne` and overwrites `quantity` / deletes sequentially rather than accumulating deltas first. (`batches.service.ts` already solves this using `stockQuantityChanges` + `bulkWrite`.)
5. **Feasibility Check vs. Remnants With `trimMargin > 0`**:
   - `solve1DCSP` lines 86–103 reject any part if `part.length + trimMargin * 2 > maxStockLength`, even if the available stock consists of pre-trimmed remnants (`isRemnant: true`) which later bypass `trimMargin` during packing (lines 188, 204–210).
6. **Visual Bar Width vs. Kerf/Trim on `ResultsPage.jsx`**:
   - In `ResultsPage.jsx` line 947, the gray/cyan/red offcut block in the bar ruler calculates `remnantLen = layout.stockLength - partsLen` so the bar visually spans `100%`, whereas `layout.waste` (shown in the Waste text/table) deducts `actualKerfLoss + barTrim`.
7. **Layout Grouping Ignores `part.label` and Keeps First Bar's Labels**:
   - `solve1DCSP` lines 283–292 match bars solely by `diameter`, `stockLength`, `isVirtual`, `dbId`, `isRemnant`, and ordered `parts[idx].length`. Identical cut-length combinations with different structural `label` values are merged into one `BarLayout` with `repetition > 1`, retaining only the first bar's labels.
8. **Remnant Stock Restoration Hardcodes `isRemnant: false`**:
   - On `DELETE /api/batches/:id?restoreStock=true` (`main.ts` line 3322 & `batches.service.ts` line 498), consumed stock bars are restored into `stockitems` with `{ isRemnant: false }`, even if the layout originally consumed a `isRemnant: true` bar (`layout.isRemnant === true`), and without matching the original `dbId`'s `costPerKg`/`brandName`/`vendorName`.
9. **Batch Deletion Transaction Cleanup by `referenceName`**:
   - `main.ts` line 3356 deletes `inventorytransactions` using `{ companyId, referenceName: batch.batchName || 'Cutting Batch' }`, which can collide if two batches share the same `batchName`.
10. **Weight Formula Constant Difference (`162` vs `162.27`)**:
    - Inventory, Batch Commit, and Results UI use `d² / 162`, while BBS MTO calculations (`backend/src/bbs/bbs-calculation.service.ts` line 54) use `d² / 162.27`.
