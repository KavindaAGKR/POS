'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(path.join(__dirname, '../src/install-wizard.html'), 'utf8');

test('offline setup is the only first-run choice and pairing remains available', () => {
  const dom = new JSDOM(source), doc = dom.window.document;
  assert.equal(doc.getElementById('step0'), null);
  assert.equal(doc.getElementById('setupLaterBtn'), null);
  assert.equal(doc.getElementById('stepQuick').style.display, 'block');
  assert.equal(doc.getElementById('browserSignInBtn'), null);
  assert.equal(doc.getElementById('cloudSignupLink'), null);
  dom.window.close();
});
test('offline setup exposes no cloud authorization actions', () => {
  const dom = new JSDOM(source, { runScripts: 'outside-only' });
  assert.equal(dom.window.document.getElementById('stepCloud'), null);
  dom.window.close();
});
