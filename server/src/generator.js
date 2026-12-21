// MockMantra — deterministic PYQ-pattern practice question generator.
// Every question is generated from a seed string, so the same paper always
// produces the same questions (the server re-generates a paper to grade it).
// Generated questions are ALWAYS labelled kind:"practice" — never as real PYQs.

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFrom(seedStr) {
  return mulberry32(hashSeed(seedStr));
}

export function ri(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function fmt(n) {
  if (Number.isInteger(n)) return String(n);
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

/** Build 4 string options from a correct value + 3 wrong values (shuffled). */
export function numOptions(rng, correct, wrongs) {
  const opts = shuffle(rng, [String(correct), ...wrongs.map(String)]);
  return { options: opts, answer: opts.indexOf(String(correct)) };
}

function q(subject, topic, qEn, qHi, optionsEn, optionsHi, answer, solutionEn, solutionHi) {
  // Guard: every generated question must have exactly 4 options and a valid
  // answer index — a bad template must fail loudly here, never reach a paper.
  if (!Array.isArray(optionsEn) || optionsEn.length !== 4 ||
      !Array.isArray(optionsHi) || optionsHi.length !== 4 ||
      !Number.isInteger(answer) || answer < 0 || answer > 3) {
    throw new Error(`Bad generated question (${subject}/${topic}): options must be exactly 4, answer 0-3. Got ${optionsEn?.length}/${optionsHi?.length} options, answer ${answer}.`);
  }
  return { subject, topic, qEn, qHi, optionsEn, optionsHi, answer, solutionEn, solutionHi };
}

// ---------------------------------------------------------------------------
// QUANT / MATHEMATICS
// ---------------------------------------------------------------------------
const quantTemplates = [
  function percentage(rng) {
    const n = ri(rng, 20, 90) * 10, p = pick(rng, [10, 20, 25, 30, 40, 50, 60, 75, 80]);
    const correct = (n * p) / 100;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + 5), fmt(correct - 5), fmt(correct + 10)]);
    return q('Mathematics', 'Percentage',
      `What is ${p}% of ${n}?`, `${n} का ${p}% क्या है?`,
      options, options, answer,
      `${p}% of ${n} = ${n} × ${p}/100 = ${correct}.`,
      `${n} का ${p}% = ${n} × ${p}/100 = ${correct}।`);
  },
  function percentageOfNumber(rng) {
    const x = pick(rng, [200, 250, 300, 400, 500, 600, 800]), p = pick(rng, [10, 20, 25, 40]);
    const y = (x * p) / 100;
    const { options, answer } = numOptions(rng, fmt(x), [fmt(x + 50), fmt(x - 50), fmt(x + 100)]);
    return q('Mathematics', 'Percentage',
      `If ${p}% of a number is ${y}, what is the number?`, `यदि किसी संख्या का ${p}% ${y} है, तो वह संख्या क्या है?`,
      options, options, answer,
      `Let the number be N. ${p}% of N = ${y} ⇒ N = ${y} × 100/${p} = ${x}.`,
      `माना संख्या N है। N का ${p}% = ${y} ⇒ N = ${y} × 100/${p} = ${x}।`);
  },
  function profit(rng) {
    const cp = ri(rng, 20, 90) * 10, p = pick(rng, [10, 15, 20, 25]);
    const sp = cp + (cp * p) / 100;
    const { options, answer } = numOptions(rng, fmt(sp), [fmt(cp), fmt(sp + 50), fmt(sp - 50)]);
    return q('Mathematics', 'Profit & Loss',
      `A shopkeeper buys an article for ₹${cp} and sells it at a profit of ${p}%. What is the selling price?`,
      `एक दुकानदार ₹${cp} में एक वस्तु खरीदता है और उसे ${p}% लाभ पर बेचता है। विक्रय मूल्य क्या है?`,
      options, options, answer,
      `Profit = ${p}% of ₹${cp} = ₹${(cp * p) / 100}. SP = ₹${cp} + ₹${(cp * p) / 100} = ₹${sp}.`,
      `लाभ = ₹${cp} का ${p}% = ₹${(cp * p) / 100}। विक्रय मूल्य = ₹${cp} + ₹${(cp * p) / 100} = ₹${sp}।`);
  },
  function simpleInterest(rng) {
    const p = ri(rng, 10, 50) * 100, r = pick(rng, [5, 8, 10, 12]), t = pick(rng, [2, 3, 4]);
    const si = (p * r * t) / 100;
    const { options, answer } = numOptions(rng, fmt(si), [fmt(si + 100), fmt(si - 100), fmt(si + 200)]);
    return q('Mathematics', 'Simple Interest',
      `Find the simple interest on ₹${p} at ${r}% per annum for ${t} years.`,
      `₹${p} पर ${r}% वार्षिक दर से ${t} वर्षों का साधारण ब्याज ज्ञात कीजिए।`,
      options, options, answer,
      `SI = (P × R × T)/100 = (${p} × ${r} × ${t})/100 = ₹${si}.`,
      `साधारण ब्याज = (मूलधन × दर × समय)/100 = (${p} × ${r} × ${t})/100 = ₹${si}।`);
  },
  function compoundInterest(rng) {
    const p = pick(rng, [1000, 2000, 4000, 5000, 8000]), r = 10, t = 2;
    const amt = p * 1.1 * 1.1;
    const { options, answer } = numOptions(rng, fmt(amt), [fmt(p * 1.2), fmt(amt + 100), fmt(p + 200)]);
    return q('Mathematics', 'Compound Interest',
      `What is the amount on ₹${p} at ${r}% per annum compounded annually for ${t} years?`,
      `${r}% वार्षिक चक्रवृद्धि ब्याज की दर से ₹${p} पर ${t} वर्षों में मिश्रधन क्या होगा?`,
      options, options, answer,
      `Amount = P(1 + r/100)^t = ${p} × 1.1 × 1.1 = ₹${amt}.`,
      `मिश्रधन = मूलधन(1 + दर/100)^समय = ${p} × 1.1 × 1.1 = ₹${amt}।`);
  },
  function ratio(rng) {
    const a = ri(rng, 2, 9), b = ri(rng, 2, 9), x = ri(rng, 3, 12) * a;
    const correct = (x / a) * b;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + b), fmt(correct - b), fmt(correct + 2 * b)]);
    return q('Mathematics', 'Ratio & Proportion',
      `The ratio of A to B is ${a}:${b}. If A = ${x}, what is B?`,
      `A और B का अनुपात ${a}:${b} है। यदि A = ${x} है, तो B क्या है?`,
      options, options, answer,
      `B = ${x} × ${b}/${a} = ${correct}.`,
      `B = ${x} × ${b}/${a} = ${correct}।`);
  },
  function average(rng) {
    const n = pick(rng, [5, 6, 8, 10]);
    const correct = (n + 1) / 2;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(n / 2), fmt(correct + 1), fmt(correct - 0.5)]);
    return q('Mathematics', 'Average',
      `What is the average of the first ${n} natural numbers?`,
      `पहली ${n} प्राकृत संख्याओं का औसत क्या है?`,
      options, options, answer,
      `Average of first n natural numbers = (n+1)/2 = ${n + 1}/2 = ${correct}.`,
      `पहली n प्राकृत संख्याओं का औसत = (n+1)/2 = ${n + 1}/2 = ${correct}।`);
  },
  function timeSpeedDistance(rng) {
    const s = pick(rng, [30, 40, 50, 60]), t = pick(rng, [2, 3, 4, 5]);
    const d = s * t;
    const { options, answer } = numOptions(rng, fmt(d), [fmt(d + 20), fmt(d - 20), fmt(d + 40)]);
    return q('Mathematics', 'Time, Speed & Distance',
      `A car travels at ${s} km/h for ${t} hours. How much distance does it cover?`,
      `एक कार ${s} किमी/घंटा की गति से ${t} घंटे चलती है। वह कितनी दूरी तय करती है?`,
      options, options, answer,
      `Distance = Speed × Time = ${s} × ${t} = ${d} km.`,
      `दूरी = गति × समय = ${s} × ${t} = ${d} किमी।`);
  },
  function train(rng) {
    const len = pick(rng, [150, 180, 200, 240]), sp = pick(rng, [36, 54, 72]);
    const sec = (len / (sp * 5 / 18));
    const { options, answer } = numOptions(rng, fmt(sec), [fmt(sec + 2), fmt(sec - 2), fmt(sec + 5)]);
    return q('Mathematics', 'Trains',
      `A train of length ${len} m crosses a pole in how many seconds if its speed is ${sp} km/h?`,
      `${len} मीटर लंबी रेलगाड़ी ${sp} किमी/घंटा की गति से एक खंभे को कितने सेकंड में पार करेगी?`,
      options, options, answer,
      `Speed = ${sp} × 5/18 = ${fmt(sp * 5 / 18)} m/s. Time = ${len}/${fmt(sp * 5 / 18)} = ${fmt(sec)} s.`,
      `गति = ${sp} × 5/18 = ${fmt(sp * 5 / 18)} मी/से। समय = ${len}/${fmt(sp * 5 / 18)} = ${fmt(sec)} सेकंड।`);
  },
  function work(rng) {
    const a = pick(rng, [10, 12, 15, 20]), b = pick(rng, [15, 20, 30]);
    const together = (a * b) / (a + b);
    const { options, answer } = numOptions(rng, fmt(together), [fmt(together + 2), fmt(together - 1), fmt(a)]);
    return q('Mathematics', 'Time & Work',
      `A can do a work in ${a} days and B in ${b} days. In how many days can they do it together?`,
      `A एक काम को ${a} दिनों में और B ${b} दिनों में कर सकता है। दोनों मिलकर इसे कितने दिनों में करेंगे?`,
      options, options, answer,
      `Together = (a×b)/(a+b) = (${a}×${b})/(${a}+${b}) = ${fmt(together)} days.`,
      `दोनों मिलकर = (a×b)/(a+b) = (${a}×${b})/(${a}+${b}) = ${fmt(together)} दिन।`);
  },
  function numberSeries(rng) {
    const start = ri(rng, 2, 9), d = pick(rng, [2, 3, 4, 5]);
    const s = [start, start + d, start + 2 * d, start + 3 * d];
    const correct = start + 4 * d;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + d), fmt(correct - d), fmt(correct + 2 * d)]);
    return q('Mathematics', 'Number Series',
      `What comes next in the series: ${s.join(', ')}, ?`,
      `श्रृंखला में आगे क्या आएगा: ${s.join(', ')}, ?`,
      options, options, answer,
      `Each term increases by ${d}, so next = ${s[3]} + ${d} = ${correct}.`,
      `प्रत्येक पद ${d} से बढ़ता है, इसलिए अगला = ${s[3]} + ${d} = ${correct}।`);
  },
  function simplification(rng) {
    const a = ri(rng, 12, 60), b = ri(rng, 3, 12), c = ri(rng, 2, 9), d = ri(rng, 5, 30);
    const correct = a + b * c - d;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + 5), fmt(correct - 5), fmt(correct + 10)]);
    return q('Mathematics', 'Simplification',
      `What is the value of ${a} + ${b} × ${c} − ${d}?`,
      `${a} + ${b} × ${c} − ${d} का मान क्या है?`,
      options, options, answer,
      `By BODMAS: ${b} × ${c} = ${b * c}; ${a} + ${b * c} − ${d} = ${correct}.`,
      `BODMAS से: ${b} × ${c} = ${b * c}; ${a} + ${b * c} − ${d} = ${correct}।`);
  },
  function lcm(rng) {
    const a = pick(rng, [4, 6, 8, 9, 12]), b = pick(rng, [6, 8, 10, 12, 15]);
    const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
    const correct = (a * b) / gcd(a, b);
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(a * b), fmt(correct / 2), fmt(correct + 6)]);
    return q('Mathematics', 'LCM & HCF',
      `What is the LCM of ${a} and ${b}?`,
      `${a} और ${b} का लघुत्तम समापवर्त्य (LCM) क्या है?`,
      options, options, answer,
      `LCM(${a}, ${b}) = ${a} × ${b} / HCF = ${correct}.`,
      `${a} और ${b} का LCM = ${a} × ${b} / HCF = ${correct}।`);
  },
  function ageProblem(rng) {
    const diff = pick(rng, [4, 5, 6, 8]), sum = pick(rng, [30, 36, 40, 44, 48]);
    if (sum <= diff || (sum - diff) % 2 !== 0) return ageProblem(rng);
    const younger = (sum - diff) / 2;
    const { options, answer } = numOptions(rng, fmt(younger), [fmt(younger + diff), fmt(younger + 4), fmt(younger - 2)]);
    return q('Mathematics', 'Age Problems',
      `A is ${diff} years older than B. The sum of their ages is ${sum} years. How old is B?`,
      `A, B से ${diff} वर्ष बड़ा है। उनकी आयु का योग ${sum} वर्ष है। B की आयु कितनी है?`,
      options, options, answer,
      `B = (sum − diff)/2 = (${sum} − ${diff})/2 = ${younger} years.`,
      `B = (योग − अंतर)/2 = (${sum} − ${diff})/2 = ${younger} वर्ष।`);
  },
  function mensuration(rng) {
    const l = ri(rng, 5, 15), b = ri(rng, 4, 12);
    const correct = l * b;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(2 * (l + b)), fmt(correct + 10), fmt(l * b + 5)]);
    return q('Mathematics', 'Mensuration',
      `What is the area of a rectangle ${l} m long and ${b} m wide?`,
      `${l} मीटर लंबे और ${b} मीटर चौड़े आयत का क्षेत्रफल क्या है?`,
      options, options, answer,
      `Area = length × breadth = ${l} × ${b} = ${correct} sq m.`,
      `क्षेत्रफल = लंबाई × चौड़ाई = ${l} × ${b} = ${correct} वर्ग मीटर।`);
  },
  function probabilityDie(rng) {
    const kind = pick(rng, ['even', 'odd', 'greater than 4']);
    const correct = kind === 'greater than 4' ? '1/3' : '1/2';
    const wrongs = kind === 'greater than 4' ? ['1/2', '1/6', '2/3'] : ['1/3', '1/6', '2/3'];
    const opts = shuffle(rng, [correct, ...wrongs]);
    return q('Mathematics', 'Probability',
      `A die is rolled once. What is the probability of getting ${kind === 'greater than 4' ? 'a number greater than 4' : kind === 'even' ? 'an even number' : 'an odd number'}?`,
      `एक पासा एक बार फेंका जाता है। ${kind === 'greater than 4' ? '4 से बड़ी संख्या' : kind === 'even' ? 'सम संख्या' : 'विषम संख्या'} आने की प्रायिकता क्या है?`,
      opts, opts, opts.indexOf(correct),
      kind === 'greater than 4' ? 'Favourable outcomes: 5, 6 (2 out of 6) ⇒ 2/6 = 1/3.' : 'Favourable outcomes: 3 out of 6 ⇒ 3/6 = 1/2.',
      kind === 'greater than 4' ? 'अनुकूल परिणाम: 5, 6 (6 में से 2) ⇒ 2/6 = 1/3।' : 'अनुकूल परिणाम: 6 में से 3 ⇒ 3/6 = 1/2।');
  }
];

