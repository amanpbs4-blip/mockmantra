// MockMantra — exam catalogue (single source of truth).
// Subject counts sum to totalQ and follow the real exam patterns
// (CBT-1 / Tier-1 / Prelims patterns). Durations in minutes.
// marksPerQ / negativeMark follow the real marking schemes.

export const EXAMS = [
  {
    id: 'jee-main', name: 'JEE Main', category: 'JEE',
    totalQ: 75, durationMin: 180, marksPerQ: 4, negativeMark: 1, totalMarks: 300,
    subjects: [
      { name: 'Physics', count: 25 },
      { name: 'Chemistry', count: 25 },
      { name: 'Mathematics', count: 25 }
    ]
  },
  {
    id: 'jee-advanced', name: 'JEE Advanced', category: 'JEE',
    totalQ: 51, durationMin: 180, marksPerQ: 3, negativeMark: 1, totalMarks: 153,
    subjects: [
      { name: 'Physics', count: 17 },
      { name: 'Chemistry', count: 17 },
      { name: 'Mathematics', count: 17 }
    ]
  },
  {
    id: 'neet', name: 'NEET UG', category: 'NEET',
    totalQ: 180, durationMin: 180, marksPerQ: 4, negativeMark: 1, totalMarks: 720,
    subjects: [
      { name: 'Physics', count: 45 },
      { name: 'Chemistry', count: 45 },
      { name: 'Botany', count: 45 },
      { name: 'Zoology', count: 45 }
    ]
  },
  {
    id: 'rrb-alp', name: 'RRB ALP', category: 'Railways',
    totalQ: 75, durationMin: 60, marksPerQ: 1, negativeMark: 1 / 3, totalMarks: 75,
    subjects: [
      { name: 'Mathematics', count: 20 },
      { name: 'General Intelligence & Reasoning', count: 25 },
      { name: 'General Science', count: 20 },
      { name: 'General Awareness', count: 10 }
    ]
  },
  {
    id: 'rrb-ntpc', name: 'RRB NTPC', category: 'Railways',
    totalQ: 100, durationMin: 90, marksPerQ: 1, negativeMark: 1 / 3, totalMarks: 100,
    subjects: [
      { name: 'Mathematics', count: 30 },
      { name: 'General Intelligence & Reasoning', count: 30 },
      { name: 'General Awareness', count: 40 }
    ]
  },
  {
    id: 'rrb-je', name: 'RRB JE', category: 'Railways',
    totalQ: 100, durationMin: 90, marksPerQ: 1, negativeMark: 1 / 3, totalMarks: 100,
    subjects: [
      { name: 'Mathematics', count: 30 },
      { name: 'General Intelligence & Reasoning', count: 25 },
      { name: 'General Awareness', count: 15 },
      { name: 'General Science', count: 30 }
    ]
  },
  {
    id: 'rrb-group-d', name: 'RRB Group D', category: 'Railways',
    totalQ: 100, durationMin: 90, marksPerQ: 1, negativeMark: 1 / 3, totalMarks: 100,
    subjects: [
      { name: 'Mathematics', count: 25 },
      { name: 'General Intelligence & Reasoning', count: 30 },
      { name: 'General Science', count: 25 },
      { name: 'General Awareness', count: 20 }
    ]
  },
  {
    id: 'ssc-cgl', name: 'SSC CGL', category: 'SSC',
    totalQ: 100, durationMin: 60, marksPerQ: 2, negativeMark: 0.5, totalMarks: 200,
    subjects: [
      { name: 'Quantitative Aptitude', count: 25 },
      { name: 'General Intelligence & Reasoning', count: 25 },
      { name: 'General Awareness', count: 25 },
      { name: 'English Comprehension', count: 25 }
    ]
  },
  {
    id: 'ssc-chsl', name: 'SSC CHSL', category: 'SSC',
    totalQ: 100, durationMin: 60, marksPerQ: 2, negativeMark: 0.5, totalMarks: 200,
    subjects: [
      { name: 'Quantitative Aptitude', count: 25 },
      { name: 'General Intelligence & Reasoning', count: 25 },
      { name: 'General Awareness', count: 25 },
      { name: 'English Language', count: 25 }
    ]
  },
  {
    id: 'ssc-gd', name: 'SSC GD', category: 'SSC',
    totalQ: 80, durationMin: 60, marksPerQ: 2, negativeMark: 0, totalMarks: 160,
    subjects: [
      { name: 'General Intelligence & Reasoning', count: 20 },
      { name: 'General Knowledge & Awareness', count: 20 },
      { name: 'Elementary Mathematics', count: 20 },
      { name: 'English Language', count: 20 }
    ]
  },
  {
    id: 'ssc-mts', name: 'SSC MTS', category: 'SSC',
    totalQ: 90, durationMin: 90, marksPerQ: 3, negativeMark: 0, totalMarks: 270,
    subjects: [
      { name: 'Numerical & Mathematical Ability', count: 30 },
      { name: 'Reasoning Ability & Problem Solving', count: 30 },
      { name: 'General Awareness', count: 15 },
      { name: 'English Language', count: 15 }
    ]
  },
  {
    id: 'ibps-po', name: 'IBPS PO', category: 'Banking',
    totalQ: 100, durationMin: 60, marksPerQ: 1, negativeMark: 0.25, totalMarks: 100,
    subjects: [
      { name: 'Quantitative Aptitude', count: 35 },
      { name: 'Reasoning Ability', count: 35 },
      { name: 'English Language', count: 30 }
    ]
  },
  {
    id: 'ibps-clerk', name: 'IBPS Clerk', category: 'Banking',
    totalQ: 100, durationMin: 60, marksPerQ: 1, negativeMark: 0.25, totalMarks: 100,
    subjects: [
      { name: 'Quantitative Aptitude', count: 35 },
      { name: 'Reasoning Ability', count: 35 },
      { name: 'English Language', count: 30 }
    ]
  },
  {
    id: 'sbi-po', name: 'SBI PO', category: 'Banking',
    totalQ: 100, durationMin: 60, marksPerQ: 1, negativeMark: 0.25, totalMarks: 100,
    subjects: [
      { name: 'Quantitative Aptitude', count: 35 },
      { name: 'Reasoning Ability', count: 35 },
      { name: 'English Language', count: 30 }
    ]
  },
  {
    id: 'sbi-clerk', name: 'SBI Clerk', category: 'Banking',
    totalQ: 100, durationMin: 60, marksPerQ: 1, negativeMark: 0.25, totalMarks: 100,
    subjects: [
      { name: 'Quantitative Aptitude', count: 35 },
      { name: 'Reasoning Ability', count: 35 },
      { name: 'English Language', count: 30 }
    ]
  },
  {
    id: 'rbi-assistant', name: 'RBI Assistant', category: 'Banking',
    totalQ: 100, durationMin: 60, marksPerQ: 1, negativeMark: 0.25, totalMarks: 100,
    subjects: [
      { name: 'Quantitative Aptitude', count: 35 },
      { name: 'Reasoning Ability', count: 35 },
      { name: 'English Language', count: 30 }
    ]
  },
  {
    id: 'upsc-prelims', name: 'UPSC Prelims (GS Paper I)', category: 'UPSC',
    totalQ: 100, durationMin: 120, marksPerQ: 2, negativeMark: 0.66, totalMarks: 200,
    subjects: [
      { name: 'History', count: 15 },
      { name: 'Polity', count: 20 },
      { name: 'Geography', count: 15 },
      { name: 'Economy', count: 15 },
      { name: 'Environment & Science', count: 15 },
      { name: 'Current Affairs', count: 20 }
    ]
  },
  {
    id: 'upsc-mains', name: 'UPSC Mains (MCQ Practice)', category: 'UPSC',
    totalQ: 100, durationMin: 180, marksPerQ: 2, negativeMark: 0, totalMarks: 200,
    subjects: [
      { name: 'History', count: 20 },
      { name: 'Polity', count: 20 },
      { name: 'Geography', count: 15 },
      { name: 'Economy', count: 15 },
      { name: 'Ethics', count: 15 },
      { name: 'Current Affairs', count: 15 }
    ]
  },
  {
    id: 'state-pcs-prelims', name: 'State PCS Prelims', category: 'State PCS',
    totalQ: 100, durationMin: 120, marksPerQ: 2, negativeMark: 0.66, totalMarks: 200,
    subjects: [
      { name: 'History', count: 20 },
      { name: 'Polity', count: 20 },
      { name: 'Geography', count: 20 },
      { name: 'Economy', count: 15 },
      { name: 'General Science', count: 15 },
      { name: 'Current Affairs', count: 10 }
    ]
  },
  {
    id: 'state-pcs-mains', name: 'State PCS Mains (MCQ Practice)', category: 'State PCS',
    totalQ: 100, durationMin: 180, marksPerQ: 2, negativeMark: 0, totalMarks: 200,
    subjects: [
      { name: 'History', count: 20 },
      { name: 'Polity', count: 20 },
      { name: 'Geography', count: 20 },
      { name: 'Economy', count: 15 },
      { name: 'Ethics', count: 10 },
      { name: 'Current Affairs', count: 15 }
    ]
  },
  {
    id: 'bpsc-prelims', name: 'BPSC Prelims', category: 'BPSC',
    totalQ: 150, durationMin: 120, marksPerQ: 1, negativeMark: 0.25, totalMarks: 150,
    subjects: [
      { name: 'History', count: 25 },
      { name: 'Polity', count: 25 },
      { name: 'Geography', count: 25 },
      { name: 'Economy', count: 20 },
      { name: 'General Science', count: 35 },
      { name: 'Bihar Special', count: 20 }
    ]
  },
  {
    id: 'bpsc-mains', name: 'BPSC Mains (MCQ Practice)', category: 'BPSC',
    totalQ: 100, durationMin: 180, marksPerQ: 2, negativeMark: 0, totalMarks: 200,
    subjects: [
      { name: 'History', count: 20 },
      { name: 'Polity', count: 20 },
      { name: 'Geography', count: 15 },
      { name: 'Economy', count: 15 },
      { name: 'Ethics', count: 10 },
      { name: 'Bihar Special', count: 20 }
    ]
  }
];

export function getExam(id) {
  return EXAMS.find((e) => e.id === id) || null;
}

export const CATEGORY_ORDER = ['JEE', 'NEET', 'UPSC', 'State PCS', 'BPSC', 'SSC', 'Railways', 'Banking'];
export const CATEGORIES = CATEGORY_ORDER.filter((c) => EXAMS.some((e) => e.category === c));

// A test paper id: `${examId}:${type}:${num}` where type is 'pyq' | 'mock', num 1..20.
export function testId(examId, type, num) {
  return `${examId}:${type}:${num}`;
}

export function parseTestId(id) {
  const [examId, type, num] = String(id).split(':');
  return { examId, type, num: Number(num) };
}
