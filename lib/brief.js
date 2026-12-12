const MAX_QUESTIONS = 8;

function buildBrief(a) {
  const confirmed = a.rows.filter(r => r.status === 'Confirmed');
  const open = a.rows.filter(r => r.status !== 'Confirmed');
  const L = ['# Project brief (draft)', '', '## Confirmed details', '_Each line shows the client\u2019s own words._'];

  if (!confirmed.length) L.push('No details are confirmed yet.');
  confirmed.forEach(r => L.push(`- **${r.label}:** ${r.detail} (client wrote: \u201c${r.quote}\u201d)`));

  L.push('', '## Deliverables checklist (from confirmed details)');
  const deliverables = confirmed.filter(r => ['deliverable', 'structure', 'features'].includes(r.decisionId));
  if (!deliverables.length) L.push('- [ ] To be confirmed');
  deliverables.forEach(r => L.push(`- [ ] ${r.detail}`));

  L.push('', '## To be confirmed');
  open.forEach(r => L.push(
    r.status === 'Missing'
      ? `- **${r.label}:** To be confirmed`
      : `- **${r.label}:** To be confirmed (client wrote: \u201c${r.quote}\u201d; ${r.reason})`
  ));

  L.push('', '## Outstanding decisions checklist');
  a.results
    .filter(r => r.status !== 'Confirmed' || r.findings.some(f => f.status === 'Unclear'))
    .forEach(r => L.push(`- [ ] ${r.label}`));

  L.push('', '> Draft for discussion, not a contract. The quote check shows that the words exist in the request; it does not prove that a label is right.');
  return L.join('\n');
}

function buildQuestions(a) {
  if (!a.questions.length) {
    return 'No open questions based on the checked decisions.';
  }

  const questions = a.questions;
  const visible = questions.slice(0, MAX_QUESTIONS);
  const lines = visible.map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`);
  const omitted = questions.length - visible.length;
  if (omitted > 0) {
    lines.push('', `${omitted} lower-priority question(s) omitted. The remaining decisions are listed in the brief.`);
  }

  return lines.join('\n');
}


module.exports = { buildBrief, buildQuestions };