// ---------------------------------------------------------------------------
// REASONING
// ---------------------------------------------------------------------------
const reasoningTemplates = [
  function reasoningSeries(rng) {
    const start = ri(rng, 3, 12), d = pick(rng, [3, 4, 5, 6, 7]);
    const s = [start, start + d, start + 2 * d, start + 3 * d];
    const correct = start + 4 * d;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + d), fmt(correct - d), fmt(correct + 2)]);
    return q('Reasoning', 'Number Series',
      `Find the next number: ${s.join(', ')}, ?`,
      `अगली संख्या ज्ञात कीजिए: ${s.join(', ')}, ?`,
      options, options, answer,
      `Difference is ${d} each time, so next = ${s[3]} + ${d} = ${correct}.`,
      `अंतर हर बार ${d} है, इसलिए अगला = ${s[3]} + ${d} = ${correct}।`);
  },
  function letterSeries(rng) {
    const start = ri(rng, 0, 10), step = pick(rng, [2, 3]);
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const seq = [0, 1, 2, 3].map((i) => L[(start + i * step) % 26]);
    const correct = L[(start + 4 * step) % 26];
    const wrongs = [L[(start + 4 * step + 1) % 26], L[(start + 4 * step + 2) % 26], L[(start + 4 * step - 1 + 26) % 26]];
    const opts = shuffle(rng, [correct, ...wrongs]);
    return q('Reasoning', 'Letter Series',
      `What comes next in the series: ${seq.join(', ')}, ?`,
      `श्रृंखला में आगे क्या आएगा: ${seq.join(', ')}, ?`,
      opts, opts, opts.indexOf(correct),
      `Letters move +${step} each time, so next is ${correct}.`,
      `अक्षर हर बार +${step} आगे बढ़ते हैं, इसलिए अगला ${correct} है।`);
  },
  function oddOneOutNumber(rng) {
    const base = pick(rng, [3, 4, 5, 6, 7, 8, 9]);
    const nums = [base, base * 2, base * 3];
    const odd = base * 3 + 1;
    const all = shuffle(rng, [...nums, odd]);
    const correct = String(odd);
    return q('Reasoning', 'Odd One Out',
      `Find the odd one out: ${all.join(', ')}`,
      `विषम को चुनिए: ${all.join(', ')}`,
      all.map(String), all.map(String), all.indexOf(odd),
      `${odd} is not a multiple of ${base}, while the others are.`,
      `${odd}, ${base} का गुणज नहीं है, जबकि बाकी सभी हैं।`);
  },
  function analogy(rng) {
    const pairs = [
      ['Book', 'Read', 'Pen', 'Write', 'किताब', 'पढ़ना', 'कलम', 'लिखना'],
      ['Doctor', 'Hospital', 'Teacher', 'School', 'डॉक्टर', 'अस्पताल', 'शिक्षक', 'विद्यालय'],
      ['Bird', 'Fly', 'Fish', 'Swim', 'पक्षी', 'उड़ना', 'मछली', 'तैरना'],
      ['Sun', 'Day', 'Moon', 'Night', 'सूरज', 'दिन', 'चाँद', 'रात'],
      ['Knife', 'Cut', 'Needle', 'Sew', 'चाकू', 'काटना', 'सुई', 'सीना']
    ];
    const [a, b, c, d, ah, bh, ch, dh] = pick(rng, pairs);
    const optPairs = shuffle(rng, [[d, dh], ['Eat', 'खाना'], ['Run', 'दौड़ना'], ['Sing', 'गाना']]);
    const opts = optPairs.map((p) => p[0]);
    const optsHi = optPairs.map((p) => p[1]);
    return q('Reasoning', 'Analogy',
      `${a} is to ${b} as ${c} is to ?`,
      `${ah} का ${bh} से वही संबंध है जो ${ch} का ? से है।`,
      opts, optsHi, opts.indexOf(d),
      `${a} is used to ${b.toLowerCase()}; similarly ${c} is used to ${d.toLowerCase()}.`,
      `${ah} का उपयोग ${bh} के लिए होता है; वैसे ही ${ch} का उपयोग ${dh} के लिए होता है।`);
  },
  function coding(rng) {
    const words = ['CAT', 'DOG', 'SUN', 'PEN', 'BAT', 'HEN'];
    const w = pick(rng, words);
    const sum = [...w].reduce((s, ch) => s + (ch.charCodeAt(0) - 64), 0);
    const { options, answer } = numOptions(rng, fmt(sum), [fmt(sum + 2), fmt(sum - 2), fmt(sum + 5)]);
    return q('Reasoning', 'Coding-Decoding',
      `If the letters of a word are coded by the sum of their positions in the alphabet (A=1, B=2...), what is the code for ${w}?`,
      `यदि किसी शब्द के अक्षरों को वर्णमाला में उनके स्थान के योग से कोड किया जाए (A=1, B=2...), तो ${w} का कोड क्या होगा?`,
      options, options, answer,
      `${[...w].join(' + ')} = ${sum}.`,
      `${[...w].join(' + ')} = ${sum}।`);
  },
  function direction(rng) {
    const d1 = pick(rng, [5, 6, 8, 10]), d2 = pick(rng, [3, 4, 6]);
    const dist = Math.sqrt(d1 * d1 + d2 * d2);
    const distStr = Number.isInteger(dist) ? String(dist) : fmt(dist);
    const { options, answer } = numOptions(rng, distStr, [fmt(d1 + d2), fmt(Math.abs(d1 - d2)), fmt(dist + 2)]);
    return q('Reasoning', 'Direction Sense',
      `A person walks ${d1} km North, then turns right and walks ${d2} km East. How far is he from the starting point?`,
      `एक व्यक्ति ${d1} किमी उत्तर चलता है, फिर दाएँ मुड़कर ${d2} किमी पूर्व चलता है। वह शुरुआती बिंदु से कितनी दूर है?`,
      options, options, answer,
      `By Pythagoras: √( ${d1}² + ${d2}² ) = ${distStr} km.`,
      `पाइथागोरस से: √( ${d1}² + ${d2}² ) = ${distStr} किमी।`);
  },
  function bloodRelation(rng) {
    const variants = [
      { qEn: `A is B's brother. B is C's mother. How is A related to C?`, qHi: `A, B का भाई है। B, C की माँ है। A का C से क्या संबंध है?`, opts: ['Uncle', 'Father', 'Brother', 'Cousin'], optsHi: ['मामा', 'पिता', 'भाई', 'चचेरा भाई'], ans: 0, solEn: `A is the brother of C's mother, so A is C's uncle.`, solHi: `A, C की माँ का भाई है, इसलिए A, C का मामा है।` },
      { qEn: `Pointing to a photo, Ravi says, "She is the daughter of my grandfather's only son." Who is she to Ravi?`, qHi: `एक फोटो की ओर इशारा करते हुए रवि कहता है, "वह मेरे दादा के इकलौते बेटे की बेटी है।" वह रवि की कौन है?`, opts: ['Sister', 'Mother', 'Cousin', 'Aunt'], optsHi: ['बहन', 'माँ', 'चचेरी बहन', 'चाची'], ans: 0, solEn: `Grandfather's only son is Ravi's father, so his daughter is Ravi's sister.`, solHi: `दादा का इकलौता बेटा रवि के पिता हैं, इसलिए उनकी बेटी रवि की बहन है।` }
    ];
    const v = pick(rng, variants);
    return q('Reasoning', 'Blood Relations', v.qEn, v.qHi, v.opts, v.optsHi, v.ans, v.solEn, v.solHi);
  },
  function ranking(rng) {
    const total = pick(rng, [30, 40, 50]), pos = ri(rng, 5, 15);
    const correct = total - pos + 1;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + 1), fmt(correct - 1), fmt(pos)]);
    return q('Reasoning', 'Ranking',
      `In a row of ${total} students, R is ${pos}th from the left. What is his position from the right?`,
      `${total} छात्रों की पंक्ति में R बाएँ से ${pos}वें स्थान पर है। दाएँ से उसका स्थान क्या है?`,
      options, options, answer,
      `Position from right = ${total} − ${pos} + 1 = ${correct}.`,
      `दाएँ से स्थान = ${total} − ${pos} + 1 = ${correct}।`);
  },
  function clockAngle(rng) {
    const h = ri(rng, 1, 11), m = pick(rng, [0, 15, 30, 45]);
    const angle = Math.abs(30 * h - 5.5 * m);
    const correct = angle > 180 ? 360 - angle : angle;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + 15), fmt(Math.abs(correct - 15)), fmt(360 - correct)]);
    return q('Reasoning', 'Clocks',
      `What is the angle between the hands of a clock at ${h}:${String(m).padStart(2, '0')}?`,
      `${h}:${String(m).padStart(2, '0')} बजे घड़ी की सुइयों के बीच का कोण क्या है?`,
      options, options, answer,
      `Angle = |30H − 5.5M| = |${30 * h} − ${5.5 * m}| = ${fmt(angle)}°; smaller angle = ${fmt(correct)}°.`,
      `कोण = |30H − 5.5M| = |${30 * h} − ${5.5 * m}| = ${fmt(angle)}°; छोटा कोण = ${fmt(correct)}°।`);
  },
  function weekday(rng) {
    const year = pick(rng, [2023, 2024, 2025]);
    const month = ri(rng, 0, 11), day = ri(rng, 1, 28);
    const d = new Date(year, month, day);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const daysHi = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthsHi = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    const correct = days[d.getDay()];
    const wrongs = shuffle(rng, days.filter((x) => x !== correct)).slice(0, 3);
    const opts = shuffle(rng, [correct, ...wrongs]);
    const optsHi = opts.map((o) => daysHi[days.indexOf(o)]);
    return q('Reasoning', 'Calendar',
      `What day of the week was ${day} ${months[month]} ${year}?`,
      `${day} ${monthsHi[month]} ${year} को सप्ताह का कौन सा दिन था?`,
      opts, optsHi, opts.indexOf(correct),
      `${day} ${months[month]} ${year} was a ${correct}.`,
      `${day} ${monthsHi[month]} ${year} को ${daysHi[days.indexOf(correct)]} था।`);
  }
];

