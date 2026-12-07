// MockMantra — official exam-body logos (downloaded from each body's official
// website and stored locally in client/public/logos/ so the app works offline
// and in low-data mode; no remote hotlinking).
// RRB has NO entry here: the official RRB portal (rrb.indianrailways.gov.in)
// and all regional RRB sites are unreachable from the build environment
// (TLS connections stall/reset), and the text-only page fetch exposes no logo
// image URL — so RRB tiles keep their existing coloured tile, no fake logo.

export const EXAM_LOGOS = {
  // NTA — JEE logo from nta.ac.in/img/logo/jee_logo.png
  'jee-main': { src: '/logos/jee.png', alt: 'JEE — National Testing Agency', body: 'NTA' },
  'jee-advanced': { src: '/logos/jee.png', alt: 'JEE — National Testing Agency', body: 'NTA' },
  // NTA — NEET logo from nta.ac.in/img/logo/neet_logo.png
  neet: { src: '/logos/neet.png', alt: 'NEET — National Testing Agency', body: 'NTA' },
  // SSC — logo from ssc.gov.in/assets/sscLogo.webp
  'ssc-cgl': { src: '/logos/ssc.webp', alt: 'Staff Selection Commission', body: 'SSC' },
  'ssc-chsl': { src: '/logos/ssc.webp', alt: 'Staff Selection Commission', body: 'SSC' },
  'ssc-gd': { src: '/logos/ssc.webp', alt: 'Staff Selection Commission', body: 'SSC' },
  'ssc-mts': { src: '/logos/ssc.webp', alt: 'Staff Selection Commission', body: 'SSC' },
  // IBPS — logo from ibps.in (wp-content/uploads/logo-2.png)
  'ibps-po': { src: '/logos/ibps.png', alt: 'Institute of Banking Personnel Selection', body: 'IBPS' },
  'ibps-clerk': { src: '/logos/ibps.png', alt: 'Institute of Banking Personnel Selection', body: 'IBPS' },
  // SBI — logo from sbi.bank.in (o/SBI-Theme/images/custom/logo.png)
  'sbi-po': { src: '/logos/sbi.png', alt: 'State Bank of India', body: 'SBI' },
  'sbi-clerk': { src: '/logos/sbi.png', alt: 'State Bank of India', body: 'SBI' },
  // RBI — logo from rbi.org.in/images/rbi-company-logo.jpg
  'rbi-assistant': { src: '/logos/rbi.jpg', alt: 'Reserve Bank of India', body: 'RBI' },
  // RRB exams (rrb-alp, rrb-ntpc, rrb-je, rrb-group-d): no official logo
  // could be downloaded — see note at the top. Tiles fall back to the
  // coloured category tile.
};

export function getExamLogo(examId) {
  return EXAM_LOGOS[examId] || null;
}
