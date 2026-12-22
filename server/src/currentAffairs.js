// MockMantra — current affairs: auto-fetch + 3-month freshness rule.
//
// Rules (22 Dec 2026):
//  1. Nothing older than 3 calendar months is ever shown (API filters by
//     date, and stored rows older than that are pruned).
//  2. New current affairs add themselves: the server fetches public RSS
//     feeds (no API key, no paid service) on startup and then every few
//     hours, stores headline + short summary + source label + source link,
//     and serves them. A failed fetch never crashes the app — the section
//     simply keeps whatever fresh items it already has.
//
// Review-before-publish note: the 21 Dec automation plan keeps human
// approval for exam papers / answer keys / MCQs, where a wrong key harms
// students. Current-affairs *notes* are different — the user explicitly
// asked for them to auto-add — so only the publisher's own headline and
// short feed summary are stored, always labelled with the source and a
// link to read the full report. No MCQ is auto-generated from these items.

import crypto from 'node:crypto';
import { db } from './db.js';
import { CURRENT_AFFAIRS } from './content.js';

export const CA_MAX_AGE_MONTHS = 3;
const REFRESH_EVERY_MS = Math.max(1, Number(process.env.CA_REFRESH_HOURS || 6)) * 3600000;

// Public RSS feeds (no key needed). Override with CA_FEEDS=url|Source|Tag,url|Source|Tag
const DEFAULT_FEEDS = [
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', source: 'The Hindu', tags: ['UPSC', 'State PCS', 'BPSC', 'SSC'] },
  { url: 'https://www.thehindu.com/business/Economy/feeder/default.rss', source: 'The Hindu', tags: ['Banking', 'UPSC', 'SSC', 'State PCS'] },
  { url: 'https://www.thehindu.com/sci-tech/science/feeder/default.rss', source: 'The Hindu', tags: ['UPSC', 'SSC', 'Railways', 'NEET', 'JEE'] },
  { url: 'https://www.thehindu.com/sport/feeder/default.rss', source: 'The Hindu', tags: ['SSC', 'Railways', 'Banking'] },
  { url: 'https://www.thehindu.com/news/international/feeder/default.rss', source: 'The Hindu', tags: ['UPSC', 'State PCS', 'BPSC'] }
];

function feeds() {
  const raw = process.env.CA_FEEDS;
  if (!raw) return DEFAULT_FEEDS;
  return raw.split(',').map((part) => {
    const [url, source, tag] = part.split('|').map((s) => (s || '').trim());
    return url ? { url, source: source || 'News feed', tags: tag ? [tag] : [] } : null;
  }).filter(Boolean);
}

db.exec(`
CREATE TABLE IF NOT EXISTS current_affairs_items (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  source TEXT NOT NULL,
  source_url TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ca_date ON current_affairs_items(date DESC);
`);

