import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated DB so tests never touch real data. Must be set before importing
// modules that open the database.
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ca-')), 'test.db');
process.env.CA_AUTO_FETCH = 'false';

const ca = await import('../src/currentAffairs.js');

test('3-month cutoff: older items are not fresh', () => {
  const today = new Date('2026-12-22T10:00:00+05:30');
  assert.equal(ca.caCutoffDate(today), '2026-09-22');
  assert.equal(ca.isFreshCaDate('2026-12-01', today), true);
  assert.equal(ca.isFreshCaDate('2026-09-22', today), true);
  assert.equal(ca.isFreshCaDate('2025-11-20', today), false); // old curated data
});

test('RSS parsing extracts date, title, summary, source', () => {
  const xml = `<rss><channel>
    <item><title><![CDATA[ISRO launches new satellite]]></title>
    <description><![CDATA[A new earth observation satellite was launched today.]]></description>
    <link><![CDATA[https://example.com/a]]></link>
    <pubDate><![CDATA[Tue, 22 Dec 2026 10:00:00 +0530]]></pubDate></item>
    <item><title>No date item</title><link>https://example.com/b</link></item>
  </channel></rss>`;
  const items = ca.parseRss(xml, { source: 'Test Source', tags: ['SSC'] });
  assert.equal(items.length, 1);
  assert.equal(items[0].date, '2026-12-22');
  assert.equal(items[0].source, 'Test Source');
  assert.ok(ca.relevanceScore(items[0]) > 0);
});

test('fresh list excludes curated items older than 3 months', () => {
  const items = ca.getFreshCurrentAffairs();
  const cutoff = ca.caCutoffDate();
  assert.ok(items.every((i) => i.date >= cutoff));
});