// ---------------------------------------------------------------------------
// ENGLISH
// ---------------------------------------------------------------------------
const SYNONYMS = [
  ['Happy', 'Joyful', 'Sad', 'Angry', 'Tired', 'प्रसन्न', 'आनंदित', 'दुखी', 'क्रोधित', 'थका हुआ'],
  ['Brave', 'Courageous', 'Cowardly', 'Weak', 'Shy', 'वीर', 'साहसी', 'कायर', 'कमजोर', 'शर्मीला'],
  ['Rich', 'Wealthy', 'Poor', 'Hungry', 'Cheap', 'अमीर', 'धनी', 'गरीब', 'भूखा', 'सस्ता'],
  ['Quick', 'Fast', 'Slow', 'Late', 'Lazy', 'तेज़', 'द्रुत', 'धीमा', 'देर', 'आलसी'],
  ['Honest', 'Truthful', 'Dishonest', 'Clever', 'Rude', 'ईमानदार', 'सच्चा', 'बेईमान', 'चालाक', 'अशिष्ट'],
  ['Beautiful', 'Pretty', 'Ugly', 'Plain', 'Dark', 'सुंदर', 'मनोहर', 'बदसूरत', 'साधारण', 'अंधेरा'],
  ['Strong', 'Powerful', 'Weak', 'Soft', 'Small', 'मजबूत', 'शक्तिशाली', 'कमजोर', 'नरम', 'छोटा'],
  ['Begin', 'Start', 'End', 'Stop', 'Finish', 'शुरू करना', 'आरंभ करना', 'समाप्त करना', 'रोकना', 'खत्म करना']
];
const ANTONYMS = [
  ['Hot', 'Cold', 'Warm', 'Boiling', 'Mild', 'गरम', 'ठंडा', 'गुनगुना', 'उबलता', 'हल्का'],
  ['Love', 'Hate', 'Like', 'Adore', 'Care', 'प्रेम', 'घृणा', 'पसंद', 'पूजा', 'देखभाल'],
  ['Victory', 'Defeat', 'Win', 'Prize', 'Glory', 'जीत', 'हार', 'विजय', 'इनाम', 'महिमा'],
  ['Ancient', 'Modern', 'Old', 'Past', 'Classic', 'प्राचीन', 'आधुनिक', 'पुराना', 'अतीत', 'शास्त्रीय'],
  ['Generous', 'Selfish', 'Kind', 'Noble', 'Rich', 'उदार', 'स्वार्थी', 'दयालु', 'महान', 'अमीर']
];
const ONE_WORD = [
  ['One who can use both hands equally well', 'Ambidextrous', 'Versatile', 'Expert', 'Flexible', 'जो दोनों हाथों से समान रूप से काम कर सके', 'उभयहस्त', 'बहुमुखी', 'विशेषज्ञ', 'लचीला'],
  ['A place where birds are kept', 'Aviary', 'Apiary', 'Aquarium', 'Stable', 'जहाँ पक्षी रखे जाते हैं', 'पक्षीशाला', 'मधुमक्खीशाला', 'मछलीघर', 'अस्तबल'],
  ['One who studies the stars and planets', 'Astronomer', 'Astrologer', 'Scientist', 'Pilot', 'जो तारों और ग्रहों का अध्ययन करता है', 'खगोलशास्त्री', 'ज्योतिषी', 'वैज्ञानिक', 'पायलट'],
  ['A person who writes books', 'Author', 'Reader', 'Editor', 'Poet', 'जो किताबें लिखता है', 'लेखक', 'पाठक', 'संपादक', 'कवि'],
  ['Fear of water', 'Hydrophobia', 'Acrophobia', 'Claustrophobia', 'Insomnia', 'पानी से डर', 'जलभीति', 'ऊँचाई का डर', 'बंद जगह का डर', 'अनिद्रा']
];
const IDIOMS = [
  ['To bite the dust', 'To be defeated', 'To eat dust', 'To run fast', 'To hide', 'धूल चाटना', 'हार जाना', 'धूल खाना', 'तेज़ दौड़ना', 'छिप जाना'],
  ['To spill the beans', 'To reveal a secret', 'To drop food', 'To cook beans', 'To waste time', 'राज़ खोल देना', 'रहस्य उजागर करना', 'खाना गिराना', 'दाल पकाना', 'समय बर्बाद करना'],
  ['Once in a blue moon', 'Very rarely', 'Every night', 'On a full moon', 'At noon', 'कभी-कभार', 'बहुत कम', 'हर रात', 'पूर्णिमा पर', 'दोपहर में'],
  ['A piece of cake', 'Very easy', 'A sweet dish', 'A hard task', 'A big cake', 'बहुत आसान', 'बहुत आसान काम', 'मीठा व्यंजन', 'कठिन काम', 'बड़ा केक']
];


