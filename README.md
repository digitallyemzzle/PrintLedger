# PrintLedger — local cost calculator & sales tracker

A working, single-owner MVP for digital and printing services. Four screens: Dashboard, Calculator, Sales, Settings. No accounts, subscriptions, build process, package installation, or cloud service.

## Start

Requires Node.js 20 or later. Tested locally with Node.js 24.21.0.

**Windows:** double-click `Start PrintLedger.cmd`, keep its terminal open, and open `http://127.0.0.1:8765` in your normal browser.

**Any platform:** open a terminal in this folder and run:

```sh
node server.cjs
```

Stop with Ctrl+C. Restart with the same command and keep using the **same browser, profile, hostname and port**. `localhost` and `127.0.0.1` have separate browser storage. Do not use private browsing. Do not open index.html directly for business use: file URL storage behavior differs between browsers.

An alternative, if Python is installed:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

No dependencies need installing. The server binds to this computer only; this is not a hosted or network-accessible multi-user app.

## First use

1. In **Settings**, choose the currency before recording transactions (default PHP / ₱), then edit the sample service costs and selling rates.
2. In **Calculator**, choose a service or Custom service, enter quantity and whole-job labor time, and adjust costs.
3. Choose a whole-job selling price, markup, or target margin. Discounts are whole-job amounts.
4. Save the sale. **Sales** shows original costs, price, profit, notes and customer. Expand Job details for the breakdown; edits and deletions require confirmation.
5. In **Dashboard**, add overhead separately and choose today, this week, this month, or an inclusive custom date range.
6. Use **Export JSON backup** regularly. Restore through Settings; the file is validated before confirmation. Restore replaces, rather than merges, the workspace. A pre-restore recovery download is requested first; make sure your browser allows the download.

### Samples

Nine sample service presets are included. Books initially contain **no transactions** to avoid contaminating real totals. Click **Load sample transactions** on Dashboard or Settings for three labeled sample sales plus one overhead expense, dated on your device's current day. Delete those records individually before using live business totals. Sample rates are illustrative, not researched market-price recommendations.

## Calculations & assumptions

- Non-print quantities may be decimal (hours, metres, pages, pieces). Quantity must exceed zero.
- For printing, quantity is **copies of a document**; pages means **printed sides per copy**, not sheets. Both must be positive whole numbers.
- Printed sides = copies × pages. Simplex sheets = copies × pages. Duplex sheets = copies × ceil(pages ÷ 2). Each copy starts on a fresh sheet. Example: 3 copies of 5 pages, duplex = **9 sheets, 15 printed sides**.
- Paper/material cost is per sheet for printing, otherwise per billing unit. Ink/toner is per printed side (ignored for non-print work). Other materials are per quantity unit/copy, not per printed side.
- Labor = whole-job minutes ÷ 60 × hourly rate. Machine operation and outsourcing/other direct expenses are **whole-job** amounts, never multiplied by quantity.
- Direct cost = paper/material + ink + other materials + labor + machine + other direct expenses. Each category is rounded to two decimals before summing. Prices and discounts are rounded to two decimals.
- Markup price = direct cost × (1 + percentage ÷ 100). A **₱100** cost with **30% markup = ₱130.00**.
- Target-margin price = direct cost ÷ (1 − percentage ÷ 100). A **₱100** cost with **30% target margin = ₱142.86**. Margin must be below 100%.
- Final sale = selling price − whole-job discount. Discounts may not exceed the selling price.
- Estimated job profit = final sale − direct cost. Job margin = job profit ÷ final sale × 100; shown as 0% when the final sale is zero. Below-cost sales show a warning and require confirmation.
- Service default selling rates are per printed side for printing or per billing unit otherwise. In manual-price mode, the loaded whole-job price follows quantity until you edit that price. Labor and machine defaults do **not** scale automatically; adjust whole-job figures as needed.
- Saved sales copy their job inputs and calculated results. Changing or removing a service cannot rewrite historical sales. Explicitly editing a sale replaces its recorded values after confirmation.
- Gross profit = final sales − direct job costs. Estimated net profit = gross profit − dated overhead. Transactions are included by recorded date, including both date boundaries. Weeks start Monday; this week runs Monday through today. Months include the full calendar month. Dates use the device's local day.
- Avoid double counting: if you allocate part of electricity or maintenance to job machine costs, record only the unallocated remainder as overhead. The app cannot identify duplicated real-world receipts automatically.
- One currency per workspace, with two-decimal accounting. Currency becomes locked once sales or expenses exist; there is no foreign-exchange conversion. Restore may load a complete workspace with its own currency.
- Totals are internal estimates, not accounting advice, payroll, inventory records, or tax filings.

## Storage limitations and recovery

Data is saved synchronously to browser localStorage after successful validation. Refreshing or restarting the server does not erase it. However, clearing site data, using another browser/profile/device, or a browser storage failure can lose access. **There is no automatic cloud backup, synchronization, password protection or encryption.** Anyone with access to that browser profile can read the records. JSON backups contain customer names and notes; store them privately.

Failed writes are reported without changing the in-memory workspace. Unreadable/corrupt existing data is not silently overwritten; the app locks normal saves and offers a raw recovery export. Restore a known-good exported file to recover. Ordinary saves detect a changed storage value from another tab and refuse to overwrite it; use one editing tab, and reload when warned. This is not a transactional multi-user database.

Imports are limited to 10 MB and 50,000 entries per collection. Amounts, record dates, IDs and calculated sale results are validated. Use the browser's native download location for backups, and verify downloaded files are present before clearing any browser data.

## Maintenance & verification

Files: `core.js` (financial and backup rules), `app.js` (screens and persistence), `styles.css`, `index.html`, `server.cjs` (built-in Node HTTP server). Plain HTML/CSS/JavaScript was chosen to keep this MVP inspectable and dependency-free.

Run automated tests:

```sh
node --test tests/*.test.cjs
```

With the server running, open `http://127.0.0.1:8765/tests/browser.html` for UI acceptance checks. Tests use the separate `printledger-test-v1` storage key; they do not change the normal workspace. The browser may request permission for test backup downloads. Test source and the final verification report are included.
