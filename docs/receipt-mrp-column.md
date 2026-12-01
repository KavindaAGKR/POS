# Receipt MRP column

In Receipt designer, select Items and enable **Show separate MRP column** beside
the Unit switch. It defaults off, independently for each paper format. The
heading is **Price** in English and **සදහන් මිල** in Sinhala. MRP appears after
the item name; selling rate, quantity and payable amount keep their meanings.
The switch works with all item layouts and with Unit and row numbers enabled.

New sales snapshot catalogue `mrp_price` separately from selling price, including
selling-unit conversion. Editing a sale preserves its saved MRP. Canonical
receipt lines carry the snapshot, and lines with different MRPs cannot combine.
Older sales without a snapshot show a blank MRP cell; there is no historical
backfill from today's catalogue. Explicit zero prints as `0.00`.

The Pay / sale-summary preview reads each cart row's `_receiptMrp` snapshot,
the same value used in the sale payload. It must carry this as `mrp_price` in
its separately assembled item list. Omitting that mapping produced a Price
heading with empty cells despite the designer sample showing values.
Explicit zero and missing snapshots retain their meanings; selling-price
overrides do not replace MRP.

## Sync review and rollout

The persisted setting is `branches.receipt_designs.layouts[format].blocks[].showMrp`.
MRP is read from branch-authorized catalogue items and saved as
`sales.items[].mrp_price`. The sale-writing API is authoritative for that sale's
snapshot. The branch-setting write retains its existing branch/license filter
and `updated_date` stamp. Existing branch and sale identifiers, checkpoints,
conflict handling, and recycle-bin deletion behavior are unchanged. There are
no new images or other file references.

The checkout-preview correction only reads the existing per-row cart snapshot;
it adds no persisted field or write/delete path and requires no additional
Gateway or agent change. The saved-bill and synchronization behavior below
continues to apply. It does not provide new live-device sync evidence.

POS `api/src/sync/collections.json` already classifies `branches` as global
within the tenant, and `sales` and `items` as branch-scoped. These fields belong
in those existing document lanes; no additional collection lane is introduced.
The originating till must retain changes offline. After reconnection, the web
and other authorized tills must receive the branch design and sale snapshots
through those lanes, without recalculating historic MRP or replaying a sale.

The matching Gateway checkout and `builds/sync-agent/sync-config.json` are absent
in this workspace. Gateway transport filtering, installed-agent configuration,
cloud-to-till/till-to-cloud/other-till delivery, retries, duplicates, deletion
delivery, branch isolation and reconnect behavior have **not** been verified
end to end. Passing local classification checks is not delivery evidence.
Deploy the API and frontend together so normalization preserves the toggle and
sale writers retain MRP. Verify the matching Gateway/agent lanes and intended
installer together before client rollout; no installer was produced here.

## Local verification

Checkout-preview follow-up:

- `node --test tests/tender-receipt-preview.test.js tests/sale-payment-breakdown.test.js`:
  43 passed, including the displayed Pay preview, correct item/MRP pairing,
  all designed paper formats, saved bill parity, zero and missing MRP.
- `node --test --test-name-pattern='MRP' tests/receipt-designer.test.js`: 2 passed.
- Frontend build, syntax, whitespace and attribution checks passed. No physical
  receipt was printed for this correction.

Initial MRP delivery:

- `node --test --test-name-pattern='MRP' tests/receipt-designer.test.js`: 2 passed;
  covers every paper size/layout, Unit/row-number combinations, widths, totals,
  saved settings, English/Sinhala headings, missing MRP, zero and canonical lines.
- API Jest (`api/jest.ci.config.js`, `--runInBand --runTestsByPath --forceExit`):
  `sales.helper`, `combine-bill-lines`, `sale.model`, and `sale.service` suites:
  384 passed. `sale.repository` and the updated `sale.service` suites: 323 passed.
  Covers MRP persistence, edits, selling units and online-order snapshots.
- `node --test tests/receipt-designer.test.js tests/document-wording-snapshot.test.js tests/tender-receipt-preview.test.js tests/sale-payment-breakdown.test.js`:
  124 passed, 2 existing QR/footer failures. Both failures were reproduced using
  the pre-change renderer/editor from the Git index.
- `node --test tests/escpos-receipt.test.js tests/receipt-fast.test.js tests/receipt-page-layout.test.js tests/sale-line-row-edit.test.js tests/sync-classification.test.js tests/windows-print-queue.test.js tests/windows-printer-discovery.test.js`:
  85 passed on Windows. No physical receipt was printed.
- Targeted API ESLint: no errors; 132 existing warnings.
- `npm.cmd run prepare:frontend`, `node scripts/check-packaged-modules.js`,
  `node scripts/build-wording-catalog.js --check`, JavaScript syntax checks,
  `git diff --check`, and `npm.cmd run check:attribution`: passed. The frontend
  build reports existing Sass deprecation warnings.
