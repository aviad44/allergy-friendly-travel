// node --experimental-strip-types scripts/test-netlify-usage.mjs
import assert from 'node:assert/strict';
import { assess, median, GIB } from '../supabase/functions/netlify-usage/assess.ts';

const start = new Date('2026-12-01T00:00:00Z');
const end = new Date('2026-12-31T00:00:00Z');
const day = (d) => new Date(start.getTime() + d * 864e5);
const INC = 100 * GIB;

// Quiet site, mid-period: ok.
let a = assess(3 * GIB, INC, start, end, day(15), 0.2 * GIB, 0.2 * GIB);
assert.equal(a.alert_level, 'ok'); assert.match(a.report_line, /^✅ .*תקין$/);
assert.match(a.report_line, /נוצלו 3\.0 מתוך 100 GB \(3%\)/);

// Scraper day: 4 GB vs a normal 0.2 GB -> warn, mentions bot.
a = assess(8 * GIB, INC, start, end, day(15), 4 * GIB, 0.2 * GIB);
assert.equal(a.alert_level, 'warn'); assert.match(a.alert_reason, /בוט/);

// 3x but tiny in absolute terms -> not an alert.
a = assess(1 * GIB, INC, start, end, day(15), 0.3 * GIB, 0.05 * GIB);
assert.equal(a.alert_level, 'ok');

// No baseline yet: only a 5 GB+ day alerts.
assert.equal(assess(1 * GIB, INC, start, end, day(2), 2 * GIB, null).alert_level, 'ok');
assert.equal(assess(6 * GIB, INC, start, end, day(2), 6 * GIB, null).alert_level, 'warn');

// Projection over the allowance -> critical.
a = assess(60 * GIB, INC, start, end, day(15), 1 * GIB, 1 * GIB);
assert.equal(a.alert_level, 'critical'); assert.match(a.report_line, /^🛑/);

// 70%+ projected -> warn; 90% used -> critical.
assert.equal(assess(40 * GIB, INC, start, end, day(15), null, null).alert_level, 'warn');
assert.equal(assess(91 * GIB, INC, start, end, day(29), null, null).alert_level, 'critical');

// Day 0 of a period doesn't divide by ~0.
a = assess(0.1 * GIB, INC, start, end, start, null, null);
assert.ok(Number.isFinite(a.projected_bytes)); assert.equal(a.alert_level, 'ok');

assert.equal(median([]), null); assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 4]), 2.5);
console.log('netlify-usage assess: all checks passed');
