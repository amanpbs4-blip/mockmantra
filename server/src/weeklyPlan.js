// MockMantra — personalized weekly (7-day) study plan.
//
// Rule (22 Dec 2026): the plan must NOT be the same every week. It is built
// from the student's own performance — topic-wise accuracy across attempts,
// with recent attempts weighted more — so the weakest topics get the most
// practice slots. When a student's weak topics change, the plan changes.
// When there is too little data to judge weakness, topics rotate by week
// (deterministic week-seeded rotation over the exam's topic pool) so two
// consecutive weeks still differ instead of repeating one fixed template.

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle(list, seedStr) {
  const arr = [...list];
  let s = hashSeed(seedStr) || 1;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Monday (YYYY-MM-DD) of the week containing dateStr (YYYY-MM-DD). */
export function weekStartOf(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dow = d.getUTCDay(); // 0 Sun … 6 Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Rank focus areas from topic stats.
 * stats: [{ subject, topic, attempted, wrong, weightedAttempted, weightedWrong }]
 * Weakness score = weighted wrong-rate, boosted by sample size so a topic
 * with 1/1 wrong does not outrank a topic with 18/30 wrong.
 */
export function rankFocusAreas(stats, limit = 5) {
  return stats
    .filter((s) => s.attempted >= 2 && s.wrong > 0)
    .map((s) => {
      const wAtt = s.weightedAttempted ?? s.attempted;
      const wWrong = s.weightedWrong ?? s.wrong;
      const wrongRate = wAtt ? wWrong / wAtt : 0;
      const confidence = Math.min(1, s.attempted / 12);
      return {
        subject: s.subject,
        topic: s.topic,
        attempted: s.attempted,
        wrong: s.wrong,
        accuracy: Math.round(((s.attempted - s.wrong) / s.attempted) * 1000) / 10,
        weakness: Math.round(wrongRate * (0.55 + 0.45 * confidence) * 1000) / 1000,
        basedOn: 'performance'
      };
    })
    .sort((a, b) => b.weakness - a.weakness || b.wrong - a.wrong || b.attempted - a.attempted)
    .slice(0, limit);
}

const TASK_TEMPLATES = [
  (f) => `15-question adaptive practice on ${f.topic} (${f.subject})`,
  (f) => `Topic quiz: ${f.topic} — note every wrong answer's reason`,
  (f) => `Revise ${f.topic} concepts, then 10 practice questions`,
  (f) => `Timed 15-question drill on ${f.topic} (${f.subject})`,
  (f) => `Re-attempt your wrong ${f.topic} questions from recent tests`
];
const SUPPORT_TASKS = [
  'Daily Quiz (10 questions)',
  'Revise yesterday’s wrong questions and their solutions',
  'Read solutions of all wrong answers from your last test',
  'Revise bookmarked questions',
  'Current affairs: read today’s updates (last 3 months only)'
];

/**
 * Build the 7-day plan for the week containing `todayStr`.
 * - focusAreas: ranked weak topics (may be empty for a new student)
 * - rotationPool: [{subject, topic}] used to fill slots when data is thin;
 *   order rotates every week so the plan is never identical week to week.
 * Slot allocation: weakest topic gets 3 practice slots, 2nd gets 2, 3rd/4th
 * get 1 each across the week (plus mock + review days). Task wording also
 * rotates by week so even an unchanged weak list does not read identically.
 */
export function buildWeeklyPlan({ examId, todayStr, focusAreas = [], rotationPool = [], avgAccuracy = null }) {
  const weekStart = weekStartOf(todayStr);
  const weekSeed = `${examId}:${weekStart}`;

  // Fill focus list up to 4 from the rotating pool (excluding already-picked).
  const picked = [...focusAreas];
  const pickedKeys = new Set(picked.map((f) => `${f.subject}|||${f.topic}`));
  const rotated = seededShuffle(
    rotationPool.filter((p) => !pickedKeys.has(`${p.subject}|||${p.topic}`)),
    weekSeed
  );
  for (const p of rotated) {
    if (picked.length >= 4) break;
    picked.push({ subject: p.subject, topic: p.topic, attempted: 0, wrong: 0, accuracy: null, basedOn: 'rotation' });
  }

  // Practice slots per day (Mon..Sun): weak topics weighted, Sat mock, Sun review.
  const slotPlan = [0, 1, 0, 2, 1, 0, 3]; // index into picked[]
  const templateOffset = hashSeed(weekSeed) % TASK_TEMPLATES.length;
  const supportOffset = hashSeed(`${weekSeed}:support`) % SUPPORT_TASKS.length;

  const days = slotPlan.map((slot, i) => {
    const date = addDays(weekStart, i);
    const focus = picked[slot] || picked[0] || null;
    const tasks = [];
    if (i === 5) {
      tasks.push('Full mock test (timed) — exam conditions, no pauses');
      if (focus) tasks.push(TASK_TEMPLATES[(templateOffset + i) % TASK_TEMPLATES.length](focus));
    } else if (i === 6) {
      tasks.push('Full mock test (timed) + weekly review');
      tasks.push('Check Progress: score trend, and whether this week’s focus topics improved');
    } else if (focus) {
      tasks.push(TASK_TEMPLATES[(templateOffset + i) % TASK_TEMPLATES.length](focus));
      tasks.push(SUPPORT_TASKS[(supportOffset + i) % SUPPORT_TASKS.length]);
    } else {
      tasks.push('Take a full mock test so your weak topics can be identified');
      tasks.push(SUPPORT_TASKS[(supportOffset + i) % SUPPORT_TASKS.length]);
    }
    return {
      day: i + 1,
      date,
      isToday: date === todayStr,
      focus: focus ? [focus.topic] : [],
      focusSubject: focus ? focus.subject : null,
      tasks
    };
  });

  return {
    generatedAt: todayStr,
    weekStart,
    weekEnd: addDays(weekStart, 6),
    exam: examId,
    // Weak topics actually measured from attempts (for the UI "Focus areas").
    focusAreas: focusAreas.map((f) => ({
      subject: f.subject, topic: f.topic, accuracy: f.accuracy,
      attempted: f.attempted, wrong: f.wrong
    })),
    weakestTopics: picked.map((f) => f.topic),
    personalized: focusAreas.length > 0,
    avgAccuracy,
    days
  };
}
