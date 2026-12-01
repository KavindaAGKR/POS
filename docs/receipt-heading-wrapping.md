# Receipt fixed columns and headings

Receipt headings now wrap onto additional lines inside their own columns,
including Sinhala Price, Rate, Qty and Amount labels and long unspaced titles.
Headings center horizontally within each column and align at the bottom of the
header row. In fixed-column layouts, the body values also center, while Amount
and its heading align right. Other numeric columns have equal widths; Qty gets
25% extra width for fractional quantities. An enabled Unit column reserves 10%
of the table width. The designer, checkout preview and printed sale use the same
embedded renderer styles, including existing saved designs.

## Fixed-column items use two rows

The 58, 80 and 112 mm fixed-column item layouts now put each item name on its
own row spanning the full table width, followed by a row of Rate, Qty and Amount.
With **Show separate MRP column** enabled, the numeric header and row become
Price, Rate, Qty and Amount. The header has no item-name column, including when
an existing design has a custom item heading. This presentation change applies
to existing saved fixed layouts and new templates, in the designer preview,
checkout preview, sample print and saved-bill print.

An explicitly enabled Unit column stays beside Qty. Enabled row numbers prefix
the name, and HSN details stay in the name row. The item-level discount line is
omitted in fixed-column receipts, including when Saved is hidden. Each pair of rows
shares a table body marked to avoid a page break within the item. Saved
name-length limits still apply. Quantity totals remain aligned with Qty and
Amount stays last. Detailed, compact and sheet layouts retain their behavior.

The editor hides the unused item-heading and row-number-heading controls for
fixed layouts. Their saved values are preserved for switching back to other
layouts. MRP still defaults off and explicit saved choices are retained.

## Optional Saved column

In Receipt designer, select the Items block in a thermal fixed-column layout and
enable **Show Saved column**. It defaults off, independently of **Show separate
MRP column**, for each paper format. English headings become Rate, Qty, Saved,
Amount; with MRP displayed they become Price, Rate, Qty, Saved, Amount. The Sinhala
Saved heading is **වාසිය**. An enabled Unit column continues to follow Qty.

Saved is `(MRP - original Rate) * Qty + item discount total`, using the receipt's price
snapshots and rounding the combined result to two decimal places. Without an
item discount, MRP 18.50, Rate 12.00 and Qty 3 display
19.50; Qty 2.5 displays 16.25. It uses those prices even when the Price column is
hidden. Missing or invalid MRP/rate/quantity produces a blank cell; explicit zero
remains valid. A selling
rate above MRP displays a negative difference. It does not change sale totals,
discounts, payments or stock. It is derived during rendering and is never stored
as a separate sale amount. Saved headings use their own wording key, separate
from the existing "Saved." action/status message, including frozen document
wording for new sales.

Fixed item discounts are per unit, so an item discount of 50 on Qty 2 adds 100
to Saved. In the reported example, `(280 - 250) * 2 + 50 * 2` displays **160.00**;
Amount remains 400.00. Percentage discounts follow the existing tax/discount
calculation, and a populated fixed amount takes precedence if both discount
fields exist. Item discounts are included once; bill-level extra discounts are
not allocated across rows. The receipt's summary Discount remains unchanged.

The fixed-layout Rate column displays the discounted unit rate:
`original Rate - item discount total / Qty`. With MRP 280, original Rate 250,
discount 50 per unit and Qty 2, the receipt shows Price 280.00, Rate 200.00,
Saved 160.00 and Amount 400.00. Fixed/percentage and canonical grouped discounts
use the same line discount as Saved. Saved continues using the original rate
internally so the discount cannot be counted twice, and rounding is only applied
for display. The net Rate is shown even when Price or Saved is hidden. A zero or
invalid quantity retains the original rate rather than dividing by zero.
This Rate follow-up changes presentation only: it adds no persisted field or
setting, makes no write/delete, and requires no additional sync lane or backfill.
The existing sale snapshots and derived discount metadata are sufficient on web
and authorized tills, including offline rendering. Live printer and multi-till
reconnect behavior remain unverified.

Canonical receipt rows carry a derived `item_discount_total`, including explicit
zero, and combined rows sum that total. This prevents a following product from
inheriting a previous product's discount when several original sale lines merge.
Rows with differing discount terms remain separate. This is receipt metadata,
not a new persisted sale field; sale prices, discounts, identities and totals
are never rewritten. Detailed, compact and sheet layouts retain their existing
item-discount presentation.

The save response now returns the normalized design actually written. If a
server or an older client validator drops the selected Saved choice, the editor
keeps the unsaved draft, shows a save failure and permits retry; it cannot reset
the checkbox or falsely report success. Both enabling and disabling are checked.
Pay previews always use the freshly loaded branch design, even when a sale or
payment-only preview carries an older design. Prices/quantities still come from
the sale; historical sale data is not rewritten.