/** Oldest date (YYYY-MM-DD, IST) still allowed: today minus 3 calendar months. */
export function caCutoffDate(today = new Date()) {
  const ist = new Date(today.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  ist.setMonth(ist.getMonth() - CA_MAX_AGE_MONTHS);
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isFreshCaDate(dateStr, today = new Date()) {
  return typeof dateStr === 'string' && dateStr >= caCutoffDate(today);
}

// --- RSS parsing (tiny, dependency-free; tolerant of CDATA) ----------------
function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function tagValue(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}

export function parseRss(xml, feed) {
  const items = [];
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = tagValue(block, 'title');
    const link = tagValue(block, 'link');
    const pub = tagValue(block, 'pubDate');
    const when = pub ? new Date(pub) : null;
    if (!title || !when || Number.isNaN(when.getTime())) continue;
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(when);
    let summary = tagValue(block, 'description');
    if (summary.length > 300) summary = `${summary.slice(0, 297).trimEnd()}…`;
    items.push({
      id: crypto.createHash('sha1').update(link || title).digest('hex'),
      date, title, summary: summary || title,
      source: feed.source, sourceUrl: link || null, tags: feed.tags || []
    });
  }
  return items;
}

// Exam-relevance filter: prefer items about schemes, institutions, awards,
// sports results, science, economy — the things actually asked in exams.
const RELEVANT = [
  'scheme', 'yojana', 'rbi', 'reserve bank', 'isro', 'nasa', 'satellite', 'launch',
  'award', 'prize', 'medal', 'champion', 'wins', 'won', 'title', 'cup', 'olympic',
  'summit', 'agreement', 'appointed', 'appointment', 'elected', 'gdp', 'inflation',
  'budget', 'railway', 'metro', 'highway', 'supreme court', 'constitution',
  'census', 'population', 'mission', 'inaugurat', 'foundation stone', 'ranking',
  'index', 'report', 'survey', 'exports', 'imports', 'monsoon', 'cyclone',
  'world heritage', 'unesco', 'g20', 'brics', 'sco ', 'asean', 'nobel'
];
const IRRELEVANT = [
  'murder', 'killed in', 'arrested', 'rape', 'suicide', 'accident', 'fire breaks',
  'takes dig', 'slams', 'hits out', 'row over', 'controversy', 'viral video'
];

export function relevanceScore(item) {
  const text = `${item.title} ${item.summary}`.toLowerCase();
  let score = 0;
  for (const k of RELEVANT) if (text.includes(k)) score += 2;
  for (const k of IRRELEVANT) if (text.includes(k)) score -= 3;
  return score;
}

let lastRefreshAttempt = 0;
let refreshing = null;

/**
 * Fetch all feeds and store fresh, exam-relevant items. Never throws.
 * Returns { added, kept, pruned, errors }.
 */
export async function refreshCurrentAffairs({ force = false } = {}) {
  if (!force && Date.now() - lastRefreshAttempt < REFRESH_EVERY_MS) {
    return { added: 0, kept: 0, pruned: 0, errors: 0, skipped: true };
  }
  if (refreshing) return refreshing;
  lastRefreshAttempt = Date.now();
  refreshing = (async () => {
    const cutoff = caCutoffDate();
    let added = 0; let errors = 0;
    const insert = db.prepare(
      `INSERT OR IGNORE INTO current_affairs_items (id, date, title, summary, source, source_url, tags_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const feed of feeds()) {
      try {
        const res = await fetch(feed.url, {
          headers: { 'user-agent': 'MockMantra/1.0 (current affairs reader)' },
          signal: AbortSignal.timeout(10000)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const xml = await res.text();
        const items = parseRss(xml, feed)
          .filter((i) => i.date >= cutoff)
          .map((i) => ({ ...i, score: relevanceScore(i) }))
          .filter((i) => i.score > 0)
          .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
          .slice(0, 12);
        for (const i of items) {
          const info = insert.run(i.id, i.date, i.title, i.summary, i.source, i.sourceUrl, JSON.stringify(i.tags));
          if (info.changes) added++;
        }
      } catch (e) {
        errors++;
        console.error('[current-affairs] feed failed:', feed.url, e.message);
      }
    }
    const pruned = db.prepare('DELETE FROM current_affairs_items WHERE date < ?').run(cutoff).changes;
    const kept = db.prepare('SELECT COUNT(*) AS c FROM current_affairs_items').get().c;
    if (added || pruned) console.log(`[current-affairs] refresh: +${added} new, ${kept} stored, ${pruned} expired`);
    return { added, kept, pruned, errors, skipped: false };
  })().finally(() => { refreshing = null; });
  return refreshing;
}

/** Start background auto-refresh: once at boot, then on an interval. */
export function startCurrentAffairsScheduler() {
  if (process.env.CA_AUTO_FETCH === 'false') return;
  refreshCurrentAffairs({ force: true }).catch(() => {});
  const timer = setInterval(() => refreshCurrentAffairs().catch(() => {}), REFRESH_EVERY_MS);
  timer.unref?.();
}

/**
 * Fresh items for the API: auto-fetched rows + curated notes, both filtered
 * to the last 3 months, newest first. Triggers a background refresh when
 * the store is empty so the section does not stay blank after a deploy.
 */
export function getFreshCurrentAffairs(tag = '') {
  const cutoff = caCutoffDate();
  const rows = db.prepare(
    'SELECT * FROM current_affairs_items WHERE date >= ? ORDER BY date DESC, created_at DESC LIMIT 120'
  ).all(cutoff);
  if (rows.length === 0) refreshCurrentAffairs().catch(() => {});

  const seen = new Set();
  const items = [];
  const push = (item) => {
    const key = item.title.toLowerCase().slice(0, 80);
    if (seen.has(key)) return;
    if (tag && !(item.tags || []).includes(tag)) return;
    seen.add(key);
    items.push(item);
  };
  for (const r of rows) {
    push({
      date: r.date, title: r.title, summary: r.summary,
      source: r.source, sourceUrl: r.source_url,
      tags: JSON.parse(r.tags_json || '[]'), auto: true
    });
  }
  for (const c of CURRENT_AFFAIRS) {
    if (c.date >= cutoff) push({ ...c, source: 'MockMantra notes', sourceUrl: null, auto: false });
  }
  items.sort((a, b) => b.date.localeCompare(a.date));
  return items.slice(0, 60);
}
