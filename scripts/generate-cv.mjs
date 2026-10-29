import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const outDir = path.resolve(process.argv[2] || 'dist');
await mkdir(outDir, { recursive: true });

const W = 612;
const H = 792;
const left = 44;
const right = 568;
let y = 750;
const ops = [];

function safe(value) {
  return String(value).normalize('NFKD').replace(/[^\x20-\x7E]/g, '')
    .replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)');
}
function draw(text, x = left, size = 9, font = 'F1', color = '0.12 0.17 0.24') {
  ops.push(color + ' rg BT /' + font + ' ' + size + ' Tf 1 0 0 1 ' + x + ' ' + y + ' Tm (' + safe(text) + ') Tj ET');
}
function line(color = '0.78 0.82 0.87') {
  ops.push(color + ' RG 0.6 w ' + left + ' ' + (y - 4) + ' m ' + right + ' ' + (y - 4) + ' l S');
  y -= 12;
}
function paragraph(text, options = {}) {
  const size = options.size || 8.7;
  const leading = options.leading || 11;
  const indent = options.indent || 0;
  const maxChars = options.maxChars || 112;
  const words = String(text).split(/\s+/);
  let row = '';
  for (const word of words) {
    const next = row ? row + ' ' + word : word;
    if (next.length > maxChars && row) {
      draw(row, left + indent, size);
      y -= leading;
      row = word;
    } else row = next;
  }
  if (row) { draw(row, left + indent, size); y -= leading; }
}
function heading(text) {
  y -= 2;
  draw(text.toUpperCase(), left, 10, 'F2', '0.06 0.32 0.52');
  y -= 13;
}
function project(title, details) {
  draw(title, left, 9, 'F2', '0.12 0.17 0.24');
  y -= 11;
  paragraph(details, { size: 8.2, leading: 9.5, indent: 7, maxChars: 120 });
}

draw('ONOJA MONDAY OJONUGBA', left, 20, 'F2', '0.05 0.25 0.42');
y -= 23;
draw('Software Engineer | Backend Development | APIs & Cloud Applications', left, 10, 'F2');
y -= 15;
draw('Email: onojamondayojonugba@gmail.com', left, 8.5);
draw('GitHub: github.com/Onoja217', 320, 8.5);
y -= 12;
draw('LinkedIn: linkedin.com/in/onoja-monday-ojonugba-2084b3404/', left, 8.5);
y -= 10;
line();

heading('Professional Profile');
paragraph('Software developer focused on practical web applications, backend services, API integration, authentication, databases, and cloud deployment. Builds and tests software with an emphasis on maintainability, access control, reliable data flows, and clear user workflows. Hands-on project work spans Go, Python, TypeScript, React, PostgreSQL/Supabase, Cloudflare Pages, and Render.');
heading('Technical Skills');
paragraph('Languages: Go (Golang), Python, TypeScript. Backend: REST API development and integration, Go/Gin, authentication and authorization. Data: PostgreSQL, Supabase, GORM. Frontend: React, Next.js, Vite. Tools and delivery: Git, GitHub, Linux, debugging, automated tests, Cloudflare Pages, Render, deployment validation.');
heading('Selected Project Work');
project('Career Care Center | Live platform', 'Contributed to web application development, frontend engineering, service integration, and deployment support for a career-development platform serving interns, mentors, volunteers, and administrators. Website: careercarecenter.com.ng');
project('Stonez Digital Platform | Live', 'Built and maintained a React/TypeScript platform with Supabase authentication and database integration. Implemented a same-origin Cloudflare Pages contact proxy with server-side validation and security controls. Website: stonez-digital-platform.pages.dev');
project('School Management Platform | Pilot validation', 'Developing a Next.js/React frontend integrated with a Go/Gin API, GORM, and PostgreSQL/Supabase. Work includes role-based access, school-scoped records, data integrity checks, and pilot-readiness validation. No completed school rollout is claimed.');
project('AIJE | In development', 'Designing a community-safety and incident-reporting concept with structured reporting workflows, backend integration, emergency communication pathways, and a validation roadmap. Not presented as an operational community pilot.');
heading('Certifications');
paragraph('Artificial Intelligence Fundamentals - IBM SkillsBuild (December 2025). Cybersecurity Fundamentals - IBM SkillsBuild.');
heading('Current Career Focus');
paragraph('Seeking Software Engineer Intern and Backend Developer Intern opportunities, with an interest in backend systems, API development, cloud applications, software quality, and learning within collaborative engineering teams.');

if (y < 40) throw new Error('CV content overflowed the page (remaining y=' + y + ').');

const stream = ops.join('\n');
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  '<< /Length ' + Buffer.byteLength(stream, 'latin1') + ' >>\nstream\n' + stream + '\nendstream',
];
let pdf = '%PDF-1.4\n';
const offsets = [0];
for (let i = 0; i < objects.length; i++) {
  offsets.push(Buffer.byteLength(pdf, 'latin1'));
  pdf += (i + 1) + ' 0 obj\n' + objects[i] + '\nendobj\n';
}
const xref = Buffer.byteLength(pdf, 'latin1');
pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
for (let i = 1; i < offsets.length; i++) pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
await writeFile(path.join(outDir, 'cv.pdf'), Buffer.from(pdf, 'latin1'));
console.log('Generated ' + path.join(outDir, 'cv.pdf'));