## Default footer while customization is paused

The paper designer's Show footer text switch, Footer text input, placeholder,
help text and edit handlers are commented out in the source, not deleted.
The optional document heading remains available. Receipts always display the
default footer across all paper formats while these controls are disabled,
including designs that previously hid or customized the footer.

Stored `showBranding` and `brandingText` values are retained by normalization and
unrelated design saves, so the customization can be restored later. This is a
requested presentation override, not a migration or a new persisted default.
It introduces no field, data write/delete, file, sync lane or Gateway/agent
change. The same rebuilt frontend must run on web and tills for consistent
offline preview/print output. Existing sync decisions and unverified live-device
delivery limitations below still apply.

## Sync review

The wrapping and two-row changes only affect presentation. Saved adds the boolean
`branches.receipt_designs.layouts[format].blocks[].showSaved`. The branch settings
API is authoritative for that choice, using the existing branch/license-filtered
write and a fresh `updated_date`; server normalization explicitly retains the
boolean. Unset/invalid flags normalize to false, explicit true/false survive
save/reopen, and unrelated settings saves leave receipt designs intact. Existing
sale snapshots supply MRP and Rate; current catalogue prices never replace them.

POS `api/src/sync/collections.json` already places branches in the tenant-global
lane and sales in the branch lane. These fields belong in those existing document
lanes, with no additional collection, command replay, file reference, identifier
or deletion path. Existing checkpoints, conflict and tombstone handling remain
unchanged. No migration/backfill is needed: older configurations stay opted out
and older sales without MRP show a blank Saved cell.

Web, the originating till and other authorized tills must display the same saved
toggle and derive Saved from the same sale prices. A till must retain and render
its saved design and sales offline; after reconnection the existing branch/sale
lanes must deliver changes without replaying sale/payment/stock commands.

The matching Gateway checkout and installed/bundled sync-agent configuration are
absent in this workspace. There are no new lane changes to supply, but Gateway
field filtering, installed-agent behavior, cloud-to-till/till-to-cloud/other-till
delivery, retries, duplicates, branch isolation and deletion delivery have not
been verified end to end. Local settings-write and classification tests do not
prove transport delivery. Upgrade API normalizers and wording catalogs together
with the frontend on every installation; an older API can discard the new flag
on a later design save. Fully close and reopen an already-running desktop app
after updating so its API reloads the receipt validator; a frontend rebuild or
page refresh alone does not reload Node's cached API modules. The desktop window's
close button only hides it: use the system-tray **Restart App** menu, or
**Quit Posnic** followed by reopening. Verify matching Gateway/agent configurations and the
intended installer before client rollout. No installer or deployment was made.
Existing MRP delivery limitations remain in `receipt-mrp-column.md`.

The item-discount follow-up reads existing `sales.items` quantities, saved MRP,
rates, item discount amounts/percentages and tax fields through the existing
branch-scoped sales lane. Its `item_discount_total` is derived for receipt
payloads, with no new collection, saved setting, business-data write/delete,
file, checkpoint or backfill. Existing print-job payloads stay in their existing
execution queue; they must not be replayed on other tills. Gateway/agent lane
changes are not required for this derived value. Web, origin and other authorized
tills must regenerate the same figures from the same synced sale, including
offline rendering; live reconnect/multi-device delivery remains unverified.
Ship the API and frontend together and use the tray's Restart App menu to reload
the desktop API before checking grouped or canonical receipts.

## Desktop runtime diagnosis

The reported Saved-only save failure was investigated against the live desktop
server on localhost. Its owning Electron process had started before the API
receipt validator was updated. The public dashboard bundle served by that same
process already contained the new frontend validator. The served bundle's actual
validator and the on-disk API validator were evaluated across both Saved/MRP
boolean states and all six formats: all 24 checks retained the flags. Saved and
MRP use the same boolean normalization and branch-design save path in that code.

The old running process must exit before its in-memory API modules are replaced.
Changing the UI or removing the response check cannot make an old validator
persist an unknown option. Confirm the desktop process has restarted, then
verify Save designs, reopening the Items block, and the New sale / Pay preview.
Until those live actions are exercised, source-level checks do not establish
that the user's active desktop session has loaded the fix.

During this diagnosis the old desktop process exited and a fresh process began
serving the local API. Its served dashboard bundle was checked again and
contained Saved validation. The user subsequently confirmed that Saved works
before requesting the item-discount follow-up. No database setting was changed
by the diagnostic checks.

## Local verification

Item-discount follow-up:

