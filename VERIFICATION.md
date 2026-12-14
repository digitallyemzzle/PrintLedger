# Verification report

## Passed

- Node.js 24.21.0 syntax checks: app.js, core.js, server.cjs.
- Automated tests: **6 passed, 0 failed** (`node --test tests/core.test.cjs tests/server.test.cjs`).
- Full real-browser acceptance suite: **31 assertions passed, 0 failed** (`tests/browser.html`).
- Desktop viewport checked at 1440 × 1000: no horizontal page overflow.
- Mobile viewport checked at 390 × 844: all four screens have document width 390, with no horizontal page overflow. Wide sales tables scroll inside their own container.

## Acceptance criteria

| Requirement | Verified result |
|---|---|
| Cost 100, markup 30% | 130.00 |
| Cost 100, target margin 30% | 142.86 |
| Duplex, 3 copies × 5 pages | 9 sheets, 15 printed sides |
| Historical cost retention | Linked service was edited and deleted; original sale still held cost 100 |
| Dashboard date totals | Inclusive custom ranges included matching sales and overhead, excluded out-of-range sales |
| Refresh persistence | Saved sale remained after iframe app reload |

## Browser coverage

The full suite covers boot, markup and margin quotes, invalid-margin save prevention, sale snapshots, settings changes, overhead totals, editing sales without duplication, refresh persistence, confirmed sale deletion, empty states, validated and rejected restores, custom service creation, linked-service history, cancelled and confirmed service deletion, custom-date inclusion and exclusion, overhead edits and deletions, opening sales whose services were removed, below-cost warnings, cancelled sale edits, decimal quantities, duplex sheet/side counts, exact JSON export contents, export/restore roundtrip, and the pre-restore recovery backup request.

Tests use `printledger-test-v1`, separate from the normal `printledger-v1` business workspace. Sample records were used only in that isolated browser test workspace.

## Server coverage

The local Node server was actually started by the automated test. Tests verified app and core asset responses, response security headers, refusal to serve unlisted files, and refusal of POST requests. No external packages are required.

## Limitations

- Layout screenshots were captured. The image-analysis service failed during visual inspection, so pixel-level visual review is not claimed; responsive document widths were measured in a real browser.
- Native backup download completion was not independently verified in the user's downloads folder. Export payload contents and restore roundtrip were verified; ensure your browser actually saves exported files.
- The Windows .cmd launcher was not double-click-tested. Its underlying Node server command was exercised by automated tests.
- Single-owner browser storage is not a multi-user database and has no automatic cloud backup. Use one editing tab and export backups regularly.
- No real customer records, deployment, package installation, or Hermes configuration changes were involved.

## Repeat

Run `node --test tests/core.test.cjs tests/server.test.cjs` in this folder. Start `node server.cjs`, then open `http://127.0.0.1:8765/tests/browser.html` to run the browser suite. That suite uses isolated test storage and may request permission for backup downloads.