// Extra English vocabulary (freshly written) so a 25-30 question English
// section can be built without repeating a question.
SYNONYMS.push(
  ['Ancient', 'Very old', 'Modern', 'New', 'Recent', 'प्राचीन', 'बहुत पुराना', 'आधुनिक', 'नया', 'हाल का'],
  ['Victory', 'Win', 'Defeat', 'Loss', 'Failure', 'जीत', 'विजय', 'हार', 'हानि', 'असफलता'],
  ['Difficult', 'Hard', 'Easy', 'Simple', 'Light', 'कठिन', 'मुश्किल', 'आसान', 'सरल', 'हल्का'],
  ['Famous', 'Well-known', 'Unknown', 'Hidden', 'Ordinary', 'प्रसिद्ध', 'जाना-पहचाना', 'अज्ञात', 'छिपा', 'साधारण'],
  ['Dangerous', 'Risky', 'Safe', 'Harmless', 'Calm', 'खतरनाक', 'जोखिमभरा', 'सुरक्षित', 'हानिरहित', 'शांत'],
  ['Intelligent', 'Smart', 'Foolish', 'Dull', 'Slow', 'बुद्धिमान', 'चतुर', 'मूर्ख', 'मंद', 'धीमा'],
  ['Angry', 'Furious', 'Calm', 'Happy', 'Pleased', 'क्रोधित', 'गुस्सैल', 'शांत', 'खुश', 'प्रसन्न'],
  ['Silent', 'Quiet', 'Noisy', 'Loud', 'Busy', 'मौन', 'शांत', 'शोरगुल', 'तेज़ आवाज़', 'व्यस्त'],
  ['Victorious', 'Successful', 'Defeated', 'Weak', 'Tired', 'विजयी', 'सफल', 'पराजित', 'कमजोर', 'थका'],
  ['Essential', 'Necessary', 'Useless', 'Optional', 'Extra', 'आवश्यक', 'ज़रूरी', 'बेकार', 'वैकल्पिक', 'अतिरिक्त']
);
ANTONYMS.push(
  ['Brave', 'Cowardly', 'Bold', 'Fearless', 'Heroic', 'वीर', 'कायर', 'साहसी', 'निर्भय', 'वीरतापूर्ण'],
  ['Rich', 'Poor', 'Wealthy', 'Prosperous', 'Affluent', 'अमीर', 'गरीब', 'धनी', 'समृद्ध', 'संपन्न'],
  ['Early', 'Late', 'Soon', 'Quick', 'Prompt', 'जल्दी', 'देर', 'शीघ्र', 'तेज़', 'तुरंत'],
  ['Accept', 'Reject', 'Take', 'Receive', 'Agree', 'स्वीकार करना', 'अस्वीकार करना', 'लेना', 'प्राप्त करना', 'सहमत होना'],
  ['Expand', 'Contract', 'Grow', 'Extend', 'Spread', 'फैलाना', 'सिकोड़ना', 'बढ़ना', 'विस्तार करना', 'फैलना'],
  ['Permanent', 'Temporary', 'Lasting', 'Stable', 'Fixed', 'स्थायी', 'अस्थायी', 'टिकाऊ', 'स्थिर', 'निश्चित'],
  ['Victory', 'Defeat', 'Triumph', 'Success', 'Glory', 'विजय', 'पराजय', 'जीत', 'सफलता', 'महिमा'],
  ['Transparent', 'Opaque', 'Clear', 'Visible', 'Bright', 'पारदर्शी', 'अपारदर्शी', 'स्पष्ट', 'दिखने वाला', 'चमकीला']
);
ONE_WORD.push(
  ['One who does not believe in God', 'Atheist', 'Theist', 'Saint', 'Priest', 'जो ईश्वर में विश्वास नहीं करता', 'नास्तिक', 'आस्तिक', 'संत', 'पुजारी'],
  ['A place where dead bodies are kept', 'Mortuary', 'Cemetery', 'Hospital', 'Museum', 'जहाँ शव रखे जाते हैं', 'शवगृह', 'कब्रिस्तान', 'अस्पताल', 'संग्रहालय'],
  ['One who loves mankind', 'Philanthropist', 'Misanthrope', 'Patriot', 'Artist', 'जो मानवता से प्रेम करता है', 'मानवप्रेमी', 'मानवद्वेषी', 'देशभक्त', 'कलाकार'],
  ['A speech made without preparation', 'Extempore', 'Lecture', 'Debate', 'Sermon', 'बिना तैयारी का भाषण', 'आशुभाषण', 'व्याख्यान', 'वाद-विवाद', 'प्रवचन'],
  ['One who can speak many languages', 'Polyglot', 'Linguist', 'Orator', 'Translator', 'जो कई भाषाएँ बोल सके', 'बहुभाषी', 'भाषाविद', 'वक्ता', 'अनुवादक'],
  ['A government by the people', 'Democracy', 'Monarchy', 'Dictatorship', 'Oligarchy', 'जनता द्वारा शासन', 'लोकतंत्र', 'राजतंत्र', 'तानाशाही', 'अल्पतंत्र']
);
IDIOMS.push(
  ['To burn the midnight oil', 'To work late into the night', 'To waste oil', 'To sleep early', 'To light a lamp', 'रात भर मेहनत करना', 'देर रात तक काम करना', 'तेल बर्बाद करना', 'जल्दी सोना', 'दीया जलाना'],
  ['Under the weather', 'Feeling ill', 'In the rain', 'Very happy', 'Outdoors', 'तबीयत खराब होना', 'बीमार महसूस करना', 'बारिश में', 'बहुत खुश', 'बाहर'],
  ['To hit the books', 'To start studying', 'To throw books', 'To buy books', 'To close books', 'पढ़ाई शुरू करना', 'अध्ययन शुरू करना', 'किताबें फेंकना', 'किताबें खरीदना', 'किताबें बंद करना'],
  ['Break the ice', 'To start a conversation', 'To break frozen water', 'To end a friendship', 'To feel cold', 'बातचीत शुरू करना', 'संवाद शुरू करना', 'जमी बर्फ तोड़ना', 'दोस्ती खत्म करना', 'ठंड महसूस करना'],
  ['Costs an arm and a leg', 'Very expensive', 'Very cheap', 'Painful', 'Free of cost', 'बहुत महँगा होना', 'अत्यधिक महँगा', 'बहुत सस्ता', 'दर्दनाक', 'मुफ्त']
);

const englishTemplates = [
  function synonym(rng) {
    const [w, syn, ...wrongs] = pick(rng, SYNONYMS);
    const opts = shuffle(rng, [syn, ...wrongs.slice(0, 3)]);
    const idx = SYNONYMS.findIndex((s) => s[0] === w);
    const hi = SYNONYMS[idx];
    const optsHi = opts.map((o) => {
      const i = SYNONYMS[idx].indexOf(o);
      return i >= 0 ? hi[5 + i] : o;
    });
    return q('English', 'Synonyms',
      `Choose the word most similar in meaning to "${w}".`,
      `"${w}" के सबसे समान अर्थ वाला शब्द चुनिए।`,
      opts, optsHi, opts.indexOf(syn),
      `"${syn}" is the closest synonym of "${w}".`,
      `"${syn}" ही "${w}" का सबसे निकट समानार्थी है।`);
  },
  function antonym(rng) {
    const [w, ant, ...wrongs] = pick(rng, ANTONYMS);
    const opts = shuffle(rng, [ant, ...wrongs.slice(0, 3)]);
    const idx = ANTONYMS.findIndex((s) => s[0] === w);
    const hi = ANTONYMS[idx];
    const optsHi = opts.map((o) => {
      const i = ANTONYMS[idx].indexOf(o);
      return i >= 0 ? hi[5 + i] : o;
    });
    return q('English', 'Antonyms',
      `Choose the word most opposite in meaning to "${w}".`,
      `"${w}" के सबसे विपरीत अर्थ वाला शब्द चुनिए।`,
      opts, optsHi, opts.indexOf(ant),
      `"${ant}" is the opposite of "${w}".`,
      `"${ant}" ही "${w}" का विलोम है।`);
  },
  function oneWord(rng) {
    const [def, ans, ...wrongs] = pick(rng, ONE_WORD);
    const idx = ONE_WORD.findIndex((s) => s[0] === def);
    const hi = ONE_WORD[idx];
    const opts = shuffle(rng, [ans, ...wrongs.slice(0, 3)]);
    const optsHi = opts.map((o) => {
      const i = ONE_WORD[idx].indexOf(o);
      return i >= 0 ? hi[6 + (i - 1)] : o;
    });
    return q('English', 'One Word Substitution',
      `Choose the one word for: ${def}.`,
      `निम्न के लिए एक शब्द चुनिए: ${hi[5]}।`,
      opts, optsHi, opts.indexOf(ans),
      `"${ans}" is the one-word substitute.`,
      `"${ans}" ही सही एक-शब्द प्रतिस्थापन है।`);
  },
  function idiom(rng) {
    const [idm, meaning, ...wrongs] = pick(rng, IDIOMS);
    const idx = IDIOMS.findIndex((s) => s[0] === idm);
    const hi = IDIOMS[idx];
    const opts = shuffle(rng, [meaning, ...wrongs.slice(0, 3)]);
    const optsHi = opts.map((o) => {
      const i = IDIOMS[idx].indexOf(o);
      return i >= 0 ? hi[6 + (i - 1)] : o;
    });
    return q('English', 'Idioms',
      `What does the idiom "${idm}" mean?`,
      `मुहावरा "${idm}" का क्या अर्थ है?`,
      opts, optsHi, opts.indexOf(meaning),
      `"${idm}" means: ${meaning.toLowerCase()}.`,
      `"${idm}" का अर्थ है: ${hi[6]}।`);
  },
  function fillBlank(rng) {
    const items = [
      { en: 'Neither of the answers ___ correct.', hi: 'दोनों में से कोई भी उत्तर ___ सही नहीं है।', opts: ['is', 'are', 'were', 'have been'], ans: 0, solEn: '"Neither" takes a singular verb: is.', solHi: '"Neither" के साथ एकवचन क्रिया आती है: is।' },
      { en: 'She ___ to school every day.', hi: 'वह हर दिन स्कूल ___ है।', opts: ['goes', 'go', 'going', 'gone'], ans: 0, solEn: 'Third person singular in simple present takes "goes".', solHi: 'Simple present में third person singular के साथ "goes" आता है।' },
      { en: 'I have been waiting ___ two hours.', hi: 'मैं दो घंटे ___ इंतज़ार कर रहा हूँ।', opts: ['for', 'since', 'from', 'by'], ans: 0, solEn: '"For" is used with a duration of time.', solHi: 'समय की अवधि के साथ "for" का प्रयोग होता है।' }
    ];
    const it = pick(rng, items);
    const opts = shuffle(rng, it.opts);
    return q('English', 'Fill in the Blank', `Choose the correct word to fill the blank: ${it.en}`, `रिक्त स्थान के लिए सही शब्द चुनिए: ${it.hi}`, opts, opts, opts.indexOf(it.opts[it.ans]), it.solEn, it.solHi);
  },
  function correctSentence(rng) {
    const items = [
      { opts: ['She do not like tea.', 'She does not like tea.', 'She do not likes tea.', 'She does not likes tea.'], ans: 1, solEn: '"She" takes "does" + base verb "like".', solHi: '"She" के साथ "does" + मूल क्रिया "like" आती है।' },
      { opts: ['He is good in English.', 'He is good at English.', 'He is good on English.', 'He is good for English.'], ans: 1, solEn: 'The correct preposition is "good at".', solHi: 'सही preposition "good at" है।' }
    ];
    const it = pick(rng, items);
    const opts = shuffle(rng, it.opts);
    return q('English', 'Error Spotting', 'Choose the grammatically correct sentence.', 'व्याकरण की दृष्टि से सही वाक्य चुनिए।', opts, opts, opts.indexOf(it.opts[it.ans]), it.solEn, it.solHi);
  },
  function spelling(rng) {
    const items = [
      { correct: 'Occurrence', wrongs: ['Ocurrence', 'Occurence', 'Occurrance'] },
      { correct: 'Separate', wrongs: ['Seperate', 'Seprate', 'Saperate'] },
      { correct: 'Environment', wrongs: ['Enviroment', 'Envirnoment', 'Enviornment'] },
      { correct: 'Accommodation', wrongs: ['Acommodation', 'Accomodation', 'Accomadation'] }
    ];
    const it = pick(rng, items);
    const opts = shuffle(rng, [it.correct, ...it.wrongs]);
    return q('English', 'Spelling', 'Choose the correctly spelt word.', 'सही वर्तनी वाला शब्द चुनिए।', opts, opts, opts.indexOf(it.correct), `"${it.correct}" is the correct spelling.`, `"${it.correct}" की वर्तनी सही है।`);
  }
];

// Registry: subject name -> template list
export const TEMPLATES = {
  quant: quantTemplates,
  reasoning: reasoningTemplates,
  english: englishTemplates
};

// Map exam subject names to template families
export function familyForSubject(subject) {
  const s = subject.toLowerCase();
  if (s.includes('quant') || s.includes('mathemat') || s.includes('numerical') || s.includes('elementary math')) return 'quant';
  if (s.includes('reasoning') || s.includes('intelligence')) return 'reasoning';
  if (s.includes('english')) return 'english';
  return null; // fact-bank subjects handled in facts.js
}

