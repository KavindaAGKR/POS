'use strict';

// Real Chromium layout in screen and print media. Never submits a printer job.
// Run: node tests/tools/receipt-heading-wrap-proof.cjs (requires API dependencies).
const assert = require('node:assert/strict');
const path = require('node:path');
const puppeteer = require('../../api/node_modules/puppeteer');
const root = path.join(__dirname, '../..');

async function main() {
  const browser = await puppeteer.launch({ headless: true });
  let passed = 0;
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ path: require.resolve('jquery') });
    await page.evaluate(() => {
      window.PosnicPro = {
        escapeHtml: value => window.$('<i>').text(value).html(),
        local: { get: () => '' }, i18n: { t: (_key, fallback) => fallback },
      };
    });
    for (const file of ['api/src/helpers/sale-payment-summary.js', 'api/src/helpers/receipt-design.js',
      'src/receipt-page-layout.js', 'frontend/static/script/js/core/receipt-designer.js']) {
      await page.addScriptTag({ path: path.join(root, file) });
    }
    const documents = await page.evaluate(() => {
      const engine = PosnicPro.receiptDesigner;
      const locales = {
        en: {},
        si: { 'Item name': 'අයිතමයේ නම', Price: 'සදහන් මිල', Rate: 'අපේ මිල', Qty: 'ප්‍රමාණය', Amount: 'එකතුව' },
        long: { 'Item name': 'VeryLongItemHeadingWithoutSpaces', Price: 'Recommended retail price', Rate: 'Our selling price', Qty: 'QuantityPurchased', Amount: 'Total payable amount' },
      };
      const documents = [];
      for (const [locale, words] of Object.entries(locales)) {
        PosnicPro.receiptDesignLabel = value => words[value] || value;
        for (const format of Object.keys(PosnicReceiptDesign.formats)) {
          for (const showMrp of [false, true]) for (const extras of [false, true]) {
            const design = engine.defaults({});
            const items = design.layouts[format].blocks.find(block => block.type === 'items');
            Object.assign(items, { showMrp, showUnit: extras, showRowNumbers: extras, rowNumberLabel: 'SerialNumber' });
            design.layouts[format].blocks = [items];
            const sale = { receipt_designs: design, items: [{ item_name: 'Tea', item_quantity: 2, item_price: 12, mrp_price: 15, total_amount: 24 }] };
            documents.push({ locale, format, showMrp, extras, html: engine.render(sale, format, false) });
          }
        }
      }
      return documents;
    });
    for (const media of ['screen', 'print']) {
      await page.emulateMediaType(media);
      for (const document of documents) {
        await page.evaluate(html => { window.document.body.innerHTML = html; }, document.html);
        const result = await page.evaluate(async () => {
          await document.fonts.ready;
          const headings = [...document.querySelectorAll('thead th')];
          return headings.map(cell => {
            const range = document.createRange();
            range.selectNodeContents(cell);
            const bounds = cell.getBoundingClientRect();
            const lines = [...range.getClientRects()];
            return {
              text: cell.textContent, whiteSpace: getComputedStyle(cell).whiteSpace,
              contained: lines.every(line => line.left >= bounds.left - 1 && line.right <= bounds.right + 1
                && line.top >= bounds.top - 1 && line.bottom <= bounds.bottom + 1),
              lines: new Set(lines.map(line => line.top)).size,
            };
          });
        });
        for (const heading of result) {
          const context = JSON.stringify({ media, ...document, html: undefined, heading });
          assert.equal(heading.whiteSpace, 'normal', context);
          assert.equal(heading.contained, true, context);
        }
        if (document.format === '58' && document.locale !== 'en') {
          assert.ok(result.some(heading => heading.lines > 1), 'Narrow receipt must wrap long headings');
        }
        passed++;
      }
      // Also exercise Chromium's PDF printing, without a physical printer.
      const pdf = await page.pdf({ preferCSSPageSize: true });
      assert.ok(pdf.length > 1000);
    }
    console.log(`${passed} receipt layouts passed: heading text stays inside its cells in screen and print media; PDF rendering passed.`);
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
