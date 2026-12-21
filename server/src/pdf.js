// MockMantra — minimal dependency-free PDF writer for exam revision notes.
// Plain text layout with Helvetica; content is ASCII-safe (non-ASCII is
// transliterated/dropped) so the file opens in every PDF reader.

function esc(text) {
  return String(text)
    .replace(/[^\x20-\x7E]/g, (ch) => ({ '₹': 'Rs ', '×': 'x', '÷': '/', '−': '-', '–': '-', '—': '-', '•': '-', '°': ' deg', '√': 'sqrt', '²': '^2', '³': '^3' }[ch] || ''))
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrap(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = (line + ' ' + w).trim();
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

/**
 * Build a notes PDF.
 * @param {{title: string, subtitle?: string, sections: {heading: string, points: string[]}[]}} notes
 * @returns {Buffer}
 */
export function buildNotesPdf(notes) {
  // Flatten into styled lines: { text, size, bold, gapBefore }
  const lines = [];
  lines.push({ text: notes.title, size: 18, bold: true, gap: 0 });
  if (notes.subtitle) lines.push({ text: notes.subtitle, size: 10, bold: false, gap: 4 });
  lines.push({ text: 'MockMantra revision notes - freshly written practice material, not official exam content.', size: 9, bold: false, gap: 6 });
  for (const section of notes.sections || []) {
    lines.push({ text: section.heading, size: 13, bold: true, gap: 14 });
    for (const point of section.points || []) {
      const wrapped = wrap(point, 92);
      wrapped.forEach((w, i) => {
        lines.push({ text: (i === 0 ? '- ' : '  ') + w, size: 10.5, bold: false, gap: i === 0 ? 5 : 0 });
      });
    }
  }

  // Paginate: A4-ish 595x842, margins 48, top 790, bottom 56.
  const pages = [];
  let page = [];
  let y = 790;
  for (const line of lines) {
    const h = line.size * 1.35 + (line.gap || 0);
    if (y - h < 56) {
      pages.push(page);
      page = [];
      y = 790;
    }
    y -= h;
    page.push({ ...line, y });
  }
  if (page.length) pages.push(page);

  // Assemble PDF objects.
  const objects = [];
  const addObj = (body) => { objects.push(body); return objects.length; }; // 1-based

  const fontRegular = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBold = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageObjNums = [];
  const contentObjNums = [];
  for (const pg of pages) {
    let stream = '';
    for (const line of pg) {
      stream += `BT /${line.bold ? 'F2' : 'F1'} ${line.size} Tf 48 ${line.y.toFixed(1)} Td (${esc(line.text)}) Tj ET\n`;
    }
    // Footer
    stream += `BT /F1 8 Tf 48 36 Td (MockMantra - mockmantra-production.up.railway.app) Tj ET\n`;
    contentObjNums.push(addObj(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`));
    pageObjNums.push(null); // placeholder, filled after Pages object exists
  }
  const pagesObjNum = objects.length + pageObjNums.length + 1;
  const kids = pageObjNums.map((_, i) => `${objects.length + 1 + i} 0 R`).join(' ');
  for (let i = 0; i < pages.length; i++) {
    addObj(`<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 595 842] /Contents ${contentObjNums[i]} 0 R /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> >>`);
  }
  addObj(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  const catalogNum = addObj(`<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogNum} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}