// ---------------------------------------------------------------------------
// PHYSICS / CHEMISTRY / JEE MATHS (formula-based, numeric)
// ---------------------------------------------------------------------------
const physicsTemplates = [
  function kinematics(rng) {
    const u = pick(rng, [0, 5, 10, 20]), a = pick(rng, [2, 3, 4, 5]), t = pick(rng, [2, 3, 4, 5]);
    const v = u + a * t;
    const { options, answer } = numOptions(rng, fmt(v), [fmt(v + a), fmt(v - a), fmt(u + a * (t + 1))]);
    return q('Physics', 'Kinematics',
      `A body starts with velocity ${u} m/s and accelerates at ${a} m/s² for ${t} s. What is its final velocity?`,
      `एक पिंड ${u} मी/से के वेग से चलना शुरू करता है और ${t} सेकंड तक ${a} मी/से² के त्वरण से चलता है। उसका अंतिम वेग क्या है?`,
      options, options, answer,
      `v = u + at = ${u} + ${a} × ${t} = ${v} m/s.`,
      `v = u + at = ${u} + ${a} × ${t} = ${v} मी/से।`);
  },
  function ohmsLaw(rng) {
    const i = pick(rng, [2, 3, 4, 5]), r = pick(rng, [4, 5, 6, 10]);
    const v = i * r;
    const { options, answer } = numOptions(rng, fmt(v), [fmt(v + 2), fmt(v - 2), fmt(i + r)]);
    return q('Physics', 'Current Electricity',
      `A current of ${i} A flows through a resistor of ${r} Ω. What is the potential difference across it?`,
      `${r} Ω के प्रतिरोध से ${i} A धारा बहती है। उसके सिरों पर विभवांतर क्या है?`,
      options, options, answer,
      `V = IR = ${i} × ${r} = ${v} V.`,
      `V = IR = ${i} × ${r} = ${v} V।`);
  },
  function kineticEnergy(rng) {
    const m = pick(rng, [2, 4, 5, 10]), v = pick(rng, [2, 4, 5, 10]);
    const ke = 0.5 * m * v * v;
    const { options, answer } = numOptions(rng, fmt(ke), [fmt(ke + 10), fmt(ke - 10), fmt(m * v)]);
    return q('Physics', 'Work & Energy',
      `What is the kinetic energy of a ${m} kg mass moving with velocity ${v} m/s?`,
      `${v} मी/से के वेग से गतिमान ${m} किग्रा द्रव्यमान की गतिज ऊर्जा क्या है?`,
      options, options, answer,
      `KE = ½mv² = ½ × ${m} × ${v}² = ${fmt(ke)} J.`,
      `गतिज ऊर्जा = ½mv² = ½ × ${m} × ${v}² = ${fmt(ke)} J।`);
  },
  function waveSpeed(rng) {
    const f = pick(rng, [50, 100, 200, 250]), lam = pick(rng, [0.5, 1, 2]);
    const v = f * lam;
    const { options, answer } = numOptions(rng, fmt(v), [fmt(v + 50), fmt(v - 50), fmt(f / lam)]);
    return q('Physics', 'Waves',
      `A wave has frequency ${f} Hz and wavelength ${lam} m. What is its speed?`,
      `एक तरंग की आवृत्ति ${f} Hz और तरंगदैर्ध्य ${lam} m है। उसकी गति क्या है?`,
      options, options, answer,
      `v = fλ = ${f} × ${lam} = ${v} m/s.`,
      `v = fλ = ${f} × ${lam} = ${v} मी/से।`);
  },
  function momentum(rng) {
    const m = pick(rng, [2, 3, 5, 10]), v = pick(rng, [4, 5, 10, 20]);
    const p = m * v;
    const { options, answer } = numOptions(rng, fmt(p), [fmt(p + 5), fmt(p - 5), fmt(m + v)]);
    return q('Physics', 'Laws of Motion',
      `What is the momentum of a ${m} kg object moving at ${v} m/s?`,
      `${v} मी/से से गतिमान ${m} किग्रा वस्तु का संवेग क्या है?`,
      options, options, answer,
      `p = mv = ${m} × ${v} = ${p} kg·m/s.`,
      `p = mv = ${m} × ${v} = ${p} kg·m/s।`);
  },
  function density(rng) {
    const m = pick(rng, [20, 40, 50, 100]), v = pick(rng, [2, 4, 5, 10]);
    const d = m / v;
    const { options, answer } = numOptions(rng, fmt(d), [fmt(d + 2), fmt(d - 2), fmt(m * v)]);
    return q('Physics', 'Units & Measurement',
      `A substance of mass ${m} kg occupies a volume of ${v} m³. What is its density?`,
      `${m} किग्रा द्रव्यमान का एक पदार्थ ${v} m³ आयतन घेरता है। उसका घनत्व क्या है?`,
      options, options, answer,
      `Density = mass/volume = ${m}/${v} = ${d} kg/m³.`,
      `घनत्व = द्रव्यमान/आयतन = ${m}/${v} = ${d} kg/m³।`);
  },
  function power(rng) {
    const w = pick(rng, [100, 200, 300, 500]), t = pick(rng, [2, 5, 10]);
    const p = w / t;
    const { options, answer } = numOptions(rng, fmt(p), [fmt(p + 10), fmt(p - 10), fmt(w * t)]);
    return q('Physics', 'Work & Energy',
      `How much power is used when ${w} J of work is done in ${t} s?`,
      `${t} सेकंड में ${w} J कार्य करने में कितनी शक्ति उपयोग होती है?`,
      options, options, answer,
      `P = W/t = ${w}/${t} = ${p} W.`,
      `P = W/t = ${w}/${t} = ${p} W।`);
  },
  function gravitation(rng) {
    const m1 = pick(rng, [2, 4, 5]), m2 = pick(rng, [2, 4, 5]), r = pick(rng, [1, 2]);
    const G = 6.67;
    const f = (G * m1 * m2) / (r * r);
    const { options, answer } = numOptions(rng, fmt(f), [fmt(f + 5), fmt(f - 2), fmt(G * m1 * m2)]);
    return q('Physics', 'Gravitation',
      `Two masses ${m1} kg and ${m2} kg are ${r} m apart. Taking G = 6.67 × 10⁻¹¹ Nm²/kg², what is the gravitational force between them (×10⁻¹¹ N)?`,
      `${m1} kg और ${m2} kg के दो द्रव्यमान ${r} m की दूरी पर हैं। G = 6.67 × 10⁻¹¹ Nm²/kg² लेते हुए उनके बीच गुरुत्वाकर्षण बल (×10⁻¹¹ N में) क्या है?`,
      options, options, answer,
      `F = G·m₁·m₂/r² = 6.67 × ${m1} × ${m2}/${r * r} = ${fmt(f)} × 10⁻¹¹ N.`,
      `F = G·m₁·m₂/r² = 6.67 × ${m1} × ${m2}/${r * r} = ${fmt(f)} × 10⁻¹¹ N।`);
  }
];