- Discounted Rate follow-up:
  `node --test --test-name-pattern='fixed receipts fold|canonical and combined|fixed layouts use|Pay preview and saved receipts' tests/receipt-designer.test.js tests/tender-receipt-preview.test.js`:
  4 passed. Checks discounted Rate alongside unchanged Saved/Amount, fixed and
  percentage discounts, populated discount pairs, tax bases, fractional and zero
  quantities, rounding, grouped/canonical-only lines, optional columns, previews
  and print submissions, and confirms that rendering never changes sale data.
- `node --test --test-name-pattern='fixed receipts fold|canonical and combined|fixed layouts use' tests/receipt-designer.test.js`:
  3 passed. Covers fixed/percentage discounts, both populated without double
  counting, fractional quantities, tax-inclusive percentage bases, MRP missing,
  Saved hidden, unchanged Amount/summary Discount, canonical-only rows and
  grouped rows, across thermal widths, previews and print submissions.
- `node --test tests/receipt-designer.test.js tests/tender-receipt-preview.test.js tests/receipt-page-layout.test.js tests/receipt-fast.test.js tests/one-place-decides-what-the-bill-carries.test.js tests/the-bill-adds-up.test.js tests/the-bill-reads-like-a-bill.test.js tests/sync-classification.test.js tests/windows-print-queue.test.js tests/windows-printer-discovery.test.js`:
  238 passed, 2 previously confirmed QR/footer failures. Includes checkout versus
  saved-receipt discount parity and the local Windows printer checks.
- API Jest (`api/jest.ci.config.js`, `--runInBand --runTestsByPath --forceExit`):
  `helpers/combine-bill-lines`, `utils/guest-bills`,
  `repositories/guest-bills-integration`, `repositories/the-bill-a-waiter-asked-for`,
  `utils/receipt-gst-components`: 49 passed. Covers derived discount totals,
  grouping isolation and existing guest/tax bill behavior.
- Frontend build, targeted API ESLint, attribution, packaging, catalog/syntax
  and whitespace checks passed. Physical printing and live multi-till delivery
  of the item-discount follow-up were not exercised.

Earlier Saved-column delivery:

- `node --test --test-name-pattern='Saved|long receipt headings|current saved branch' tests/receipt-designer.test.js tests/tender-receipt-preview.test.js`:
  7 passed, including Saved on/off with MRP on/off, per-format save/reopen and
  explicit opt-out, stripped-save-response retention/retry, current branch
  design precedence, older-format migration, quantity-based savings/rounding,
  zero/missing/invalid/negative differences, Sinhala wording, centered headings
  and body values with Amount right-aligned, equal numeric widths and wider Qty,
  aligned totals, and checkout/saved-bill parity.
- API Jest (`api/jest.ci.config.js`, `--runInBand --runTestsByPath --forceExit`),
  `tests/unit/models/setting.model.test.js` and
  `tests/unit/controllers/settings.controller.test.js`, and
  `tests/unit/a-setting-that-reaches-the-till.test.js`: 487 passed. Includes the
  actual settings-write shape for unset/true/false Saved, branch/license filters,
  `updated_date`, preservation across unrelated saves, and receipt payloads.
- `node --test --test-name-pattern='fixed layouts use|fixed layout editor' tests/receipt-designer.test.js`:
  2 passed. Covers both MRP states, all thermal widths, English/Sinhala,
  optional units/row numbers, two rows per item, escaped names, HSN/discounts,
  zero/missing MRP, fractional quantities, aligned totals, preview and desktop
  print submissions, and editor switching without losing saved headings.
- `node --test --test-name-pattern='long receipt headings' tests/receipt-designer.test.js`:
  passed for English, Sinhala and long unspaced/multiword headings across every
  format and layout, preview and saved rendering, optional columns, and documents
  submitted to the desktop print bridge. The regression fails with the original
  renderer from the Git index.
- `node --test tests/receipt-designer.test.js tests/tender-receipt-preview.test.js tests/document-wording-snapshot.test.js tests/receipt-page-layout.test.js tests/receipt-fast.test.js tests/sync-classification.test.js tests/windows-print-queue.test.js tests/windows-printer-discovery.test.js`:
  201 passed, 2 existing QR/footer failures. Both failures also reproduce with
  the original renderer from the Git index.
- `npm.cmd run prepare:frontend`, `npm.cmd run check:attribution`,
  `node scripts/build-wording-catalog.js --check`, targeted API ESLint,
  JavaScript syntax checks and `git diff --check`: passed.
  Targeted API ESLint reported 123 existing warnings and no errors.
- `node tests/tools/receipt-heading-wrap-proof.cjs`: real Chromium geometry and
  screen/print-media check added, but its local run timed out. Permission to
  retry outside the sandbox was declined. Browser geometry and PDF output are
  therefore unverified. No physical receipt was printed.
