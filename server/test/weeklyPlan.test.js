import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyPlan, rankFocusAreas, weekStartOf } from '../src/weeklyPlan.js';

const pool = Array.from({ length: 20 }, (_, i) => ({ subject: 'Maths', topic: `Topic ${i + 1}` }));

test('weekStartOf returns Monday', () => {
  assert.equal(weekStartOf('2026-12-22'), '2026-12-21'); // Tuesday -> Monday
  assert.equal(weekStartOf('2026-12-27'), '2026-12-21'); // Sunday -> same Monday
});

test('weakest topics rank first and get the most slots', () => {
  const stats = [
    { subject: 'Maths', topic: 'Percentage', attempted: 20, wrong: 15, weightedAttempted: 20, weightedWrong: 15 },
    { subject: 'Maths', topic: 'Ratio', attempted: 20, wrong: 4, weightedAttempted: 20, weightedWrong: 4 },
    { subject: 'English', topic: 'Synonyms', attempted: 10, wrong: 6, weightedAttempted: 10, weightedWrong: 6 }
  ];
  const focus = rankFocusAreas(stats);
  assert.equal(focus[0].topic, 'Percentage');
  assert.equal(focus[0].accuracy, 25);
  const plan = buildWeeklyPlan({ examId: 'ssc-cgl', todayStr: '2026-12-22', focusAreas: focus, rotationPool: pool });
  const slots = plan.days.filter((d) => d.focus[0] === 'Percentage').length;
  assert.ok(slots >= 3, `weakest topic should get >=3 slots, got ${slots}`);
  assert.equal(plan.personalized, true);
  assert.equal(plan.days.length, 7);
});

test('plan changes when weak topics change', () => {
  const a = buildWeeklyPlan({
    examId: 'ssc-cgl', todayStr: '2026-12-22', rotationPool: pool,
    focusAreas: rankFocusAreas([{ subject: 'Maths', topic: 'Percentage', attempted: 20, wrong: 15 }])
  });
  const b = buildWeeklyPlan({
    examId: 'ssc-cgl', todayStr: '2026-12-29', rotationPool: pool,
    focusAreas: rankFocusAreas([{ subject: 'English', topic: 'Synonyms', attempted: 20, wrong: 15 }])
  });
  assert.notDeepEqual(a.days.map((d) => d.tasks), b.days.map((d) => d.tasks));
  assert.equal(b.focusAreas[0].topic, 'Synonyms');
});

test('no-data plan rotates week to week (never identical)', () => {
  const w1 = buildWeeklyPlan({ examId: 'rrb-alp', todayStr: '2026-12-22', focusAreas: [], rotationPool: pool });
  const w2 = buildWeeklyPlan({ examId: 'rrb-alp', todayStr: '2026-12-29', focusAreas: [], rotationPool: pool });
  assert.equal(w1.personalized, false);
  assert.notDeepEqual(w1.days.map((d) => d.tasks), w2.days.map((d) => d.tasks));
});