const chemistryTemplates = [
  function moles(rng) {
    const mass = pick(rng, [8, 16, 20, 32, 40, 44, 56, 64, 80, 100]), mm = pick(rng, [16, 18, 20, 28, 32, 40, 44, 56]);
    const moles = mass / mm;
    const { options, answer } = numOptions(rng, fmt(moles), [fmt(moles + 0.5), fmt(moles - 0.25), fmt(mass * mm)]);
    return q('Chemistry', 'Mole Concept',
      `How many moles are there in ${mass} g of a substance with molar mass ${mm} g/mol?`,
      `मोलर द्रव्यमान ${mm} g/mol वाले पदार्थ के ${mass} g में कितने मोल हैं?`,
      options, options, answer,
      `Moles = mass/molar mass = ${mass}/${mm} = ${fmt(moles)} mol.`,
      `मोल = द्रव्यमान/मोलर द्रव्यमान = ${mass}/${mm} = ${fmt(moles)} मोल।`);
  },
  function ph(rng) {
    const x = ri(rng, 2, 9);
    const { options, answer } = numOptions(rng, fmt(x), [fmt(x + 1), fmt(14 - x), fmt(x - 1)]);
    return q('Chemistry', 'Acids & Bases',
      `If the hydrogen ion concentration of a solution is 10⁻${x} M, what is its pH?`,
      `यदि किसी विलयन में हाइड्रोजन आयन सांद्रता 10⁻${x} M है, तो उसका pH क्या है?`,
      options, options, answer,
      `pH = −log[H⁺] = −log(10⁻${x}) = ${x}.`,
      `pH = −log[H⁺] = −log(10⁻${x}) = ${x}।`);
  },
  function atomicNumber(rng) {
    const elements = [
      ['Carbon', 'कार्बन', 6], ['Oxygen', 'ऑक्सीजन', 8], ['Nitrogen', 'नाइट्रोजन', 7],
      ['Sodium', 'सोडियम', 11], ['Iron', 'लोहा', 26], ['Calcium', 'कैल्शियम', 20],
      ['Aluminium', 'एल्युमिनियम', 13], ['Chlorine', 'क्लोरीन', 17]
    ];
    const [en, hi, z] = pick(rng, elements);
    const { options, answer } = numOptions(rng, fmt(z), [fmt(z + 1), fmt(z - 1), fmt(z + 2)]);
    return q('Chemistry', 'Atomic Structure',
      `What is the atomic number of ${en}?`,
      `${hi} का परमाणु क्रमांक क्या है?`,
      options, options, answer,
      `The atomic number of ${en} is ${z}.`,
      `${hi} का परमाणु क्रमांक ${z} है।`);
  },
  function molarity(rng) {
    const moles = pick(rng, [1, 2, 3, 4, 5, 6, 8]), vol = pick(rng, [1, 2, 4, 5]);
    const m = moles / vol;
    const { options, answer } = numOptions(rng, fmt(m), [fmt(m + 0.5), fmt(m * 2), fmt(moles + vol)]);
    return q('Chemistry', 'Solutions',
      `What is the molarity of a solution containing ${moles} moles of solute in ${vol} L of solution?`,
      `${vol} L विलयन में ${moles} मोल विलेय वाले विलयन की मोलरता क्या है?`,
      options, options, answer,
      `Molarity = moles/volume = ${moles}/${vol} = ${fmt(m)} M.`,
      `मोलरता = मोल/आयतन = ${moles}/${vol} = ${fmt(m)} M।`);
  },
  function gasVolume(rng) {
    const n = pick(rng, [1, 2, 3, 4, 5, 0.5, 1.5, 2.5]);
    const v = n * 22.4;
    const { options, answer } = numOptions(rng, fmt(v), [fmt(v + 2.24), fmt(v - 2.24), fmt(n * 24)]);
    return q('Chemistry', 'Gaseous State',
      `What volume does ${n} mole(s) of an ideal gas occupy at STP?`,
      `STP पर ${n} मोल आदर्श गैस कितना आयतन घेरती है?`,
      options, options, answer,
      `At STP, 1 mole = 22.4 L, so ${n} mole(s) = ${fmt(v)} L.`,
      `STP पर 1 मोल = 22.4 L, इसलिए ${n} मोल = ${fmt(v)} L।`);
  },
  function strongAcid(rng) {
    const items = [
      { c: 'Hydrochloric acid (HCl)', w: ['Acetic acid', 'Citric acid', 'Carbonic acid'], hi: 'हाइड्रोक्लोरिक अम्ल (HCl)' },
      { c: 'Sulphuric acid (H₂SO₄)', w: ['Acetic acid', 'Formic acid', 'Lactic acid'], hi: 'सल्फ्यूरिक अम्ल (H₂SO₄)' }
    ];
    const it = pick(rng, items);
    const opts = shuffle(rng, [it.c, ...it.w]);
    return q('Chemistry', 'Acids & Bases',
      `Which of the following is a strong acid?`,
      `निम्नलिखित में से कौन सा एक प्रबल अम्ल है?`,
      opts, opts, opts.indexOf(it.c),
      `${it.c} is a strong acid; it dissociates completely in water.`,
      `${it.hi} एक प्रबल अम्ल है; यह जल में पूर्णतः वियोजित होता है।`);
  }
,
  function percentComposition(rng) {
    const part = pick(rng, [10, 20, 25, 40, 50]), total = pick(rng, [100, 200, 250, 400]);
    const pct = (part / total) * 100;
    const { options, answer } = numOptions(rng, fmt(pct), [fmt(pct + 5), fmt(pct - 5), fmt(part)]);
    return q('Chemistry', 'Mole Concept',
      `A compound sample of ${total} g contains ${part} g of an element. What is the percentage of the element in the compound?`,
      `${total} g के यौगिक नमूने में किसी तत्व के ${part} g हैं। यौगिक में उस तत्व का प्रतिशत कितना है?`,
      options, options, answer,
      `Percentage = (mass of element / total mass) x 100 = (${part}/${total}) x 100 = ${fmt(pct)}%.`,
      `प्रतिशत = (तत्व का द्रव्यमान / कुल द्रव्यमान) x 100 = (${part}/${total}) x 100 = ${fmt(pct)}%।`);
  },
  function dilution(rng) {
    const m1 = pick(rng, [2, 4, 5, 10]), v1 = pick(rng, [50, 100, 200]), v2 = pick(rng, [200, 250, 500, 1000]);
    const m2 = (m1 * v1) / v2;
    const { options, answer } = numOptions(rng, fmt(m2), [fmt(m2 * 2), fmt(m2 + 1), fmt(m1)]);
    return q('Chemistry', 'Solutions',
      `${v1} mL of a ${m1} M solution is diluted to ${v2} mL. What is the new molarity?`,
      `${m1} M विलयन के ${v1} mL को ${v2} mL तक तनु किया जाता है। नई मोलरता क्या है?`,
      options, options, answer,
      `M1V1 = M2V2, so M2 = (${m1} x ${v1})/${v2} = ${fmt(m2)} M.`,
      `M1V1 = M2V2, इसलिए M2 = (${m1} x ${v1})/${v2} = ${fmt(m2)} M।`);
  },
  function electrons(rng) {
    const items = [
      ['Hydrogen', 'हाइड्रोजन', 1], ['Helium', 'हीलियम', 2], ['Lithium', 'लिथियम', 3],
      ['Boron', 'बोरॉन', 5], ['Fluorine', 'फ्लोरीन', 9], ['Neon', 'नियॉन', 10],
      ['Magnesium', 'मैग्नीशियम', 12], ['Sulphur', 'गंधक', 16], ['Potassium', 'पोटैशियम', 19],
      ['Zinc', 'जस्ता', 30], ['Silver', 'चाँदी', 47], ['Lead', 'सीसा', 82]
    ];
    const [en, hi, z] = pick(rng, items);
    const { options, answer } = numOptions(rng, fmt(z), [fmt(z + 1), fmt(z - 1), fmt(z + 2)]);
    return q('Chemistry', 'Atomic Structure',
      `How many electrons are there in a neutral atom of ${en}?`,
      `${hi} के उदासीन परमाणु में कितने इलेक्ट्रॉन होते हैं?`,
      options, options, answer,
      `A neutral atom has electrons equal to its atomic number. ${en} has atomic number ${z}, so it has ${z} electrons.`,
      `उदासीन परमाणु में इलेक्ट्रॉनों की संख्या परमाणु क्रमांक के बराबर होती है। ${hi} का परमाणु क्रमांक ${z} है, इसलिए इसमें ${z} इलेक्ट्रॉन हैं।`);
  },
  function oxidationState(rng) {
    const items = [
      ['H2O', 'H₂O', '-2'], ['CO2', 'CO₂', '+4'], ['CH4', 'CH₄', '-4'],
      ['NH3', 'NH₃', '-3'], ['SO2', 'SO₂', '+4'], ['HCl', 'HCl', '-1']
    ];
    const [plain, formula, correct] = pick(rng, items);
    const wrongs = ['+2', '-1', '+1', '-2', '+4'].filter((x) => x !== correct).slice(0, 3);
    const opts = shuffle(rng, [correct, ...wrongs]);
    const central = { H2O: 'oxygen', CO2: 'carbon', CH4: 'carbon', NH3: 'nitrogen', SO2: 'sulphur', HCl: 'chlorine' }[plain];
    return q('Chemistry', 'Redox Reactions',
      `What is the oxidation number of ${central} in ${formula}?`,
      `${formula} में ${central} की ऑक्सीकरण संख्या क्या है?`,
      opts, opts, opts.indexOf(correct),
      `Using H = +1 and O = -2 and the rule that oxidation numbers sum to zero for a neutral molecule, ${central} in ${formula} works out to ${correct}.`,
      `H = +1 और O = -2 लेकर तथा उदासीन अणु में ऑक्सीकरण संख्याओं का योग शून्य होने के नियम से, ${formula} में ${central} की ऑक्सीकरण संख्या ${correct} आती है।`);
  },
  function halfLife(rng) {
    const t = pick(rng, [2, 4, 5, 10]), n = pick(rng, [2, 3, 4]);
    const left = 100 / Math.pow(2, n);
    const { options, answer } = numOptions(rng, fmt(left), [fmt(left * 2), fmt(100 - left), fmt(left / 2)]);
    return q('Chemistry', 'Chemical Kinetics',
      `A radioactive substance has a half-life of ${t} years. What percentage remains after ${t * n} years?`,
      `एक रेडियोधर्मी पदार्थ की अर्ध-आयु ${t} वर्ष है। ${t * n} वर्षों के बाद कितना प्रतिशत शेष रहेगा?`,
      options, options, answer,
      `${t * n} years = ${n} half-lives. Remaining = 100 / 2^${n} = ${fmt(left)}%.`,
      `${t * n} वर्ष = ${n} अर्ध-आयुएँ। शेष = 100 / 2^${n} = ${fmt(left)}%।`);
  },
  function bondOrder(rng) {
    const items = [
      ['O2', 'O₂', '2'], ['N2', 'N₂', '3'], ['H2', 'H₂', '1'], ['F2', 'F₂', '1'], ['CO', 'CO', '3']
    ];
    const [plain, formula, correct] = pick(rng, items);
    const wrongs = ['1', '1.5', '2', '2.5', '3'].filter((x) => x !== correct).slice(0, 3);
    const opts = shuffle(rng, [correct, ...wrongs]);
    return q('Chemistry', 'Chemical Bonding',
      `What is the bond order of ${formula}?`,
      `${formula} का बंध क्रम क्या है?`,
      opts, opts, opts.indexOf(correct),
      `From the molecular orbital configuration of ${formula}, bond order = (bonding electrons - antibonding electrons)/2 = ${correct}.`,
      `${formula} के आणविक कक्षक विन्यास से, बंध क्रम = (बंधी इलेक्ट्रॉन - प्रतिरोधी इलेक्ट्रॉन)/2 = ${correct}।`);
  }
];

