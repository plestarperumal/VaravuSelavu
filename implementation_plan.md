# VaravuSelavu — Implementation Plan & Task Checklist

> **Environment Note:** Flutter SDK is not installed in this environment. Per the fallback specification, **VaravuSelavu** will be built as an offline-first, mobile-first **React + TypeScript + Tailwind CSS Progressive Web App (PWA)** powered by **IndexedDB (`dexie`)** for local storage.

---

## 1. Architecture & Tech Stack
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS v4 (mobile-first, dark mode default: `#121212` background, `#1E1E1E` surface cards, Emerald `#10B981` Varavu, Coral `#EF4444` Selavu, Amber `#F59E0B` Transfer/Warning)
- **Offline Storage:** IndexedDB via `dexie` + `dexie-react-hooks` for reactive live queries
- **Icons & Charts:** `lucide-react` for crisp iconography; custom SVG / lightweight responsive charts for Donut/Pie breakdown & Monthly Bar comparison (zero heavy runtime overhead, works 100% offline)
- **PWA:** `vite-plugin-pwa` (service worker, offline caching, manifest, installable on Android/iOS)
- **Testing:** `vitest` for unit testing balance calculations, Cash-to-Bank transfers, calculator expression evaluation, and budget threshold math

---

## 2. Data Model (IndexedDB via Dexie)
1. **`accounts` table:**
   - `id`: `'cash_petti' | 'bank_upi'`
   - `name`: `'Cash Petti'` | `'Bank / UPI'`
   - `openingBalance`: `number` (default `0`)
2. **`categories` table:**
   - `id`: `string`
   - `name`: `string`
   - `type`: `'varavu' | 'selavu'`
   - `icon`: `string` (Lucide icon key)
   - `color`: `string` (hex color for charts/badges)
   - `order`: `number`
3. **`transactions` table:**
   - `id`: `string` (UUID)
   - `type`: `'varavu' | 'selavu' | 'transfer'`
   - `amount`: `number` (positive INR value)
   - `date`: `string` (`YYYY-MM-DD`)
   - `createdAt`: `number` (timestamp for chronological sorting within a day)
   - `categoryId`: `string | null` (null for transfers)
   - `accountId`: `'cash_petti' | 'bank_upi'` (source account for selavu/transfer, destination for varavu)
   - `toAccountId`: `'cash_petti' | 'bank_upi' | null` (destination for transfers)
   - `note`: `string`
   - `receiptImage`: `string | null` (compressed base64 data URL from camera/file picker)
   - `isSample`: `boolean` (allows one-tap "Clear Sample Data" in Settings)
4. **`budgets` table:**
   - `id`: `string` (`'overall'` or `categoryId`)
   - `month`: `string` (`YYYY-MM` or `'default'` recurring)
   - `limit`: `number`
5. **`settings` table:**
   - `key`: `string` (`'seeded'`, `'pettiDenominations'`, etc.)
   - `value`: `unknown`

---

## 3. Core Modules & Features
- **`src/utils/currency.ts`:** Indian Rupee (`₹`) formatting (`en-IN` grouping, e.g., `₹1,250.00` or `₹50,000.00`).
- **`src/utils/calculator.ts`:** Safe inline arithmetic evaluator supporting `+`, `-`, `×`, `÷`, decimals, and chained operations for the 3-tap entry keypad.
- **`src/utils/finance.ts`:**
  - Account live balance calculation (`Cash Petti`, `Bank / UPI`, `Total Shop Balance`) handling `varavu`, `selavu`, and `transfer`.
  - Monthly totals (`totalVaravu`, `totalSelavu`, `netBalance`) & daily grouped subtotals.
  - Category breakdown percentages & 6-month Varavu vs. Selavu bar series.
  - Budget progress (`< 80%` green, `80%–99%` amber, `>= 100%` red) and **Safe Daily Spend** (`max(0, remainingBudget) / remainingDaysInMonth`).
- **`src/utils/export.ts`:**
  - Date-range CSV export with UTF-8 BOM (Excel-friendly) + Web Share API (`navigator.share` with file fallback to direct download).
  - Full JSON backup export & restore with validation.

---

## 4. UI Structure (Mobile-First Shell, max-width 480px centered on desktop)
- **Top Header:** App title / Month switcher (on Daily, Stats, Budget) + Gear icon for **Settings & Backup** modal.
- **Tab 1 — Daily:** Month switcher (`< Dec 2026 >`), 3-column summary (`Varavu`, `Selavu`, `Net`), chronological date-grouped list with daily subtotals, account badge, receipt indicator, tap-to-edit/delete, and floating `+` button.
- **3-Tap Entry Modal:** Segmented switch (`Varavu` | `Selavu` | `Transfer`), built-in calculator keypad (`+`, `-`, `×`, `÷`, `=`), category grid, account selector (`From`/`To` for Transfer), date picker, note, and camera/gallery receipt attachment with preview.
- **Tab 2 — Stats:** `Selavu Breakdown` / `Varavu Breakdown` toggle, interactive Donut chart with center total, ranked category list with percentage bars and tap-to-filter transactions drawer, and Monthly `Varavu vs. Selavu` grouped bar chart.
- **Tab 3 — Accounts:** Live balance cards (`Cash Petti`, `Bank / UPI`, `Total Shop Balance`) + **Daily Closing "Petti Check"** denomination counter (`₹500`, `₹200`, `₹100`, `₹50`, `₹20`, `₹10`, `Coins`) showing live `Matched ✓` or `Difference: ₹X`.
- **Tab 4 — Budget:** Overall monthly shop expense limit + individual category limits, color-shifting progress bars (`< 80%` Green, `80%–99%` Amber, `>= 100%` Red), and **Safe Daily Spend** banner.
- **Settings Modal:** Export CSV (with date range), JSON Full Backup & Restore, Manage Categories (add/edit/reorder/delete), and **Clear Sample Data** button.

---

## 5. Task Checklist
- [x] Check environment & create `implementation_plan.md`
- [ ] Scaffold Vite + React + TypeScript + Tailwind CSS + PWA + Vitest
- [ ] Implement Dexie schema, pre-seeded shop categories, and 10 realistic sample transactions
- [ ] Implement pure finance, calculator, currency, and export/backup utilities
- [ ] Build Daily tab + 3-Tap Entry Modal with built-in calculator & receipt photo capture
- [ ] Build Stats tab (Donut chart, ranked list with tap-to-filter, Monthly Bar chart)
- [ ] Build Accounts tab (Live balances + Daily Closing Petti Check denomination counter)
- [ ] Build Budget tab (Overall + category limits, color thresholds, Safe Daily Spend)
- [ ] Build Settings & Backup modal (CSV export/share, JSON backup/restore, Category manager, Clear Sample Data)
- [ ] Write Vitest unit tests (balances, transfers, budget thresholds, calculator) and verify `npm test` + `npm run build`