const jeeMathsTemplates = [
  function quadratic(rng) {
    const r1 = ri(rng, 1, 6), r2 = ri(rng, 1, 6);
    const s = r1 + r2, p = r1 * r2;
    const { options, answer } = numOptions(rng, `${r1}, ${r2}`, [`${r1}, ${r2 + 1}`, `${r1 + 1}, ${r2}`, `${s}, ${p}`]);
    return q('Mathematics', 'Quadratic Equations',
      `What are the roots of x² − ${s}x + ${p} = 0?`,
      `x² − ${s}x + ${p} = 0 के मूल क्या हैं?`,
      options, options, answer,
      `x² − ${s}x + ${p} = (x − ${r1})(x − ${r2}) = 0 ⇒ x = ${r1}, ${r2}.`,
      `x² − ${s}x + ${p} = (x − ${r1})(x − ${r2}) = 0 ⇒ x = ${r1}, ${r2}।`);
  },
  function trigValue(rng) {
    const items = [
      ['sin 30°', 'sin 30°', '1/2', ['1', '√3/2', '0']],
      ['cos 60°', 'cos 60°', '1/2', ['1', '√3/2', '0']],
      ['tan 45°', 'tan 45°', '1', ['0', '√3', '1/2']],
      ['sin 90°', 'sin 90°', '1', ['0', '1/2', '√3/2']]
    ];
    const [en, hi, correct, wrongs] = pick(rng, items);
    const opts = shuffle(rng, [correct, ...wrongs]);
    return q('Mathematics', 'Trigonometry',
      `What is the value of ${en}?`,
      `${hi} का मान क्या है?`,
      opts, opts, opts.indexOf(correct),
      `${en} = ${correct}.`,
      `${hi} = ${correct}।`);
  },
  function apSum(rng) {
    const n = pick(rng, [10, 20, 25, 50]);
    const correct = (n * (n + 1)) / 2;
    const { options, answer } = numOptions(rng, fmt(correct), [fmt(correct + n), fmt(n * n), fmt(correct - n)]);
    return q('Mathematics', 'Sequences & Series',
      `What is the sum of the first ${n} natural numbers?`,
      `पहली ${n} प्राकृत संख्याओं का योग क्या है?`,
      options, options, answer,
      `Sum = n(n+1)/2 = ${n}×${n + 1}/2 = ${correct}.`,
      `योग = n(n+1)/2 = ${n}×${n + 1}/2 = ${correct}।`);
  },
  function determinant(rng) {
    const a = ri(rng, 1, 5), b = ri(rng, 1, 5), c = ri(rng, 1, 5), d = ri(rng, 1, 5);
    const det = a * d - b * c;
    const { options, answer } = numOptions(rng, fmt(det), [fmt(det + 2), fmt(det - 2), fmt(a * d + b * c)]);
    return q('Mathematics', 'Matrices',
      `What is the determinant of the matrix [[${a}, ${b}], [${c}, ${d}]]?`,
      `आव्यूह [[${a}, ${b}], [${c}, ${d}]] का सारणिक क्या है?`,
      options, options, answer,
      `det = ad − bc = ${a}×${d} − ${b}×${c} = ${det}.`,
      `सारणिक = ad − bc = ${a}×${d} − ${b}×${c} = ${det}।`);
  },
  function dotProduct(rng) {
    const a1 = ri(rng, 1, 4), a2 = ri(rng, 1, 4), b1 = ri(rng, 1, 4), b2 = ri(rng, 1, 4);
    const dot = a1 * b1 + a2 * b2;
    const { options, answer } = numOptions(rng, fmt(dot), [fmt(dot + 2), fmt(dot - 2), fmt(a1 * b2 + a2 * b1)]);
    return q('Mathematics', 'Vectors',
      `What is the dot product of vectors (${a1}, ${a2}) and (${b1}, ${b2})?`,
      `सदिशों (${a1}, ${a2}) और (${b1}, ${b2}) का अदिश गुणनफल क्या है?`,
      options, options, answer,
      `a·b = ${a1}×${b1} + ${a2}×${b2} = ${dot}.`,
      `a·b = ${a1}×${b1} + ${a2}×${b2} = ${dot}।`);
  },
  function complexModulus(rng) {
    const a = ri(rng, 2, 6), b = ri(rng, 2, 6);
    const mod = Math.sqrt(a * a + b * b);
    const modStr = Number.isInteger(mod) ? String(mod) : fmt(mod);
    const { options, answer } = numOptions(rng, modStr, [fmt(mod + 1), fmt(a + b), fmt(Math.abs(a - b))]);
    return q('Mathematics', 'Complex Numbers',
      `What is the modulus of the complex number ${a} + ${b}i?`,
      `सम्मिश्र संख्या ${a} + ${b}i का मापांक क्या है?`,
      options, options, answer,
      `|${a} + ${b}i| = √(${a}² + ${b}²) = ${modStr}.`,
      `|${a} + ${b}i| = √(${a}² + ${b}²) = ${modStr}।`);
  },
  function standardLimit(rng) {
    const items = [
      { en: 'lim(x→0) sin x / x', hi: 'lim(x→0) sin x / x', correct: '1', wrongs: ['0', '∞', '1/2'] },
      { en: 'lim(x→0) (eˣ − 1) / x', hi: 'lim(x→0) (eˣ − 1) / x', correct: '1', wrongs: ['0', 'e', '∞'] }
    ];
    const it = pick(rng, items);
    const opts = shuffle(rng, [it.correct, ...it.wrongs]);
    return q('Mathematics', 'Limits',
      `What is the value of ${it.en}?`,
      `${it.hi} का मान क्या है?`,
      opts, opts, opts.indexOf(it.correct),
      `This is a standard limit equal to ${it.correct}.`,
      `यह एक मानक सीमा है जिसका मान ${it.correct} है।`);
  }
];

import { EXTRA_FACT_BANKS } from './factbanks-extra.js';

// ---------------------------------------------------------------------------
// FACT BANKS (General Awareness, General Science, Botany, Zoology)
// Format: [topic, qEn, qHi, correct, wrong1, wrong2, wrong3]
// Options are proper nouns / standard terms, identical in both languages.
// ---------------------------------------------------------------------------
export const FACT_BANKS = {
  'General Awareness': [
    ['Capitals', 'What is the capital of Australia?', 'ऑस्ट्रेलिया की राजधानी क्या है?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
    ['Capitals', 'What is the capital of Japan?', 'जापान की राजधानी क्या है?', 'Tokyo', 'Kyoto', 'Osaka', 'Nagoya'],
    ['Capitals', 'What is the capital of Canada?', 'कनाडा की राजधानी क्या है?', 'Ottawa', 'Toronto', 'Vancouver', 'Montreal'],
    ['Rivers', 'Which is the longest river in the world?', 'दुनिया की सबसे लंबी नदी कौन सी है?', 'Nile', 'Amazon', 'Ganga', 'Yangtze'],
    ['Rivers', 'Which river flows through Delhi?', 'दिल्ली से होकर कौन सी नदी बहती है?', 'Yamuna', 'Ganga', 'Narmada', 'Godavari'],
    ['Awards', 'Which award is the highest civilian award in India?', 'भारत का सर्वोच्च नागरिक सम्मान कौन सा है?', 'Bharat Ratna', 'Padma Vibhushan', 'Padma Shri', 'Arjuna Award'],
    ['Constitution', 'In which year was the Indian Constitution adopted?', 'भारतीय संविधान किस वर्ष अपनाया गया था?', '1949', '1947', '1950', '1952'],
    ['Constitution', 'Who was the chairman of the Drafting Committee of the Indian Constitution?', 'भारतीय संविधान की प्रारूप समिति के अध्यक्ष कौन थे?', 'Dr. B. R. Ambedkar', 'Jawaharlal Nehru', 'Sardar Patel', 'Rajendra Prasad'],
    ['Sports', 'How many players are there in a cricket team on the field?', 'क्रिकेट टीम में मैदान पर कितने खिलाड़ी होते हैं?', '11', '10', '9', '12'],
    ['Sports', 'The Olympic Games are held every how many years?', 'ओलंपिक खेल कितने वर्षों में एक बार होते हैं?', '4', '2', '3', '5'],
    ['Books', 'Who wrote the book "Wings of Fire"?', '"विंग्स ऑफ फायर" पुस्तक किसने लिखी है?', 'A. P. J. Abdul Kalam', 'R. K. Narayan', 'Chetan Bhagat', 'Arundhati Roy'],
    ['National Parks', 'Which is the largest national park in India?', 'भारत का सबसे बड़ा राष्ट्रीय उद्यान कौन सा है?', 'Hemis National Park', 'Jim Corbett National Park', 'Kaziranga National Park', 'Gir National Park'],
    ['Dams', 'Which is the highest dam in India?', 'भारत का सबसे ऊँचा बाँध कौन सा है?', 'Tehri Dam', 'Bhakra Dam', 'Hirakud Dam', 'Nagarjuna Sagar Dam'],
    ['ISRO', 'Where is the headquarters of ISRO located?', 'ISRO का मुख्यालय कहाँ स्थित है?', 'Bengaluru', 'Chennai', 'Hyderabad', 'New Delhi'],
    ['Currency', 'What is the currency of Japan?', 'जापान की मुद्रा क्या है?', 'Yen', 'Won', 'Yuan', 'Ringgit'],
    ['Geography', 'Which is the smallest state of India by area?', 'क्षेत्रफल के हिसाब से भारत का सबसे छोटा राज्य कौन सा है?', 'Goa', 'Sikkim', 'Tripura', 'Manipur'],
    ['Geography', 'Which is the largest desert in the world?', 'दुनिया का सबसे बड़ा रेगिस्तान कौन सा है?', 'Sahara', 'Gobi', 'Thar', 'Kalahari'],
    ['History', 'In which year did India gain independence?', 'भारत को किस वर्ष स्वतंत्रता मिली?', '1947', '1948', '1946', '1950'],
    ['History', 'Who was the first President of India?', 'भारत के प्रथम राष्ट्रपति कौन थे?', 'Dr. Rajendra Prasad', 'Dr. S. Radhakrishnan', 'Zakir Hussain', 'V. V. Giri'],
    ['Science & Tech', 'Who is known as the father of the Indian Constitution?', 'भारतीय संविधान के जनक के रूप में किसे जाना जाता है?', 'Dr. B. R. Ambedkar', 'Mahatma Gandhi', 'Jawaharlal Nehru', 'Sardar Patel']
  ],
  'General Science': [
    ['Physics', 'What is the SI unit of force?', 'बल की SI इकाई क्या है?', 'Newton', 'Joule', 'Watt', 'Pascal'],
    ['Physics', 'What is the SI unit of electric current?', 'विद्युत धारा की SI इकाई क्या है?', 'Ampere', 'Volt', 'Ohm', 'Watt'],
    ['Physics', 'Which law states that every action has an equal and opposite reaction?', 'कौन सा नियम कहता है कि प्रत्येक क्रिया की समान और विपरीत प्रतिक्रिया होती है?', "Newton's Third Law", "Newton's First Law", "Newton's Second Law", "Law of Gravitation"],
    ['Chemistry', 'What is the chemical symbol for gold?', 'सोने का रासायनिक प्रतीक क्या है?', 'Au', 'Ag', 'Gd', 'Go'],
    ['Chemistry', 'What is the chemical formula of common salt?', 'साधारण नमक का रासायनिक सूत्र क्या है?', 'NaCl', 'KCl', 'NaOH', 'CaCl₂'],
    ['Chemistry', 'Which gas is used by plants for photosynthesis?', 'प्रकाश संश्लेषण के लिए पौधे किस गैस का उपयोग करते हैं?', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'],
    ['Biology', 'Which vitamin is produced in the skin by sunlight?', 'सूर्य के प्रकाश से त्वचा में कौन सा विटामिन बनता है?', 'Vitamin D', 'Vitamin A', 'Vitamin B', 'Vitamin C'],
    ['Biology', 'Which organ purifies blood in the human body?', 'मानव शरीर में कौन सा अंग रक्त को शुद्ध करता है?', 'Kidney', 'Liver', 'Heart', 'Lung'],
    ['Biology', 'What is the powerhouse of the cell?', 'कोशिका का पावरहाउस किसे कहते हैं?', 'Mitochondria', 'Nucleus', 'Ribosome', 'Golgi body'],
    ['Biology', 'Which blood cells carry oxygen?', 'कौन सी रक्त कोशिकाएँ ऑक्सीजन ले जाती हैं?', 'Red blood cells', 'White blood cells', 'Platelets', 'Plasma cells'],
    ['Physics', 'What is the speed of light in vacuum?', 'निर्वात में प्रकाश की गति क्या है?', '3 × 10⁸ m/s', '3 × 10⁶ m/s', '1.5 × 10⁸ m/s', '3 × 10¹⁰ m/s'],
    ['Chemistry', 'What is the pH of pure water at 25°C?', '25°C पर शुद्ध जल का pH क्या है?', '7', '0', '14', '1'],
    ['Biology', 'Which part of the plant carries out photosynthesis?', 'पौधे का कौन सा भाग प्रकाश संश्लेषण करता है?', 'Leaf', 'Root', 'Stem', 'Flower'],
    ['Physics', 'Which instrument measures electric current?', 'विद्युत धारा मापने के लिए किस यंत्र का उपयोग होता है?', 'Ammeter', 'Voltmeter', 'Barometer', 'Thermometer'],
    ['Chemistry', 'Which acid is present in vinegar?', 'सिरके में कौन सा अम्ल होता है?', 'Acetic acid', 'Citric acid', 'Lactic acid', 'Formic acid']
  ],
  'Botany': [
    ['Plant Physiology', 'Which pigment gives leaves their green colour?', 'पत्तियों को हरा रंग कौन सा वर्णक देता है?', 'Chlorophyll', 'Carotene', 'Xanthophyll', 'Melanin'],
    ['Plant Physiology', 'Photosynthesis takes place in which part of the plant cell?', 'प्रकाश संश्लेषण पौधे की कोशिका के किस भाग में होता है?', 'Chloroplast', 'Mitochondria', 'Nucleus', 'Vacuole'],
    ['Plant Kingdom', 'Which is the tallest tree species in the world?', 'दुनिया की सबसे ऊँची वृक्ष प्रजाति कौन सी है?', 'Coast Redwood', 'Eucalyptus', 'Banyan', 'Teak'],
    ['Plant Reproduction', 'Which part of the flower produces pollen?', 'फूल का कौन सा भाग पराग उत्पन्न करता है?', 'Anther', 'Stigma', 'Ovary', 'Petal'],
    ['Plant Physiology', 'Which gas is released during photosynthesis?', 'प्रकाश संश्लेषण के दौरान कौन सी गैस निकलती है?', 'Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'],
    ['Plant Kingdom', 'Which plant is known as the "Queen of Herbs"?', 'किस पौधे को "जड़ी-बूटियों की रानी" कहा जाता है?', 'Tulsi', 'Neem', 'Aloe vera', 'Mint'],
    ['Plant Physiology', 'Through which part do plants absorb water?', 'पौधे किस भाग से जल अवशोषित करते हैं?', 'Roots', 'Leaves', 'Stem', 'Flowers'],
    ['Plant Kingdom', 'Which of these is a parasitic plant?', 'इनमें से कौन सा एक परजीवी पौधा है?', 'Cuscuta', 'Mango', 'Rose', 'Wheat']
  ],
  'Zoology': [
    ['Human Body', 'How many bones are there in an adult human body?', 'वयस्क मानव शरीर में कितनी हड्डियाँ होती हैं?', '206', '196', '216', '186'],
    ['Human Body', 'Which is the largest organ of the human body?', 'मानव शरीर का सबसे बड़ा अंग कौन सा है?', 'Skin', 'Liver', 'Heart', 'Brain'],
    ['Animal Kingdom', 'Which is the largest mammal in the world?', 'दुनिया का सबसे बड़ा स्तनपायी कौन सा है?', 'Blue whale', 'Elephant', 'Giraffe', 'Hippopotamus'],
    ['Human Body', 'What is the normal human body temperature?', 'मानव शरीर का सामान्य तापमान क्या है?', '37°C', '35°C', '39°C', '40°C'],
    ['Animal Kingdom', 'Which bird is the national bird of India?', 'भारत का राष्ट्रीय पक्षी कौन सा है?', 'Indian Peafowl', 'Sparrow', 'Eagle', 'Crow'],
    ['Human Body', 'Which blood group is known as the universal donor?', 'किस रक्त समूह को सार्वभौमिक दाता कहा जाता है?', 'O negative', 'AB positive', 'A positive', 'B negative'],
    ['Animal Kingdom', 'A group of wolves is called what?', 'भेड़ियों के समूह को क्या कहा जाता है?', 'Pack', 'Herd', 'Flock', 'School'],
    ['Human Body', 'Which organ produces insulin in the human body?', 'मानव शरीर में इंसुलिन किस अंग से बनता है?', 'Pancreas', 'Liver', 'Kidney', 'Spleen']
  ]
};

// Merge the extra freshly written banks (more GA/Science/Botany/Zoology +
// History/Polity/Geography/Economy/Environment/Ethics/Bihar/Current Affairs).
for (const [subject, entries] of Object.entries(EXTRA_FACT_BANKS)) {
  FACT_BANKS[subject] = [...(FACT_BANKS[subject] || []), ...entries];
}

// Map fact-bank subjects to their banks.
const FACT_SUBJECTS = {
  'General Awareness': 'General Awareness',
  'General Knowledge & Awareness': 'General Awareness',
  'General Science': 'General Science',
  'Botany': 'Botany',
  'Zoology': 'Zoology',
  'History': 'History',
  'Polity': 'Polity',
  'Geography': 'Geography',
  'Economy': 'Economy',
  'Environment & Science': 'Environment & Science',
  'Ethics': 'Ethics',
  'Bihar Special': 'Bihar Special',
  'Current Affairs': 'Current Affairs'
};

function factQuestion(rng, subject) {
  const bankKey = FACT_SUBJECTS[subject];
  const bank = FACT_BANKS[bankKey];
  const [topic, qEn, qHi, correct, ...wrongs] = pick(rng, bank);
  const opts = shuffle(rng, [correct, ...wrongs]);
  return q(subject, topic, qEn, qHi, opts, opts, opts.indexOf(correct),
    `Step 1: Recall the key fact for this ${topic} question.\nStep 2: Check each option against that fact and eliminate the ones that do not match.\nStep 3: The option that matches is "${correct}".\nAnswer: ${correct}.`,
    `चरण 1: इस ${topic} प्रश्न से जुड़ा मुख्य तथ्य याद कीजिए।\nचरण 2: प्रत्येक विकल्प को उस तथ्य से मिलाइए और जो मेल न खाएँ उन्हें हटाइए।\nचरण 3: जो विकल्प मेल खाता है वह "${correct}" है।\nउत्तर: ${correct}।`);
}

// ---------------------------------------------------------------------------
// Main entry: generate one deterministic practice question.
// seedStr must be unique per question slot. subject is the exam subject name.
// ---------------------------------------------------------------------------
export function generateQuestion(seedStr, subject, examId = '') {
  const rng = rngFrom(seedStr);
  const family = familyForSubject(subject);
  if (family === 'quant') return pick(rng, TEMPLATES.quant)(rng);
  if (family === 'reasoning') return pick(rng, TEMPLATES.reasoning)(rng);
  if (family === 'english') return pick(rng, TEMPLATES.english)(rng);
  if (subject === 'Physics') return pick(rng, physicsTemplates)(rng);
  if (subject === 'Chemistry') return pick(rng, chemistryTemplates)(rng);
  // 'Mathematics' means JEE-level maths only for JEE exams; other exams
  // (e.g. RRB ALP) use the general Quant templates for it.
  if (subject === 'Mathematics') {
    return examId.startsWith('jee')
      ? pick(rng, jeeMathsTemplates)(rng)
      : pick(rng, TEMPLATES.quant)(rng);
  }
  if (FACT_SUBJECTS[subject]) return factQuestion(rng, subject);
  // Fallback: generic quant question (should not happen for known exams).
  return pick(rng, TEMPLATES.quant)(rng);
}

// Attach subject to generated question (templates set a generic subject name;
// the caller overrides with the exam's subject name for display/analysis).
export function generateQuestionFor(seedStr, subject, examId = '') {
  const out = generateQuestion(seedStr, subject, examId);
  out.subject = subject;
  return out;
}

// Topic index for adaptive practice: probe each template once with a fixed
// dummy rng to learn its topic, then generate questions for a chosen topic.
const DUMMY_RNG = () => 0.5;

function indexTemplates(list) {
  const byTopic = new Map();
  for (const fn of list) {
    try {
      const t = fn(DUMMY_RNG).topic;
      if (!byTopic.has(t)) byTopic.set(t, []);
      byTopic.get(t).push(fn);
    } catch { /* template needs real randomness; skip indexing it */ }
  }
  return byTopic;
}

const TOPIC_INDEX = {
  quant: indexTemplates(TEMPLATES.quant),
  reasoning: indexTemplates(TEMPLATES.reasoning),
  english: indexTemplates(TEMPLATES.english),
  physics: indexTemplates(physicsTemplates),
  chemistry: indexTemplates(chemistryTemplates),
  jeeMaths: indexTemplates(jeeMathsTemplates)
};

/** All topics a subject can generate (used by the weightage/adaptive logic). */
export function topicListForSubject(subject, examId = '') {
  const family = familyForSubject(subject);
  if (family === 'quant') return [...TOPIC_INDEX.quant.keys()];
  if (family === 'reasoning') return [...TOPIC_INDEX.reasoning.keys()];
  if (family === 'english') return [...TOPIC_INDEX.english.keys()];
  if (subject === 'Physics') return [...TOPIC_INDEX.physics.keys()];
  if (subject === 'Chemistry') return [...TOPIC_INDEX.chemistry.keys()];
  if (subject === 'Mathematics') return examId.startsWith('jee') ? [...TOPIC_INDEX.jeeMaths.keys()] : [...TOPIC_INDEX.quant.keys()];
  if (FACT_SUBJECTS[subject]) {
    const bank = FACT_BANKS[FACT_SUBJECTS[subject]];
    return [...new Set(bank.map((f) => f[0]))];
  }
  return [];
}

function familyKeyFor(subject, examId) {
  const family = familyForSubject(subject);
  if (family) return family;
  if (subject === 'Physics') return 'physics';
  if (subject === 'Chemistry') return 'chemistry';
  if (subject === 'Mathematics') return examId.startsWith('jee') ? 'jeeMaths' : 'quant';
  return null;
}

/**
 * Generate a question for a specific topic (adaptive practice).
 * `topic` may be null → behaves like generateQuestionFor.
 */
export function generateQuestionForTopic(seedStr, subject, topic, examId = '') {
  const rng = rngFrom(seedStr);
  if (topic && FACT_SUBJECTS[subject]) {
    const bank = FACT_BANKS[FACT_SUBJECTS[subject]].filter((f) => f[0] === topic);
    const entries = bank.length ? bank : FACT_BANKS[FACT_SUBJECTS[subject]];
    const [t, qEn, qHi, correct, ...wrongs] = pick(rng, entries);
    const opts = shuffle(rng, [correct, ...wrongs]);
    const out = q(subject, t, qEn, qHi, opts, opts, opts.indexOf(correct),
      `Step 1: Recall the key fact for this ${t} question.\nStep 2: Eliminate the options that do not match that fact.\nStep 3: The matching option is "${correct}".\nAnswer: ${correct}.`,
      `चरण 1: इस ${t} प्रश्न का मुख्य तथ्य याद कीजिए।\nचरण 2: जो विकल्प तथ्य से मेल न खाएँ उन्हें हटाइए।\nचरण 3: मेल खाने वाला विकल्प "${correct}" है।\nउत्तर: ${correct}।`);
    out.subject = subject;
    return out;
  }
  const key = familyKeyFor(subject, examId);
  if (topic && key && TOPIC_INDEX[key] && TOPIC_INDEX[key].has(topic)) {
    const fns = TOPIC_INDEX[key].get(topic);
    const out = pick(rng, fns)(rng);
    out.subject = subject;
    return out;
  }
  return generateQuestionFor(seedStr, subject, examId);
}
